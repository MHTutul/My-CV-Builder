export type PurposeId =
  | 'job-corporate'
  | 'job-tech'
  | 'internship'
  | 'scholarship-masters'
  | 'scholarship-phd'
  | 'admission'
  | 'academic-job'
  | 'creative'
  | 'trade-job'
  | 'overseas-job'
  | 'first-job'
  | 'custom';

export type SectionType =
  | 'experience'
  | 'education'
  | 'research'
  | 'projects'
  | 'publications'
  | 'skills'
  | 'softSkills'
  | 'certifications'
  | 'training'
  | 'awards'
  | 'testScores'
  | 'leadership'
  | 'volunteer'
  | 'languages'
  | 'hobbies'
  | 'references'
  | 'courses'
  | 'thesis'
  | 'conferences'
  | 'grants'
  | 'teaching'
  | 'patents'
  | 'memberships'
  | 'extracurricular'
  | 'portfolio'
  | 'table'
  | 'pictures'
  | 'custom';

export interface CVEntry {
  id: string;
  title: string;
  org: string;
  location: string;
  start: string;
  end: string;
  description: string;
  bullets: string[];
  tags: string[];
  relevance: 'always' | 'job' | 'scholarship' | 'internship' | 'hide';
  short?: string;
  long?: string;
  /**
   * Set when the entry was added for particular CVs only ("this CV only"); it is then not shown
   * in the person's other CVs. Unset means it belongs to all of the person's CVs.
   */
  onlyInCvIds?: string[];
}

export interface SectionPicture {
  id: string;
  dataUrl: string;
  caption: string;
}

export interface CVSection {
  id: string;
  type: SectionType;
  title: string;
  entries: CVEntry[];
  hidden?: boolean;
  /** Content of a 'table' section; styled by the CV's table style. */
  table?: DesignTable;
  /** Content of a 'pictures' section; framed by the CV's picture style. */
  pictures?: SectionPicture[];
  /** Same meaning as CVEntry.onlyInCvIds. */
  onlyInCvIds?: string[];
}

export interface ProfileBasics {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
  photoDataUrl?: string;
}

export interface Profile {
  id: string;
  basics: ProfileBasics;
  summary: string;
  sections: CVSection[];
  isDemo?: boolean;
}

/**
 * A person whose CVs are kept in the library. Their details are stored once and shared by all
 * of their CVs; each CV only stores what it changes (see CvDocument).
 */
export interface Person extends Profile {
  createdAt: string;
  updatedAt: string;
}

/** Per-CV changes to a section of the person's shared data. */
export interface SectionOverride {
  title?: string;
  hidden?: boolean;
  table?: DesignTable;
  pictures?: SectionPicture[];
}

/** Short descriptions kept for every person and CV, including those not loaded yet. */
export interface PersonMeta {
  id: string;
  name: string;
  updatedAt: string;
}
export interface CvMeta {
  id: string;
  personId: string;
  name: string;
  purposeId: PurposeId;
  updatedAt: string;
}

export interface CVTheme {
  primary: string;
  accent: string;
  text: string;
  muted: string;
  background: string;
  /** A family from fontCatalog.ts. */
  font: string;
  spacing: 'compact' | 'normal' | 'airy';
}

/** Named text styles shared by the whole CV design. */
export type TextRole = 'title' | 'heading' | 'subheading' | 'body' | 'small';
export type LineStyle = 'solid' | 'dashed' | 'dotted' | 'double';
export type ShadowStyle = 'none' | 'soft' | 'strong';

export interface TextStyle {
  size: number;
  /** Unset means the matching theme colour. */
  color?: string;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  font?: CVTheme['font'];
}

/**
 * The CV-wide look for custom designs. Every item follows these unless it has its own value
 * for a setting, so changing a style here restyles every item that has not been customised.
 * Colours left unset follow the theme (primary, accent, text, muted).
 */
export interface DesignStyles {
  text: Record<TextRole, TextStyle>;
  shape: {
    fill?: string;
    fill2?: string;
    gradientAngle?: number;
    radius: number;
    stroke?: string;
    strokeWidth: number;
    strokeStyle: LineStyle;
    shadow: ShadowStyle;
  };
  line: { color?: string; width: number; style: LineStyle };
  picture: {
    shape: 'rect' | 'rounded' | 'circle';
    stroke?: string;
    strokeWidth: number;
    shadow: ShadowStyle;
    grayscale: boolean;
  };
  table: Required<Pick<DesignTable, 'header' | 'striped' | 'borders'>> &
    Pick<DesignTable, 'borderColor' | 'headerFill' | 'headerColor' | 'stripeFill'>;
}

export type ShapeKind =
  | 'rect'
  | 'rounded'
  | 'circle'
  | 'pill'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'pentagon'
  | 'octagon'
  | 'arrow'
  | 'chevron'
  | 'parallelogram'
  | 'trapezoid'
  | 'ribbon'
  /** Drawn or reshaped by the user: its outline is in `points`. */
  | 'custom';

/**
 * A corner of a custom shape, in percent of the shape's box (0–100). When cx/cy are set, the side
 * that ends at this corner (coming from the previous corner) is curved, bending towards cx/cy.
 */
export interface ShapePoint {
  x: number;
  y: number;
  cx?: number;
  cy?: number;
}

/** Shading laid over a shape's colour. */
export type ShapeShine = 'gloss' | 'soft' | 'shade' | 'edges';

/** Photo colour grading, as CSS filter amounts (1 = unchanged, 0 for hue, sepia and blur). */
export interface ImageFilters {
  brightness?: number;
  contrast?: number;
  saturate?: number;
  hue?: number;
  sepia?: number;
  blur?: number;
}

export interface DesignElement {
  id: string;
  kind: 'field' | 'text' | 'section' | 'shape' | 'divider' | 'image' | 'icon' | 'skill' | 'qr' | 'table';
  binding?: string;
  text?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  fill?: string;
  fontSize?: number;
  bold?: boolean;
  rotate?: number;
  locked?: boolean;
  opacity?: number;
  radius?: number;
  stroke?: string;
  strokeWidth?: number;
  groupId?: string;
  imageDataUrl?: string;
  shape?: ShapeKind;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  /** Text style this item follows; chosen from the item kind when unset. */
  role?: TextRole;
  /** Second colour for a gradient fill; 'none' forces a solid fill. */
  fill2?: string;
  gradientAngle?: number;
  /** Gradient shape: along a direction (default) or outwards from the centre. */
  fillType?: 'linear' | 'radial';
  /** Optional middle colour of a gradient. */
  fill3?: string;
  /** Shading effect over the fill. */
  shine?: ShapeShine;
  /** Outline of a custom shape (shape 'custom'). */
  points?: ShapePoint[];
  strokeStyle?: LineStyle;
  shadow?: ShadowStyle;
  /** Per-element font; the CV theme font when unset. */
  font?: CVTheme['font'];
  underline?: boolean;
  uppercase?: boolean;
  lineHeight?: number;
  letterSpacing?: number;
  /** Second text colour: the text is drawn with a gradient from color to color2. */
  color2?: string;
  /** Background behind text, tables and icons. */
  highlight?: string;
  imageFit?: 'cover' | 'contain';
  grayscale?: boolean;
  /** Colour grading for pictures. */
  filters?: ImageFilters;
  table?: DesignTable;
}

export interface DesignTable {
  rows: string[][];
  /** Unset style settings follow the CV's table style. */
  header?: boolean;
  striped?: boolean;
  borders?: 'all' | 'rows' | 'outer' | 'none';
  borderColor?: string;
  headerFill?: string;
  headerColor?: string;
  stripeFill?: string;
}

/** Paper sizes: A4 (most of the world), US Letter, US Legal and the smaller A5. */
export type PageSize = 'A4' | 'Letter' | 'Legal' | 'A5';

export type RegionPreset = 'BD' | 'US' | 'UK' | 'EU' | 'DE' | 'JP';

export interface InstitutionBranding {
  name: string;
  logoDataUrl?: string;
}

export interface CvDocument {
  id: string;
  /** The person this CV is for; their shared details are the starting content. */
  personId: string;
  name: string;
  purposeId: PurposeId;
  templateId: string;
  pageSize: PageSize;
  /** Makes all text on the CV larger or smaller (1 = as designed). */
  textScale?: number;
  theme: CVTheme;
  targetPost: string;
  designElements: DesignElement[];
  updatedAt: string;
  region?: RegionPreset;
  showPhoto?: boolean;
  coverLetter?: string;
  statementOfPurpose?: string;
  targetOrganization?: string;
  targetRole?: string;
  institutionBranding?: InstitutionBranding;
  contentLanguage?: 'en' | 'bn';
  sectionOrder?: string[];
  entryOrder?: string[];
  targetKeywords?: string[];
  /** This CV's own wording for entries of the shared data (only the fields that differ). */
  entryOverrides?: Record<string, Partial<CVEntry>>;
  designStyles?: DesignStyles;
  /** The look of a CV made from the design library (templateId 'design'); see designs/spec.ts. */
  design?: import('./designs/spec').DesignSpec;
  /** Which library design the CV started from, to offer "reset to original". */
  designId?: string;
  /** This CV's own values for personal details and the summary (only those that differ). */
  basicsOverrides?: Partial<ProfileBasics>;
  summaryOverride?: string;
  sectionOverrides?: Record<string, SectionOverride>;
  /** Shared sections and entries left out of this CV (they stay in the shared data). */
  excludedSectionIds?: string[];
  excludedEntryIds?: string[];
}

/** A frozen copy of a CV exactly as it was: the details it showed and its design. */
export interface VersionSnapshot {
  id: string;
  label: string;
  createdAt: string;
  profile: Profile;
  document: CvDocument;
  personId?: string;
  cvId?: string;
  /** Set for the copy saved when an application was sent; it is never changed afterwards. */
  submitted?: boolean;
}

export interface AppPreferences {
  language?: 'en' | 'bn';
  level?: 'easy' | 'standard' | 'pro';
  rtl?: boolean;
  easyRead?: boolean;
  highContrast?: boolean;
  textScale?: 'normal' | 'large' | 'largest';
  region?: RegionPreset;
}

export interface Application {
  id: string;
  organization: string;
  role: string;
  deadline: string;
  status: 'planned' | 'applied' | 'interview' | 'offer' | 'rejected';
  notes: string;
  cvId?: string;
  /** The frozen copy of the CV that was sent (see VersionSnapshot.submitted). */
  submittedSnapshotId?: string;
  submittedAt?: string;
}

/**
 * The workspace in memory. Only the people (and their CVs) that have been opened are loaded;
 * `catalog` lists everything in the library so lists can show people and CVs not yet loaded.
 */
export interface AppState {
  schemaVersion?: number;
  people: Person[];
  documents: CvDocument[];
  catalog: { people: PersonMeta[]; cvs: CvMeta[] };
  activeDocId: string;
  applications: Application[];
  savedTemplates: {
    id: string;
    name: string;
    templateId: string;
    theme: CVTheme;
    designElements: DesignElement[];
  }[];
  versions?: VersionSnapshot[];
  preferences?: AppPreferences;
}

/** The workspace layout before people existed (schema 1 and 2): one shared profile for every CV. */
export interface LegacyAppState extends Omit<AppState, 'people' | 'catalog' | 'documents'> {
  profile: Profile;
  documents: Omit<CvDocument, 'personId'>[];
}
