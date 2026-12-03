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

export interface CVTheme {
  primary: string;
  accent: string;
  text: string;
  muted: string;
  background: string;
  font: 'Inter' | 'Georgia' | 'Arial' | 'Trebuchet MS';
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

export type ShapeKind = 'rect' | 'rounded' | 'circle' | 'pill' | 'triangle' | 'diamond' | 'hexagon';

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

export type RegionPreset = 'BD' | 'US' | 'UK' | 'EU' | 'DE' | 'JP';

export interface InstitutionBranding {
  name: string;
  logoDataUrl?: string;
}

export interface CvDocument {
  id: string;
  name: string;
  purposeId: PurposeId;
  templateId: string;
  pageSize: 'A4' | 'Letter';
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
  entryOverrides?: Record<string, Partial<CVEntry>>;
  designStyles?: DesignStyles;
}

export interface VersionSnapshot {
  id: string;
  label: string;
  createdAt: string;
  profile: Profile;
  document: CvDocument;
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
}

export interface AppState {
  schemaVersion?: number;
  profile: Profile;
  documents: CvDocument[];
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
