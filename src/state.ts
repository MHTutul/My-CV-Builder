import { isKnownFont } from './fontCatalog';
import { normalizeDesignStyles } from './designStyles';
import {
  DEFAULT_THEME,
  PURPOSES,
  SECTION_DEFS,
  createBlankProfile,
  createDocument,
  createInitialState,
  makeId,
} from './data';
import { composeProfile, getActiveDocument, getPerson } from './library/model';
import { DEFAULT_SPEC, FONTS as DESIGN_FONTS, type DesignSpec, type FontId } from './designs/spec';
import type {
  ShapePoint,
  AppPreferences,
  AppState,
  Application,
  CVEntry,
  CVSection,
  CVTheme,
  CvDocument,
  DesignElement,
  DesignTable,
  ImageFilters,
  Person,
  Profile,
  ProfileBasics,
  PurposeId,
  SectionOverride,
  SectionType,
  VersionSnapshot,
} from './types';

/** Bump when the stored shape changes, and add a migration step in normalizeState. */
export const SCHEMA_VERSION = 3;

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const str = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback;
const num = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const optStr = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const strList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;
const objects = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter(isObject) : []);
/** A list of CV ids, or undefined when there are none (an empty list would hide the item everywhere). */
const idList = (value: unknown): string[] | undefined => {
  const list = strList(value).filter(Boolean);
  return list.length ? [...new Set(list)] : undefined;
};
const nowIso = () => new Date().toISOString();

const PURPOSE_IDS = PURPOSES.map((purpose) => purpose.id) as PurposeId[];
const SECTION_TYPES = [...SECTION_DEFS.map((def) => def.type), 'custom'] as SectionType[];
const RELEVANCE = ['always', 'job', 'scholarship', 'internship', 'hide'] as const;
const SPACING = ['compact', 'normal', 'airy'] as const;
const ELEMENT_KINDS = [
  'field',
  'text',
  'section',
  'shape',
  'divider',
  'image',
  'icon',
  'skill',
  'qr',
  'table',
] as const;
/** A custom shape's outline: at least three corners, each a pair of finite numbers. */
function normalizePoints(raw: unknown): ShapePoint[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const num = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(-200, Math.min(300, value)) : undefined;
  const points = raw.slice(0, 400).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const point = item as Record<string, unknown>;
    const x = num(point.x);
    const y = num(point.y);
    if (x === undefined || y === undefined) return [];
    const cx = num(point.cx);
    const cy = num(point.cy);
    return [cx !== undefined && cy !== undefined ? { x, y, cx, cy } : { x, y }];
  });
  return points.length >= 3 ? points : undefined;
}

const SHAPES = [
  'rect',
  'rounded',
  'circle',
  'pill',
  'triangle',
  'diamond',
  'hexagon',
  'star',
  'pentagon',
  'octagon',
  'arrow',
  'chevron',
  'parallelogram',
  'trapezoid',
  'ribbon',
  'custom',
] as const;
const REGIONS = ['BD', 'US', 'UK', 'EU', 'DE', 'JP'] as const;
const STATUSES = ['planned', 'applied', 'interview', 'offer', 'rejected'] as const;
const PAGE_SIZES = ['A4', 'Letter', 'Legal', 'A5'] as const;

function normalizeEntry(raw: Loose): CVEntry {
  return {
    id: str(raw.id) || makeId(),
    title: str(raw.title),
    org: str(raw.org),
    location: str(raw.location),
    start: str(raw.start),
    end: str(raw.end),
    description: str(raw.description),
    bullets: strList(raw.bullets),
    tags: strList(raw.tags),
    relevance: oneOf(raw.relevance, RELEVANCE, 'always'),
    short: optStr(raw.short),
    long: optStr(raw.long),
    onlyInCvIds: idList(raw.onlyInCvIds),
  };
}

function normalizePictures(value: unknown) {
  return Array.isArray(value)
    ? objects(value).flatMap((picture) => {
        const dataUrl = safeImageDataUrl(picture.dataUrl);
        return dataUrl ? [{ id: str(picture.id) || makeId(), dataUrl, caption: str(picture.caption) }] : [];
      })
    : undefined;
}

function normalizeSection(raw: Loose): CVSection {
  const type = oneOf(raw.type, SECTION_TYPES, 'custom');
  return {
    id: str(raw.id) || makeId(),
    type,
    title: str(raw.title) || SECTION_DEFS.find((def) => def.type === type)?.title || 'Custom section',
    entries: objects(raw.entries).map(normalizeEntry),
    hidden: raw.hidden === true ? true : undefined,
    table: normalizeTable(raw.table),
    pictures: normalizePictures(raw.pictures),
    onlyInCvIds: idList(raw.onlyInCvIds),
  };
}

export function normalizeProfile(raw: unknown): Profile | null {
  if (!isObject(raw)) return null;
  const basics = isObject(raw.basics) ? raw.basics : {};
  return {
    id: str(raw.id) || makeId(),
    basics: {
      name: str(basics.name),
      headline: str(basics.headline),
      email: str(basics.email),
      phone: str(basics.phone),
      location: str(basics.location),
      linkedin: str(basics.linkedin),
      website: str(basics.website),
      photoDataUrl: safeImageDataUrl(basics.photoDataUrl),
    },
    summary: str(raw.summary),
    sections: objects(raw.sections).map(normalizeSection),
    isDemo: raw.isDemo === true ? true : undefined,
  };
}

export function normalizePerson(raw: unknown): Person | null {
  const profile = normalizeProfile(raw);
  if (!profile || !isObject(raw)) return null;
  const createdAt = str(raw.createdAt) || nowIso();
  return { ...profile, createdAt, updatedAt: str(raw.updatedAt) || createdAt };
}

const BASICS_KEYS = ['name', 'headline', 'email', 'phone', 'location', 'linkedin', 'website'] as const;

/**
 * Only inline raster images are allowed, so imported data can never point the page at another URL.
 * The whole value must be base64: a value that only starts like an image could otherwise carry
 * markup into exports that are built as text (for example the standalone HTML portfolio).
 */
export function safeImageDataUrl(value: unknown): string | undefined {
  return typeof value === 'string' &&
    /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)
    ? value
    : undefined;
}

function normalizeTheme(raw: unknown): CVTheme {
  const theme = isObject(raw) ? raw : {};
  const color = (value: unknown, fallback: string) =>
    typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;
  return {
    primary: color(theme.primary, DEFAULT_THEME.primary),
    accent: color(theme.accent, DEFAULT_THEME.accent),
    text: color(theme.text, DEFAULT_THEME.text),
    muted: color(theme.muted, DEFAULT_THEME.muted),
    background: color(theme.background, DEFAULT_THEME.background),
    font: isKnownFont(theme.font) ? theme.font : DEFAULT_THEME.font,
    spacing: oneOf(theme.spacing, SPACING, DEFAULT_THEME.spacing),
  };
}

function normalizeElement(raw: Loose): DesignElement {
  return {
    id: str(raw.id) || makeId(),
    kind: oneOf(raw.kind, ELEMENT_KINDS, 'text'),
    binding: optStr(raw.binding),
    text: optStr(raw.text),
    x: num(raw.x, 0),
    y: num(raw.y, 0),
    w: num(raw.w, 20),
    h: num(raw.h, 5),
    color: optStr(raw.color),
    fill: optStr(raw.fill),
    fontSize: typeof raw.fontSize === 'number' ? raw.fontSize : undefined,
    bold: typeof raw.bold === 'boolean' ? raw.bold : undefined,
    rotate: typeof raw.rotate === 'number' ? raw.rotate : undefined,
    locked: typeof raw.locked === 'boolean' ? raw.locked : undefined,
    opacity: typeof raw.opacity === 'number' ? raw.opacity : undefined,
    radius: typeof raw.radius === 'number' ? raw.radius : undefined,
    stroke: optStr(raw.stroke),
    strokeWidth: typeof raw.strokeWidth === 'number' ? raw.strokeWidth : undefined,
    groupId: optStr(raw.groupId),
    imageDataUrl: safeImageDataUrl(raw.imageDataUrl),
    shape: raw.shape === undefined ? undefined : oneOf(raw.shape, SHAPES, 'rect'),
    italic: typeof raw.italic === 'boolean' ? raw.italic : undefined,
    align:
      raw.align === undefined ? undefined : oneOf(raw.align, ['left', 'center', 'right'] as const, 'left'),
    fill2: optStr(raw.fill2),
    fill3: optStr(raw.fill3),
    fillType: raw.fillType === 'linear' || raw.fillType === 'radial' ? raw.fillType : undefined,
    shine:
      raw.shine === undefined
        ? undefined
        : oneOf(raw.shine, ['gloss', 'soft', 'shade', 'edges'] as const, 'soft'),
    points: normalizePoints(raw.points),
    color2: optStr(raw.color2),
    gradientAngle: typeof raw.gradientAngle === 'number' ? raw.gradientAngle : undefined,
    strokeStyle:
      raw.strokeStyle === undefined
        ? undefined
        : oneOf(raw.strokeStyle, ['solid', 'dashed', 'dotted', 'double'] as const, 'solid'),
    shadow:
      raw.shadow === undefined ? undefined : oneOf(raw.shadow, ['none', 'soft', 'strong'] as const, 'none'),
    role:
      raw.role === undefined
        ? undefined
        : oneOf(raw.role, ['title', 'heading', 'subheading', 'body', 'small'] as const, 'body'),
    font: raw.font === undefined ? undefined : isKnownFont(raw.font) ? raw.font : 'Inter',
    underline: typeof raw.underline === 'boolean' ? raw.underline : undefined,
    uppercase: typeof raw.uppercase === 'boolean' ? raw.uppercase : undefined,
    lineHeight: typeof raw.lineHeight === 'number' ? raw.lineHeight : undefined,
    letterSpacing: typeof raw.letterSpacing === 'number' ? raw.letterSpacing : undefined,
    highlight: optStr(raw.highlight),
    imageFit: raw.imageFit === 'cover' || raw.imageFit === 'contain' ? raw.imageFit : undefined,
    grayscale: typeof raw.grayscale === 'boolean' ? raw.grayscale : undefined,
    filters: normalizeFilters(raw.filters),
    table: normalizeTable(raw.table),
  };
}

/** Picture colour grading within sensible limits (anything else is dropped). */
export function normalizeFilters(raw: unknown): ImageFilters | undefined {
  if (!isObject(raw)) return undefined;
  const pick = (value: unknown, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : undefined;
  const filters: ImageFilters = {
    brightness: pick(raw.brightness, 0.3, 2),
    contrast: pick(raw.contrast, 0.3, 2),
    saturate: pick(raw.saturate, 0, 3),
    hue: pick(raw.hue, -180, 180),
    sepia: pick(raw.sepia, 0, 1),
    blur: pick(raw.blur, 0, 8),
  };
  const used = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));
  return Object.keys(used).length ? (used as ImageFilters) : undefined;
}

function normalizeTable(raw: unknown): DesignTable | undefined {
  if (!isObject(raw)) return undefined;
  const rows = Array.isArray(raw.rows)
    ? raw.rows.filter(Array.isArray).map((row) => (row as unknown[]).map((cell) => str(cell)))
    : [];
  if (!rows.length) return undefined;
  const columns = Math.max(...rows.map((row) => row.length), 1);
  return {
    // Every row gets the same number of cells so the table always renders as a grid.
    rows: rows.map((row) => [...row, ...Array<string>(columns - row.length).fill('')]),
    header: typeof raw.header === 'boolean' ? raw.header : undefined,
    striped: typeof raw.striped === 'boolean' ? raw.striped : undefined,
    borders:
      raw.borders === undefined
        ? undefined
        : oneOf(raw.borders, ['all', 'rows', 'outer', 'none'] as const, 'all'),
    borderColor: optStr(raw.borderColor),
    headerFill: optStr(raw.headerFill),
    headerColor: optStr(raw.headerColor),
    stripeFill: optStr(raw.stripeFill),
  };
}

export function normalizeDocument(raw: unknown): CvDocument | null {
  if (!isObject(raw)) return null;
  const base = createDocument(str(raw.name) || 'Untitled CV');
  const overrides: Record<string, Partial<CVEntry>> = {};
  if (isObject(raw.entryOverrides))
    Object.entries(raw.entryOverrides).forEach(([id, value]) => {
      if (!isObject(value)) return;
      const clean = normalizeEntry(value);
      const patch: Partial<CVEntry> = {};
      for (const key of ['title', 'org', 'location', 'start', 'end', 'description', 'short', 'long'] as const)
        if (typeof value[key] === 'string') patch[key] = clean[key];
      if (Array.isArray(value.bullets)) patch.bullets = clean.bullets;
      if (Array.isArray(value.tags)) patch.tags = clean.tags;
      if (value.relevance !== undefined) patch.relevance = clean.relevance;
      overrides[id] = patch;
    });
  let basicsOverrides: Partial<ProfileBasics> | undefined;
  if (isObject(raw.basicsOverrides)) {
    const source = raw.basicsOverrides;
    basicsOverrides = {};
    for (const key of BASICS_KEYS) if (typeof source[key] === 'string') basicsOverrides[key] = source[key];
    if ('photoDataUrl' in source) basicsOverrides.photoDataUrl = safeImageDataUrl(source.photoDataUrl);
  }
  let sectionOverrides: Record<string, SectionOverride> | undefined;
  if (isObject(raw.sectionOverrides)) {
    sectionOverrides = {};
    for (const [id, value] of Object.entries(raw.sectionOverrides)) {
      if (!isObject(value)) continue;
      const override: SectionOverride = {};
      if (typeof value.title === 'string') override.title = value.title;
      if (typeof value.hidden === 'boolean') override.hidden = value.hidden;
      if (value.table !== undefined) override.table = normalizeTable(value.table);
      if (value.pictures !== undefined) override.pictures = normalizePictures(value.pictures);
      sectionOverrides[id] = override;
    }
  }
  const branding = isObject(raw.institutionBranding) ? raw.institutionBranding : undefined;
  return {
    ...base,
    id: str(raw.id) || base.id,
    personId: str(raw.personId),
    purposeId: oneOf(raw.purposeId, PURPOSE_IDS, base.purposeId),
    templateId: str(raw.templateId) || base.templateId,
    pageSize: oneOf(raw.pageSize, PAGE_SIZES, 'A4'),
    textScale:
      typeof raw.textScale === 'number' && Number.isFinite(raw.textScale) && raw.textScale !== 1
        ? Math.min(1.4, Math.max(0.75, raw.textScale))
        : undefined,
    theme: normalizeTheme(raw.theme),
    targetPost: str(raw.targetPost),
    designElements: Array.isArray(raw.designElements)
      ? objects(raw.designElements).map(normalizeElement)
      : base.designElements,
    updatedAt: str(raw.updatedAt) || base.updatedAt,
    region: raw.region === undefined ? undefined : oneOf(raw.region, REGIONS, 'BD'),
    showPhoto: typeof raw.showPhoto === 'boolean' ? raw.showPhoto : undefined,
    coverLetter: optStr(raw.coverLetter),
    statementOfPurpose: optStr(raw.statementOfPurpose),
    targetOrganization: optStr(raw.targetOrganization),
    targetRole: optStr(raw.targetRole),
    institutionBranding: branding
      ? { name: str(branding.name), logoDataUrl: safeImageDataUrl(branding.logoDataUrl) }
      : undefined,
    contentLanguage: raw.contentLanguage === 'bn' ? 'bn' : raw.contentLanguage === 'en' ? 'en' : undefined,
    sectionOrder: Array.isArray(raw.sectionOrder) ? strList(raw.sectionOrder) : undefined,
    entryOrder: Array.isArray(raw.entryOrder) ? strList(raw.entryOrder) : undefined,
    targetKeywords: Array.isArray(raw.targetKeywords) ? strList(raw.targetKeywords) : undefined,
    entryOverrides: isObject(raw.entryOverrides) ? overrides : undefined,
    designStyles: normalizeDesignStyles(raw.designStyles),
    basicsOverrides,
    summaryOverride: optStr(raw.summaryOverride),
    sectionOverrides,
    excludedSectionIds: idList(raw.excludedSectionIds),
    excludedEntryIds: idList(raw.excludedEntryIds),
    design: raw.design === undefined ? undefined : normalizeDesignSpec(raw.design),
    designId: optStr(raw.designId),
  };
}

/** A design read from storage or a file: unknown values fall back to the defaults. */
export function normalizeDesignSpec(raw: unknown): DesignSpec {
  const spec = isObject(raw) ? raw : {};
  const colors = isObject(spec.colors) ? spec.colors : {};
  const fonts = isObject(spec.fonts) ? spec.fonts : {};
  const sizes = isObject(spec.sizes) ? spec.sizes : {};
  const hex = (value: unknown, fallback: string) =>
    typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  const clamp = (value: unknown, min: number, max: number, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const font = (value: unknown, fallback: FontId) =>
    typeof value === 'string' && value in DESIGN_FONTS ? (value as FontId) : fallback;
  const d = DEFAULT_SPEC;
  return {
    layout: oneOf(spec.layout, ['single', 'sidebar-left', 'sidebar-right', 'split'] as const, d.layout),
    sidebarWidth: clamp(spec.sidebarWidth, 20, 45, d.sidebarWidth),
    header: oneOf(spec.header, ['left', 'center', 'band', 'split', 'boxed', 'underline'] as const, d.header),
    heading: oneOf(
      spec.heading,
      [
        'underline',
        'short-bar',
        'band',
        'caps',
        'side-rule',
        'pill',
        'left-bar',
        'boxed',
        'dot',
        'plain',
      ] as const,
      d.heading,
    ),
    dates: oneOf(spec.dates, ['right', 'below', 'timeline'] as const, d.dates),
    skills: oneOf(spec.skills, ['list', 'chips'] as const, d.skills),
    photo: oneOf(spec.photo, ['none', 'circle', 'rounded', 'square'] as const, d.photo),
    contact: oneOf(spec.contact, ['header', 'sidebar'] as const, d.contact),
    decoration: oneOf(
      spec.decoration,
      [
        'none',
        'top-bar',
        'left-stripe',
        'corner',
        'circles',
        'wave',
        'diagonal',
        'bottom-bar',
        'frame',
        'dots',
      ] as const,
      d.decoration,
    ),
    colors: Object.fromEntries(
      Object.entries(d.colors).map(([key, value]) => [key, hex(colors[key], value)]),
    ) as DesignSpec['colors'],
    fonts: { heading: font(fonts.heading, d.fonts.heading), body: font(fonts.body, d.fonts.body) },
    sizes: {
      name: clamp(sizes.name, 16, 48, d.sizes.name),
      heading: clamp(sizes.heading, 9, 20, d.sizes.heading),
      body: clamp(sizes.body, 8, 14, d.sizes.body),
    },
    spacing: oneOf(spec.spacing, SPACING, d.spacing),
    margin: clamp(spec.margin, 18, 80, d.margin),
    sidebarSections: Array.isArray(spec.sidebarSections)
      ? (strList(spec.sidebarSections).filter((type) =>
          SECTION_TYPES.includes(type as SectionType),
        ) as SectionType[])
      : d.sidebarSections,
    photoFilters: normalizeFilters(spec.photoFilters),
  };
}

export function normalizeApplication(raw: Loose): Application {
  return {
    id: str(raw.id) || makeId(),
    organization: str(raw.organization),
    role: str(raw.role),
    deadline: str(raw.deadline),
    status: oneOf(raw.status, STATUSES, 'planned'),
    notes: str(raw.notes),
    cvId: optStr(raw.cvId),
    submittedSnapshotId: optStr(raw.submittedSnapshotId),
    submittedAt: optStr(raw.submittedAt),
  };
}

export function normalizeVersions(raw: unknown): VersionSnapshot[] {
  return objects(raw).flatMap((item) => {
    const profile = normalizeProfile(item.profile);
    const document = normalizeDocument(item.document);
    if (!profile || !document) return [];
    return [
      {
        id: str(item.id) || makeId(),
        label: str(item.label) || 'Checkpoint',
        createdAt: str(item.createdAt),
        profile,
        document: { ...document, personId: document.personId || str(item.personId) },
        personId: optStr(item.personId) || document.personId || undefined,
        cvId: optStr(item.cvId) || document.id,
        submitted: item.submitted === true ? true : undefined,
      },
    ];
  });
}

export function normalizeTemplates(raw: unknown): AppState['savedTemplates'] {
  return objects(raw).map((item) => ({
    id: str(item.id) || makeId(),
    name: str(item.name) || 'Saved template',
    templateId: str(item.templateId) || 'custom',
    theme: normalizeTheme(item.theme),
    designElements: objects(item.designElements).map(normalizeElement),
  }));
}

export function normalizeCatalog(raw: unknown): AppState['catalog'] {
  const catalog = isObject(raw) ? raw : {};
  return {
    people: objects(catalog.people)
      .filter((item) => str(item.id))
      .map((item) => ({ id: str(item.id), name: str(item.name), updatedAt: str(item.updatedAt) })),
    cvs: objects(catalog.cvs)
      .filter((item) => str(item.id) && str(item.personId))
      .map((item) => ({
        id: str(item.id),
        personId: str(item.personId),
        name: str(item.name) || 'Untitled CV',
        purposeId: oneOf(item.purposeId, PURPOSE_IDS, 'job-corporate'),
        updatedAt: str(item.updatedAt),
      })),
  };
}

/** Gives repeated ids a new one, so two CVs or people can never share an id. */
function uniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item) => {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      return item;
    }
    const id = makeId();
    seen.add(id);
    return { ...item, id };
  });
}

export function normalizePreferences(raw: unknown): AppPreferences {
  const prefs = isObject(raw) ? raw : {};
  return {
    language: prefs.language === 'bn' ? 'bn' : prefs.language === 'en' ? 'en' : undefined,
    level:
      prefs.level === undefined
        ? undefined
        : oneOf(prefs.level, ['easy', 'standard', 'pro'] as const, 'standard'),
    rtl: prefs.rtl === true ? true : undefined,
    easyRead: prefs.easyRead === true ? true : undefined,
    highContrast: prefs.highContrast === true ? true : undefined,
    textScale:
      prefs.textScale === undefined
        ? undefined
        : oneOf(prefs.textScale, ['normal', 'large', 'largest'] as const, 'normal'),
    region: prefs.region === undefined ? undefined : oneOf(prefs.region, REGIONS, 'BD'),
  };
}

/**
 * Turns anything read from storage, a project file or a share link into a valid AppState.
 * Unknown fields are dropped and missing ones get defaults, so the UI never sees malformed data.
 * Old workspaces (one shared profile, schema 1-2) are upgraded: the profile becomes a person and
 * every CV belongs to that person. Returns null when the input has no usable people or profile.
 */
export function normalizeState(raw: unknown): AppState | null {
  if (!isObject(raw)) return null;
  if (Array.isArray(raw.people)) return normalizeLibraryState(raw);
  return migrateLegacyState(raw);
}

function migrateLegacyState(raw: Loose): AppState | null {
  const profile = normalizeProfile(raw.profile);
  if (!profile) return null;
  const stamp = nowIso();
  const person: Person = { ...profile, createdAt: stamp, updatedAt: stamp };
  let documents = uniqueIds(
    objects(raw.documents)
      .map(normalizeDocument)
      .filter((doc): doc is CvDocument => doc !== null)
      // In the old layout every CV used the one shared profile, so they all belong to this person.
      .map((doc) => ({ ...doc, personId: person.id })),
  );
  if (!documents.length) documents = [{ ...createDocument('My first CV'), personId: person.id }];
  const activeDocId = documents.some((doc) => doc.id === raw.activeDocId)
    ? (raw.activeDocId as string)
    : documents[0].id;
  return {
    schemaVersion: SCHEMA_VERSION,
    people: [person],
    documents,
    catalog: { people: [], cvs: [] },
    activeDocId,
    applications: objects(raw.applications).map(normalizeApplication),
    savedTemplates: normalizeTemplates(raw.savedTemplates),
    versions: normalizeVersions(raw.versions).map((version) => ({
      ...version,
      personId: person.id,
      document: { ...version.document, personId: person.id },
    })),
    preferences: normalizePreferences(raw.preferences),
  };
}

function normalizeLibraryState(raw: Loose): AppState | null {
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : SCHEMA_VERSION;
  // A file from a newer CV Builder may contain data this version would silently drop.
  if (version > SCHEMA_VERSION) return null;
  const people = uniqueIds(
    objects(raw.people)
      .map(normalizePerson)
      .filter((person): person is Person => person !== null),
  );
  const catalog = normalizeCatalog(raw.catalog);
  let documents = uniqueIds(
    objects(raw.documents)
      .map(normalizeDocument)
      .filter((doc): doc is CvDocument => doc !== null),
  );
  // A loaded CV must have its person loaded too; a CV whose person is missing gets a new,
  // empty person instead of being dropped, so its design and own wording are kept.
  const known = new Set(people.map((person) => person.id));
  documents = documents.map((doc) => {
    if (known.has(doc.personId)) return doc;
    const recovered: Person = { ...createBlankProfile(), createdAt: nowIso(), updatedAt: nowIso() };
    people.push(recovered);
    known.add(recovered.id);
    return { ...doc, personId: recovered.id };
  });
  if (!people.length) people.push({ ...createBlankProfile(), createdAt: nowIso(), updatedAt: nowIso() });
  if (!documents.length) documents = [{ ...createDocument('My first CV'), personId: people[0].id }];
  const activeDocId = documents.some((doc) => doc.id === raw.activeDocId)
    ? (raw.activeDocId as string)
    : documents[0].id;
  return {
    schemaVersion: SCHEMA_VERSION,
    people,
    documents,
    catalog,
    activeDocId,
    applications: objects(raw.applications).map(normalizeApplication),
    savedTemplates: normalizeTemplates(raw.savedTemplates),
    versions: normalizeVersions(raw.versions),
    preferences: normalizePreferences(raw.preferences),
  };
}

/**
 * Strict check for a project file someone opens (unlike storage, which is repaired as far as
 * possible). Returns a plain-language problem, or null when the file can be opened.
 */
export function projectFileProblem(raw: unknown): string | null {
  if (!isObject(raw)) return 'This is not a CV Builder project file.';
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1;
  if (version > SCHEMA_VERSION)
    return 'This project was saved by a newer version of CV Builder. Reload the app to update it, then try again.';
  if (!Array.isArray(raw.documents) || !raw.documents.length || !raw.documents.every(isObject))
    return 'The project file has no CVs in it.';
  if (Array.isArray(raw.people)) {
    if (!raw.people.length || !raw.people.every((item) => isObject(item) && isObject(item.basics)))
      return 'The project file has no valid people in it.';
    return null;
  }
  const profile = raw.profile;
  if (!isObject(profile) || !isObject(profile.basics) || !Array.isArray(profile.sections))
    return 'The project file is missing the personal details or sections.';
  return null;
}

/** Validates a template read from a file or a public Gist. Returns null when it is not a template. */
export function normalizeTemplate(raw: unknown): AppState['savedTemplates'][number] | null {
  if (!isObject(raw) || !isObject(raw.theme) || !Array.isArray(raw.designElements)) return null;
  return {
    id: makeId(),
    name: str(raw.name) || 'Imported template',
    templateId: str(raw.templateId) || 'custom',
    theme: normalizeTheme(raw.theme),
    designElements: objects(raw.designElements).map(normalizeElement),
  };
}

/**
 * Returns the state with a restore point of the current profile and active CV added, so an
 * import that replaces the master profile can always be undone from Version history.
 */
export function withCheckpoint(state: AppState, label: string, submitted = false): AppState {
  const snapshot = createSnapshot(state, label, submitted);
  return withSnapshot(state, snapshot);
}

function withSnapshot(state: AppState, snapshot: VersionSnapshot | null): AppState {
  if (!snapshot) return state;
  // Frozen copies of sent applications are never pushed out by newer checkpoints.
  const kept = (state.versions || []).filter((version) => version.submitted);
  const others = (state.versions || []).filter((version) => !version.submitted).slice(0, 39);
  return { ...state, versions: [snapshot, ...others, ...kept] };
}

/** A frozen copy of a CV (the open one by default): the exact content it shows and its design. */
export function createSnapshot(
  state: AppState,
  label: string,
  submitted = false,
  cvId = state.activeDocId,
): VersionSnapshot | null {
  const active =
    state.documents.find((doc) => doc.id === cvId) ?? (cvId ? undefined : getActiveDocument(state));
  const person = active && getPerson(state, active.personId);
  if (!active || !person) return null;
  return {
    id: makeId(),
    label,
    createdAt: nowIso(),
    profile: structuredClone(composeProfile(person, active)),
    document: structuredClone(active),
    personId: person.id,
    cvId: active.id,
    submitted: submitted || undefined,
  };
}

/**
 * Freezes the CV an application was sent with, so later edits to that CV (or to the person's
 * details) never change what the record says was sent. The CV's person must be loaded.
 */
export function markSubmitted(state: AppState, applicationId: string): AppState {
  const application = state.applications.find((item) => item.id === applicationId);
  if (!application?.cvId || application.submittedSnapshotId) return state;
  const snapshot = createSnapshot(
    state,
    `Sent: ${application.organization || 'application'}${application.role ? ` – ${application.role}` : ''}`,
    true,
    application.cvId,
  );
  if (!snapshot) return state;
  const next = withSnapshot(state, snapshot);
  return {
    ...next,
    applications: next.applications.map((item) =>
      item.id === applicationId
        ? {
            ...item,
            submittedSnapshotId: snapshot.id,
            submittedAt: snapshot.createdAt,
            status: item.status === 'planned' ? 'applied' : item.status,
          }
        : item,
    ),
  };
}

export function createFreshState(): AppState {
  return normalizeState(createInitialState())!;
}

export { composeProfile };
