import type { PurposeId } from '../types';
import { DEFAULT_SPEC, paletteFrom, type DesignSpec, type Harmony } from './spec';

/**
 * The design library: original CV designs for different purposes. Each one is only a look
 * (layout, colours, fonts, headings, shapes); the content comes from the person's details.
 * They are built from common professional conventions, not copied from other products.
 */
export type DesignCategory =
  | 'Simple & ATS'
  | 'Corporate & banking'
  | 'Tech & engineering'
  | 'Students & first job'
  | 'Academic & research'
  | 'Scholarship & admission'
  | 'Creative'
  | 'Executive'
  | 'Healthcare & teaching'
  | 'Trade & overseas';

export interface DesignPreset {
  id: string;
  name: string;
  description: string;
  category: DesignCategory;
  purposes: PurposeId[];
  /** How well applicant tracking systems read it: single plain columns read best. */
  ats: 'high' | 'medium' | 'low';
  spec: DesignSpec;
}

type Patch = Partial<Omit<DesignSpec, 'colors' | 'fonts' | 'sizes'>> & {
  colors?: Partial<DesignSpec['colors']>;
  fonts?: Partial<DesignSpec['fonts']>;
  sizes?: Partial<DesignSpec['sizes']>;
};

const palette = (base: string, harmony: Harmony = 'analogous', darkSidebar = false) =>
  paletteFrom(base, harmony, darkSidebar);

function design(
  id: string,
  name: string,
  description: string,
  category: DesignCategory,
  purposes: PurposeId[],
  colors: DesignSpec['colors'],
  patch: Patch,
): DesignPreset {
  const spec: DesignSpec = {
    ...DEFAULT_SPEC,
    ...patch,
    colors: { ...colors, ...patch.colors },
    fonts: { ...DEFAULT_SPEC.fonts, ...patch.fonts },
    sizes: { ...DEFAULT_SPEC.sizes, ...patch.sizes },
    sidebarSections: patch.sidebarSections ?? DEFAULT_SPEC.sidebarSections,
  };
  const ats =
    spec.layout === 'single' && spec.decoration !== 'wave' && spec.header !== 'band'
      ? 'high'
      : spec.layout === 'single'
        ? 'medium'
        : 'low';
  return { id, name, description, category, purposes, ats, spec };
}

const JOBS: PurposeId[] = ['job-corporate', 'first-job'];
const TECH: PurposeId[] = ['job-tech', 'internship'];
const STUDENT: PurposeId[] = ['first-job', 'internship', 'admission'];
const ACADEMIC: PurposeId[] = ['academic-job', 'scholarship-phd'];
const SCHOLAR: PurposeId[] = ['scholarship-masters', 'scholarship-phd', 'admission'];
const CREATIVE: PurposeId[] = ['creative', 'first-job'];
const TRADE: PurposeId[] = ['trade-job', 'overseas-job'];

export const DESIGNS: DesignPreset[] = [
  // ---- Simple & ATS: one column, plain headings, read reliably by hiring software ----
  design(
    'plain-ats',
    'Plain Professional',
    'One column, clear rules, safest for online applications',
    'Simple & ATS',
    JOBS,
    palette('#2b2f36', 'mono'),
    {
      photo: 'none',
      fonts: { heading: 'arial', body: 'arial' },
      heading: 'underline',
    },
  ),
  design(
    'clean-line',
    'Clean Line',
    'Thin accent rules and generous white space',
    'Simple & ATS',
    JOBS,
    palette('#1f3a68'),
    {
      photo: 'none',
      heading: 'side-rule',
      fonts: { heading: 'helvetica', body: 'helvetica' },
    },
  ),
  design(
    'compact-one-page',
    'Compact One Page',
    'Tighter spacing to fit more on one page',
    'Simple & ATS',
    JOBS,
    palette('#30343b', 'mono'),
    {
      photo: 'none',
      spacing: 'compact',
      heading: 'caps',
      sizes: { name: 24, heading: 11.5, body: 9.8 },
      margin: 36,
      fonts: { heading: 'calibri', body: 'calibri' },
    },
  ),
  design(
    'serif-standard',
    'Serif Standard',
    'Traditional serif type, centred name',
    'Simple & ATS',
    [...JOBS, 'academic-job'],
    palette('#2a2a2a', 'mono'),
    {
      photo: 'none',
      header: 'center',
      heading: 'underline',
      fonts: { heading: 'georgia', body: 'georgia' },
    },
  ),
  design(
    'minimal-mono',
    'Minimal Mono',
    'Black and grey only, nothing extra',
    'Simple & ATS',
    JOBS,
    palette('#111111', 'mono'),
    {
      photo: 'none',
      heading: 'plain',
      header: 'underline',
      fonts: { heading: 'helvetica', body: 'helvetica' },
    },
  ),
  design(
    'ats-blue-accent',
    'Blue Accent ATS',
    'Plain layout with a calm blue accent',
    'Simple & ATS',
    JOBS,
    palette('#1565c0'),
    {
      photo: 'none',
      heading: 'short-bar',
      fonts: { heading: 'inter', body: 'inter' },
    },
  ),

  // ---- Corporate & banking ----
  design(
    'bank-officer',
    'Bank Officer',
    'Formal navy with a photo, suits banks and offices',
    'Corporate & banking',
    ['job-corporate'],
    palette('#14305e'),
    {
      header: 'split',
      heading: 'band',
      photo: 'rounded',
      fonts: { heading: 'cambria', body: 'calibri' },
    },
  ),
  design(
    'corporate-sidebar',
    'Corporate Sidebar',
    'Light sidebar for skills and languages',
    'Corporate & banking',
    ['job-corporate'],
    palette('#1f3a68'),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'underline',
      photo: 'circle',
    },
  ),
  design(
    'finance-slate',
    'Finance Slate',
    'Slate tones and precise alignment',
    'Corporate & banking',
    ['job-corporate'],
    palette('#3d4f66', 'soft'),
    {
      header: 'split',
      heading: 'left-bar',
      photo: 'none',
      fonts: { heading: 'helvetica', body: 'helvetica' },
    },
  ),
  design(
    'consulting',
    'Consulting',
    'Strong headings, results first',
    'Corporate & banking',
    ['job-corporate'],
    palette('#0f4c5c'),
    {
      heading: 'caps',
      header: 'underline',
      decoration: 'top-bar',
      photo: 'none',
      fonts: { heading: 'gothic', body: 'arial' },
    },
  ),
  design(
    'marketing-pro',
    'Marketing Pro',
    'Confident colour band for client-facing roles',
    'Corporate & banking',
    ['job-corporate', 'creative'],
    palette('#a33a62', 'soft'),
    {
      header: 'band',
      heading: 'dot',
      photo: 'circle',
      decoration: 'none',
      skills: 'chips',
    },
  ),
  design(
    'hr-people',
    'People & HR',
    'Warm, approachable and tidy',
    'Corporate & banking',
    ['job-corporate'],
    palette('#a4482c'),
    {
      layout: 'sidebar-right',
      heading: 'short-bar',
      photo: 'circle',
      contact: 'sidebar',
    },
  ),
  design(
    'sales-dynamic',
    'Sales Dynamic',
    'Diagonal header for energetic roles',
    'Corporate & banking',
    ['job-corporate'],
    palette('#c0392b', 'analogous'),
    {
      decoration: 'diagonal',
      header: 'band',
      heading: 'pill',
      photo: 'rounded',
      skills: 'chips',
    },
  ),

  // ---- Tech & engineering ----
  design(
    'developer-dark',
    'Developer Dark Sidebar',
    'Dark sidebar, skills as tags',
    'Tech & engineering',
    TECH,
    palette('#0f172a', 'triad', true),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      skills: 'chips',
      heading: 'side-rule',
      photo: 'circle',
      fonts: { heading: 'inter', body: 'inter' },
    },
  ),
  design(
    'code-mono',
    'Code Mono',
    'Typewriter headings for developers',
    'Tech & engineering',
    TECH,
    palette('#0b6e4f', 'mono'),
    {
      heading: 'caps',
      fonts: { heading: 'mono', body: 'helvetica' },
      skills: 'chips',
      photo: 'none',
      decoration: 'left-stripe',
    },
  ),
  design(
    'engineer-blueprint',
    'Engineer Blueprint',
    'Blueprint blue with a timeline',
    'Tech & engineering',
    ['job-tech', 'trade-job'],
    palette('#1c4e80', 'analogous'),
    {
      dates: 'timeline',
      heading: 'underline',
      header: 'split',
      photo: 'none',
    },
  ),
  design(
    'data-analyst',
    'Data Analyst',
    'Clean grid feel, numbers stand out',
    'Tech & engineering',
    TECH,
    palette('#3b3aa8'),
    {
      layout: 'sidebar-right',
      contact: 'sidebar',
      skills: 'chips',
      heading: 'short-bar',
      photo: 'none',
    },
  ),
  design(
    'startup-modern',
    'Startup Modern',
    'Rounded accents and a soft corner shape',
    'Tech & engineering',
    ['job-tech', 'creative'],
    palette('#6c3ce0', 'complement'),
    {
      decoration: 'circles',
      heading: 'pill',
      skills: 'chips',
      photo: 'circle',
      fonts: { heading: 'gothic', body: 'inter' },
    },
  ),
  design(
    'it-support',
    'IT Support',
    'Practical, easy to scan',
    'Tech & engineering',
    ['job-tech', 'trade-job'],
    palette('#0f6b66'),
    {
      heading: 'left-bar',
      photo: 'rounded',
      header: 'left',
      fonts: { heading: 'verdana', body: 'verdana' },
      sizes: { body: 10 },
    },
  ),
  design(
    'electrical-eng',
    'Electrical Engineer',
    'Split columns for skills and projects',
    'Tech & engineering',
    ['job-tech'],
    palette('#8a6a12', 'complement'),
    {
      layout: 'split',
      heading: 'underline',
      photo: 'none',
      header: 'center',
    },
  ),

  // ---- Students & first job ----
  design(
    'fresh-graduate',
    'Fresh Graduate',
    'Friendly and clear for a first CV',
    'Students & first job',
    STUDENT,
    palette('#1565c0', 'analogous'),
    {
      heading: 'short-bar',
      photo: 'circle',
      decoration: 'top-bar',
      skills: 'chips',
    },
  ),
  design(
    'campus-sidebar',
    'Campus Sidebar',
    'Education first, skills on the side',
    'Students & first job',
    STUDENT,
    palette('#0f6b66', 'soft'),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'caps',
      photo: 'circle',
      skills: 'chips',
    },
  ),
  design(
    'internship-bright',
    'Internship Bright',
    'Bright accent with tidy sections',
    'Students & first job',
    ['internship', 'first-job'],
    palette('#e0632f', 'analogous'),
    {
      heading: 'pill',
      header: 'left',
      photo: 'rounded',
      skills: 'chips',
      decoration: 'corner',
    },
  ),
  design(
    'first-job-simple',
    'First Job Simple',
    'Simple layout that puts skills forward',
    'Students & first job',
    ['first-job'],
    palette('#2f5d3a', 'mono'),
    {
      heading: 'underline',
      photo: 'none',
      skills: 'chips',
      fonts: { heading: 'trebuchet', body: 'trebuchet' },
    },
  ),
  design(
    'student-leader',
    'Student Leader',
    'Highlights clubs, events and volunteering',
    'Students & first job',
    STUDENT,
    palette('#5b2a6e', 'complement'),
    {
      layout: 'sidebar-right',
      contact: 'sidebar',
      heading: 'dot',
      photo: 'circle',
      decoration: 'dots',
    },
  ),
  design(
    'soft-pastel',
    'Soft Pastel',
    'Gentle colours, easy reading',
    'Students & first job',
    STUDENT,
    palette('#7d9bb8', 'soft'),
    {
      heading: 'boxed',
      photo: 'circle',
      header: 'center',
      decoration: 'wave',
      fonts: { heading: 'gothic', body: 'inter' },
    },
  ),

  // ---- Academic & research ----
  design(
    'academic-classic',
    'Academic Classic',
    'Formal serif CV for faculty and research posts',
    'Academic & research',
    ACADEMIC,
    palette('#2a2a2a', 'mono'),
    {
      header: 'center',
      heading: 'caps',
      photo: 'none',
      fonts: { heading: 'garamond', body: 'garamond' },
      sizes: { body: 11 },
    },
  ),
  design(
    'research-timeline',
    'Research Timeline',
    'Dates in a timeline for long histories',
    'Academic & research',
    ACADEMIC,
    palette('#1f3a68', 'mono'),
    {
      dates: 'timeline',
      heading: 'side-rule',
      photo: 'none',
      fonts: { heading: 'palatino', body: 'palatino' },
    },
  ),
  design(
    'lab-scientist',
    'Lab Scientist',
    'Teal accents for science and health research',
    'Academic & research',
    ACADEMIC,
    palette('#0f6b66'),
    {
      heading: 'left-bar',
      header: 'split',
      photo: 'none',
      fonts: { heading: 'cambria', body: 'cambria' },
    },
  ),
  design(
    'publication-list',
    'Publication Focus',
    'Compact, built for many publications',
    'Academic & research',
    ACADEMIC,
    palette('#4a3b2a', 'mono'),
    {
      spacing: 'compact',
      heading: 'underline',
      photo: 'none',
      fonts: { heading: 'times', body: 'times' },
      sizes: { name: 24, body: 10.5 },
    },
  ),
  design(
    'lecturer',
    'Lecturer',
    'Teaching and research side by side',
    'Academic & research',
    ['academic-job'],
    palette('#5b2a6e', 'mono'),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'caps',
      photo: 'rounded',
      fonts: { heading: 'georgia', body: 'georgia' },
    },
  ),
  design(
    'research-scholar',
    'Research Scholar',
    'Classic serif with side rules for publications and grants',
    'Academic & research',
    ACADEMIC,
    palette('#2f4858', 'soft'),
    {
      header: 'left',
      heading: 'side-rule',
      photo: 'none',
      fonts: { heading: 'cambria', body: 'cambria' },
    },
  ),

  // ---- Scholarship & admission ----
  design(
    'scholarship-formal',
    'Scholarship Formal',
    'Calm and serious for scholarship panels',
    'Scholarship & admission',
    SCHOLAR,
    palette('#14305e', 'mono'),
    {
      header: 'center',
      heading: 'short-bar',
      photo: 'none',
      fonts: { heading: 'palatino', body: 'georgia' },
    },
  ),
  design(
    'masters-applicant',
    'Master’s Applicant',
    'Education and research up front',
    'Scholarship & admission',
    SCHOLAR,
    palette('#0f4c5c'),
    {
      layout: 'sidebar-right',
      contact: 'sidebar',
      heading: 'underline',
      photo: 'none',
      sidebarSections: ['skills', 'languages', 'testScores', 'certifications', 'awards'],
    },
  ),
  design(
    'europe-style',
    'Europe Style',
    'Structured with a left column, familiar in Europe',
    'Scholarship & admission',
    [...SCHOLAR, 'overseas-job'],
    palette('#1d4f91'),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'band',
      photo: 'square',
      dates: 'below',
    },
  ),
  design(
    'study-abroad',
    'Study Abroad',
    'Friendly and modern for admissions',
    'Scholarship & admission',
    ['admission', 'scholarship-masters'],
    palette('#2e7d32', 'analogous'),
    {
      heading: 'pill',
      decoration: 'circles',
      photo: 'circle',
      skills: 'chips',
    },
  ),
  design(
    'phd-research',
    'PhD Candidate',
    'Long-form academic layout',
    'Scholarship & admission',
    ['scholarship-phd'],
    palette('#3d4f66', 'soft'),
    {
      heading: 'caps',
      header: 'underline',
      dates: 'timeline',
      photo: 'none',
      fonts: { heading: 'cambria', body: 'cambria' },
    },
  ),
  design(
    'global-applicant',
    'Global Applicant',
    'Test scores and languages in a side column, for study abroad',
    'Scholarship & admission',
    SCHOLAR,
    palette('#0b6e99', 'triad'),
    {
      layout: 'sidebar-right',
      contact: 'sidebar',
      heading: 'short-bar',
      photo: 'circle',
      decoration: 'top-bar',
      sidebarSections: ['skills', 'languages', 'testScores', 'certifications', 'memberships'],
    },
  ),

  // ---- Creative ----
  design(
    'creative-wave',
    'Creative Wave',
    'A wave across the top and bold colour',
    'Creative',
    CREATIVE,
    palette('#6c3ce0', 'complement'),
    {
      decoration: 'wave',
      header: 'center',
      heading: 'pill',
      photo: 'circle',
      skills: 'chips',
      fonts: { heading: 'gothic', body: 'inter' },
    },
  ),
  design(
    'designer-portfolio',
    'Designer Portfolio',
    'Bold sidebar for designers',
    'Creative',
    ['creative'],
    palette('#a33a62', 'complement', true),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'caps',
      photo: 'circle',
      skills: 'chips',
      sidebarWidth: 34,
    },
  ),
  design(
    'media-bold',
    'Media Bold',
    'Large name and a colour band',
    'Creative',
    ['creative', 'job-corporate'],
    palette('#c0392b', 'mono'),
    {
      header: 'band',
      heading: 'left-bar',
      photo: 'square',
      sizes: { name: 36 },
      fonts: { heading: 'gothic', body: 'helvetica' },
    },
  ),
  design(
    'artistic-frame',
    'Artistic Frame',
    'A thin frame around the page',
    'Creative',
    ['creative'],
    palette('#4a3b2a', 'complement'),
    {
      decoration: 'frame',
      header: 'center',
      heading: 'dot',
      photo: 'circle',
      fonts: { heading: 'palatino', body: 'georgia' },
    },
  ),
  design(
    'photographer',
    'Photographer',
    'Right sidebar with a large photo',
    'Creative',
    ['creative'],
    palette('#263238', 'mono', true),
    {
      layout: 'sidebar-right',
      contact: 'sidebar',
      heading: 'side-rule',
      photo: 'square',
      sidebarWidth: 36,
    },
  ),
  design(
    'content-writer',
    'Content Writer',
    'Elegant serif for writers and editors',
    'Creative',
    ['creative', 'job-corporate'],
    palette('#7a1f35', 'mono'),
    {
      heading: 'short-bar',
      header: 'left',
      photo: 'none',
      fonts: { heading: 'garamond', body: 'georgia' },
      sizes: { name: 34 },
    },
  ),

  // ---- Executive ----
  design(
    'executive-navy',
    'Executive Navy',
    'Dark header band for senior roles',
    'Executive',
    ['job-corporate'],
    palette('#14243f', 'mono'),
    {
      header: 'band',
      heading: 'underline',
      photo: 'rounded',
      fonts: { heading: 'palatino', body: 'calibri' },
    },
  ),
  design(
    'leadership-gold',
    'Leadership Gold',
    'Gold accent and formal serif',
    'Executive',
    ['job-corporate', 'academic-job'],
    palette('#8a6a12', 'complement'),
    {
      header: 'underline',
      heading: 'caps',
      photo: 'none',
      fonts: { heading: 'garamond', body: 'garamond' },
      decoration: 'bottom-bar',
    },
  ),
  design(
    'manager-sidebar',
    'Manager Sidebar',
    'Dark sidebar with core strengths',
    'Executive',
    ['job-corporate'],
    palette('#1f3a68', 'mono', true),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'underline',
      photo: 'circle',
      sidebarWidth: 30,
    },
  ),
  design(
    'director-minimal',
    'Director Minimal',
    'Quiet luxury: space and fine lines',
    'Executive',
    ['job-corporate'],
    palette('#2b2f36', 'mono'),
    {
      header: 'center',
      heading: 'side-rule',
      photo: 'none',
      fonts: { heading: 'gothic', body: 'helvetica' },
      margin: 56,
    },
  ),
  design(
    'board-classic',
    'Board Classic',
    'Framed page and formal capitals for senior posts',
    'Executive',
    ['job-corporate', 'academic-job'],
    palette('#3b2f2f', 'mono'),
    {
      header: 'boxed',
      heading: 'caps',
      photo: 'none',
      decoration: 'frame',
      fonts: { heading: 'palatino', body: 'georgia' },
    },
  ),
  design(
    'executive-split',
    'Executive Split',
    'Strong header band with two balanced columns',
    'Executive',
    ['job-corporate'],
    palette('#1c3d5a', 'analogous'),
    {
      layout: 'split',
      header: 'band',
      heading: 'underline',
      photo: 'rounded',
      fonts: { heading: 'inter', body: 'calibri' },
    },
  ),

  // ---- Healthcare & teaching ----
  design(
    'healthcare-clean',
    'Healthcare Clean',
    'Calm teal for doctors, nurses and pharmacists',
    'Healthcare & teaching',
    ['job-corporate', 'overseas-job'],
    palette('#0f6b66', 'soft'),
    {
      heading: 'left-bar',
      header: 'split',
      photo: 'rounded',
      decoration: 'top-bar',
    },
  ),
  design(
    'pharmacist',
    'Pharmacist',
    'Sidebar for licences and certifications',
    'Healthcare & teaching',
    ['job-corporate'],
    palette('#2e7d32', 'soft'),
    {
      layout: 'sidebar-right',
      contact: 'sidebar',
      heading: 'short-bar',
      photo: 'circle',
      sidebarSections: ['skills', 'certifications', 'languages', 'memberships'],
    },
  ),
  design(
    'teacher-warm',
    'Teacher Warm',
    'Warm and welcoming for schools',
    'Healthcare & teaching',
    ['academic-job', 'job-corporate'],
    palette('#a4482c', 'analogous'),
    {
      heading: 'pill',
      header: 'left',
      photo: 'circle',
      decoration: 'dots',
      skills: 'chips',
    },
  ),
  design(
    'ngo-development',
    'NGO & Development',
    'Earthy green for development work',
    'Healthcare & teaching',
    ['job-corporate', 'overseas-job'],
    palette('#556b2f', 'analogous'),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'caps',
      photo: 'circle',
    },
  ),
  design(
    'nursing-care',
    'Nursing Care',
    'Soft teal stripe, licences and skills easy to find',
    'Healthcare & teaching',
    ['job-corporate', 'overseas-job', 'first-job'],
    palette('#0f766e', 'soft'),
    {
      header: 'left',
      heading: 'pill',
      photo: 'rounded',
      decoration: 'left-stripe',
      skills: 'chips',
    },
  ),
  design(
    'college-lecturer',
    'Lecturer',
    'Centred and calm for colleges and universities',
    'Healthcare & teaching',
    ['academic-job', 'job-corporate'],
    palette('#4338ca', 'soft'),
    {
      header: 'center',
      heading: 'underline',
      dates: 'below',
      photo: 'none',
      fonts: { heading: 'georgia', body: 'calibri' },
    },
  ),

  // ---- Trade & overseas ----
  design(
    'skilled-trade',
    'Skilled Trade',
    'Large clear headings, practical skills first',
    'Trade & overseas',
    TRADE,
    palette('#e0632f', 'mono'),
    {
      heading: 'band',
      photo: 'rounded',
      skills: 'chips',
      sizes: { heading: 13.5, body: 11 },
      fonts: { heading: 'verdana', body: 'verdana' },
    },
  ),
  design(
    'overseas-worker',
    'Overseas Worker',
    'Photo and passport-style details, easy to read',
    'Trade & overseas',
    TRADE,
    palette('#1d4f91', 'analogous'),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'band',
      photo: 'square',
      dates: 'below',
    },
  ),
  design(
    'driver-technician',
    'Technician',
    'Simple and sturdy for technical jobs',
    'Trade & overseas',
    TRADE,
    palette('#37474f', 'mono'),
    {
      heading: 'left-bar',
      photo: 'square',
      header: 'split',
      fonts: { heading: 'tahoma', body: 'tahoma' },
    },
  ),
  design(
    'hospitality',
    'Hospitality',
    'Friendly colours for hotels and service',
    'Trade & overseas',
    ['trade-job', 'overseas-job', 'first-job'],
    palette('#7a1f35', 'soft'),
    {
      header: 'center',
      heading: 'dot',
      photo: 'circle',
      decoration: 'corner',
      skills: 'chips',
    },
  ),
  design(
    'construction-site',
    'Construction & Site',
    'Dark sidebar with tickets and tools, bold headings',
    'Trade & overseas',
    TRADE,
    palette('#9a3412', 'mono', true),
    {
      layout: 'sidebar-left',
      contact: 'sidebar',
      heading: 'band',
      photo: 'square',
      skills: 'chips',
      fonts: { heading: 'verdana', body: 'verdana' },
    },
  ),
  design(
    'overseas-ready',
    'Overseas Ready',
    'Large clear text, photo and dates under each job',
    'Trade & overseas',
    TRADE,
    palette('#166534', 'analogous'),
    {
      header: 'split',
      heading: 'left-bar',
      photo: 'square',
      dates: 'below',
      decoration: 'bottom-bar',
      sizes: { body: 11 },
    },
  ),
];

export function getDesign(id: string): DesignPreset | undefined {
  return DESIGNS.find((item) => item.id === id);
}

export const DESIGN_CATEGORIES = [...new Set(DESIGNS.map((item) => item.category))];
