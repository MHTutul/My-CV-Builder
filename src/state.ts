import { normalizeDesignStyles } from './designStyles';
import { DEFAULT_THEME, PURPOSES, SECTION_DEFS, createDocument, createInitialState, makeId } from './data';
import type {
  AppPreferences,
  AppState,
  Application,
  CVEntry,
  CVSection,
  CVTheme,
  CvDocument,
  DesignElement,
  DesignTable,
  Profile,
  PurposeId,
  SectionType,
  VersionSnapshot,
} from './types';

/** Bump when the stored shape changes, and add a migration step in normalizeState. */
export const SCHEMA_VERSION = 2;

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

const PURPOSE_IDS = PURPOSES.map((purpose) => purpose.id) as PurposeId[];
const SECTION_TYPES = [...SECTION_DEFS.map((def) => def.type), 'custom'] as SectionType[];
const RELEVANCE = ['always', 'job', 'scholarship', 'internship', 'hide'] as const;
const FONTS = ['Inter', 'Georgia', 'Arial', 'Trebuchet MS'] as const;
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
const SHAPES = ['rect', 'rounded', 'circle', 'pill', 'triangle', 'diamond', 'hexagon'] as const;
const REGIONS = ['BD', 'US', 'UK', 'EU', 'DE', 'JP'] as const;
const STATUSES = ['planned', 'applied', 'interview', 'offer', 'rejected'] as const;
const PAGE_SIZES = ['A4', 'Letter'] as const;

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
  };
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
    pictures: Array.isArray(raw.pictures)
      ? objects(raw.pictures).flatMap((picture) => {
          const dataUrl = safeImageDataUrl(picture.dataUrl);
          return dataUrl ? [{ id: str(picture.id) || makeId(), dataUrl, caption: str(picture.caption) }] : [];
        })
      : undefined,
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
    font: oneOf(theme.font, FONTS, DEFAULT_THEME.font),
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
    font: raw.font === undefined ? undefined : oneOf(raw.font, FONTS, 'Inter'),
    underline: typeof raw.underline === 'boolean' ? raw.underline : undefined,
    uppercase: typeof raw.uppercase === 'boolean' ? raw.uppercase : undefined,
    lineHeight: typeof raw.lineHeight === 'number' ? raw.lineHeight : undefined,
    letterSpacing: typeof raw.letterSpacing === 'number' ? raw.letterSpacing : undefined,
    highlight: optStr(raw.highlight),
    imageFit: raw.imageFit === 'cover' || raw.imageFit === 'contain' ? raw.imageFit : undefined,
    grayscale: typeof raw.grayscale === 'boolean' ? raw.grayscale : undefined,
    table: normalizeTable(raw.table),
  };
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
      overrides[id] = patch;
    });
  const branding = isObject(raw.institutionBranding) ? raw.institutionBranding : undefined;
  return {
    ...base,
    id: str(raw.id) || base.id,
    purposeId: oneOf(raw.purposeId, PURPOSE_IDS, base.purposeId),
    templateId: str(raw.templateId) || base.templateId,
    pageSize: oneOf(raw.pageSize, PAGE_SIZES, 'A4'),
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
  };
}

function normalizeApplication(raw: Loose): Application {
  return {
    id: str(raw.id) || makeId(),
    organization: str(raw.organization),
    role: str(raw.role),
    deadline: str(raw.deadline),
    status: oneOf(raw.status, STATUSES, 'planned'),
    notes: str(raw.notes),
    cvId: optStr(raw.cvId),
  };
}

function normalizePreferences(raw: unknown): AppPreferences {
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
 * Returns null when the input has no usable profile.
 */
export function normalizeState(raw: unknown): AppState | null {
  if (!isObject(raw)) return null;
  const profile = normalizeProfile(raw.profile);
  if (!profile) return null;
  let documents = objects(raw.documents)
    .map(normalizeDocument)
    .filter((doc): doc is CvDocument => doc !== null);
  if (!documents.length) documents = [createDocument('My first CV')];
  const ids = new Set<string>();
  documents = documents.map((doc) => {
    if (!ids.has(doc.id)) {
      ids.add(doc.id);
      return doc;
    }
    const id = makeId();
    ids.add(id);
    return { ...doc, id };
  });
  const activeDocId = documents.some((doc) => doc.id === raw.activeDocId)
    ? (raw.activeDocId as string)
    : documents[0].id;
  const versions: VersionSnapshot[] = objects(raw.versions).flatMap((item) => {
    const versionProfile = normalizeProfile(item.profile);
    const versionDoc = normalizeDocument(item.document);
    return versionProfile && versionDoc
      ? [
          {
            id: str(item.id) || makeId(),
            label: str(item.label) || 'Checkpoint',
            createdAt: str(item.createdAt),
            profile: versionProfile,
            document: versionDoc,
          },
        ]
      : [];
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    profile,
    documents,
    activeDocId,
    applications: objects(raw.applications).map(normalizeApplication),
    savedTemplates: objects(raw.savedTemplates).map((item) => ({
      id: str(item.id) || makeId(),
      name: str(item.name) || 'Saved template',
      templateId: str(item.templateId) || 'custom',
      theme: normalizeTheme(item.theme),
      designElements: objects(item.designElements).map(normalizeElement),
    })),
    versions,
    preferences: normalizePreferences(raw.preferences),
  };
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
export function withCheckpoint(state: AppState, label: string): AppState {
  const active = state.documents.find((doc) => doc.id === state.activeDocId) || state.documents[0];
  if (!active) return state;
  const snapshot: VersionSnapshot = {
    id: makeId(),
    label,
    createdAt: new Date().toISOString(),
    profile: structuredClone(state.profile),
    document: structuredClone(active),
  };
  return { ...state, versions: [snapshot, ...(state.versions || [])].slice(0, 40) };
}

export function createFreshState(): AppState {
  return normalizeState(createInitialState())!;
}
