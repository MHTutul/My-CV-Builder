import { PURPOSES, SECTION_DEFS, createBlankProfile, createInitialState, makeId } from './data';
import type {
  AppState,
  CVEntry,
  CVSection,
  CvDocument,
  DesignTable,
  Profile,
  PurposeId,
  SectionType,
} from './types';
import type { IParagraphOptions } from 'docx';
import { banglaFontFor, hasBangla } from './fonts';
import { withoutEmptyRows } from './designStyles';
import { bijoyToUnicode, isBijoyFont, looksLikeBijoy, unconvertedNote } from './lib/bijoy';
import { readDocxText } from './lib/docxText';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import { SCHEMA_VERSION } from './state';

export function getActiveDocument(state: AppState): CvDocument {
  return state.documents.find((doc) => doc.id === state.activeDocId) || state.documents[0];
}

export function getPurpose(purposeId: PurposeId) {
  return PURPOSES.find((purpose) => purpose.id === purposeId) || PURPOSES[0];
}

function entryAllowed(entry: CVEntry, purposeId: PurposeId): boolean {
  if (entry.relevance === 'hide') return false;
  if (entry.relevance === 'always') return true;
  if (entry.relevance === 'job')
    return ['job-corporate', 'job-tech', 'trade-job', 'overseas-job', 'first-job', 'creative'].includes(
      purposeId,
    );
  if (entry.relevance === 'scholarship')
    return ['scholarship-masters', 'scholarship-phd', 'admission', 'academic-job'].includes(purposeId);
  if (entry.relevance === 'internship') return ['internship', 'first-job', 'admission'].includes(purposeId);
  return true;
}

/** True when an entry has nothing filled in (for example one just added in the form). */
export function isEmptyEntry(entry: CVEntry): boolean {
  return (
    ![entry.title, entry.org, entry.location, entry.start, entry.end, entry.description].some((value) =>
      value?.trim(),
    ) && !entry.bullets.some((bullet) => bullet.trim())
  );
}

/** True when a section has something to show: entries, a filled-in table or pictures. */
export function sectionHasContent(section: CVSection): boolean {
  return (
    section.entries.length > 0 ||
    Boolean(section.table?.rows.some((row) => row.some((cell) => cell.trim()))) ||
    Boolean(section.pictures?.length)
  );
}

export function getOrderedSections(
  profile: Profile,
  purposeId: PurposeId,
  document?: Pick<CvDocument, 'sectionOrder' | 'entryOrder' | 'entryOverrides'>,
): CVSection[] {
  const purpose = getPurpose(purposeId);
  const priority = purpose.order.filter((type) => type !== ('summary' as SectionType));
  const sections = profile.sections
    .filter((section) => !section.hidden)
    .map((section) => ({
      ...section,
      entries: section.entries
        .filter((entry) => entryAllowed(entry, purposeId))
        .map((entry) => ({ ...entry, ...(document?.entryOverrides?.[entry.id] || {}) }))
        .filter((entry) => !isEmptyEntry(entry)),
    }))
    .filter(sectionHasContent);
  // Items missing from a saved order (added after it was saved) keep their place after the ordered ones.
  const byOrder = (order: string[]) => (a: { id: string }, b: { id: string }) => {
    const ai = order.indexOf(a.id);
    const bi = order.indexOf(b.id);
    if (ai < 0 && bi < 0) return 0;
    if (ai < 0) return 1;
    if (bi < 0) return -1;
    return ai - bi;
  };
  if (purposeId !== 'custom')
    sections.sort((a, b) => {
      const ai = priority.indexOf(a.type);
      const bi = priority.indexOf(b.type);
      if (ai < 0 && bi < 0)
        return (
          profile.sections.findIndex((s) => s.id === a.id) - profile.sections.findIndex((s) => s.id === b.id)
        );
      if (ai < 0) return 1;
      if (bi < 0) return -1;
      return ai - bi;
    });
  if (document?.sectionOrder?.length) sections.sort(byOrder(document.sectionOrder));
  if (document?.entryOrder?.length)
    sections.forEach((section) => section.entries.sort(byOrder(document.entryOrder!)));
  return sections;
}

/**
 * The profile as one CV shows it: hidden sections and entries removed, CV-only rewrites applied,
 * and no photo when this CV turns the photo off. Renderers that read the profile directly
 * (custom designs) use this so they cannot show what the CV hides.
 */
export function resolveProfileForCv(profile: Profile, doc: CvDocument): Profile {
  return {
    ...profile,
    basics: {
      ...profile.basics,
      photoDataUrl: doc.showPhoto === false ? undefined : profile.basics.photoDataUrl,
    },
    sections: getOrderedSections(profile, doc.purposeId, doc),
  };
}

export function getProfileText(
  profile: Profile,
  purposeId?: PurposeId,
  document?: Pick<CvDocument, 'sectionOrder' | 'entryOrder' | 'entryOverrides'>,
): string {
  const sections = purposeId ? getOrderedSections(profile, purposeId, document) : profile.sections;
  const lines = [
    profile.basics.name,
    profile.basics.headline,
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.basics.linkedin,
    profile.basics.website,
    profile.summary,
  ];
  sections.forEach((section) => {
    lines.push(section.title);
    section.table?.rows.forEach((row) => lines.push(row.join(' ')));
    section.pictures?.forEach((picture) => lines.push(picture.caption));
    section.entries.forEach((entry) =>
      lines.push(
        entry.title,
        entry.org,
        entry.location,
        entry.start,
        entry.end,
        entry.description,
        entry.bullets.join(' '),
        entry.tags.join(' '),
      ),
    );
  });
  return lines.filter(Boolean).join(' ');
}

export function estimateCVPages(
  profile: Profile,
  purposeId: PurposeId,
  spacing: CvDocument['theme']['spacing'] = 'normal',
  document?: Pick<CvDocument, 'sectionOrder' | 'entryOrder' | 'entryOverrides'>,
): number {
  const sections = getOrderedSections(profile, purposeId, document);
  const text = [
    profile.basics.name,
    profile.basics.headline,
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.summary,
    ...sections.flatMap((section) => [
      section.title,
      ...(section.table?.rows.flat() ?? []),
      ...section.entries.flatMap((entry) => [
        entry.title,
        entry.org,
        entry.location,
        entry.start,
        entry.end,
        entry.description,
        ...entry.bullets,
      ]),
    ]),
  ]
    .filter(Boolean)
    .join(' ');
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const perPage = spacing === 'compact' ? 520 : spacing === 'airy' ? 300 : 400;
  // Lines taken up regardless of word count: headings, entries, table rows and picture rows.
  const structuralLines = sections.reduce(
    (sum, section) =>
      sum +
      2.5 +
      section.entries.length * 2.2 +
      (section.table ? withoutEmptyRows(section.table).rows.length * 1.3 : 0) +
      Math.ceil((section.pictures?.length ?? 0) / 3) * 6,
    4,
  );
  const structuralPages = Math.ceil(
    structuralLines / (spacing === 'compact' ? 28 : spacing === 'airy' ? 17 : 22),
  );
  return Math.max(1, Math.max(Math.ceil(words / perPage), structuralPages));
}

export function calculateCompleteness(profile: Profile): { score: number; missing: string[] } {
  const checks: [string, boolean][] = [
    ['Full name', Boolean(profile.basics.name.trim())],
    ['Valid email address', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(profile.basics.email.trim())],
    ['Headline', Boolean(profile.basics.headline.trim())],
    ['Professional summary', Boolean(profile.summary.trim())],
    [
      'Education',
      profile.sections.some(
        (s) => s.type === 'education' && s.entries.some((e) => e.title.trim() || e.org.trim()),
      ),
    ],
    [
      'Experience or project',
      profile.sections.some(
        (s) =>
          ['experience', 'projects', 'training', 'volunteer'].includes(s.type) &&
          s.entries.some((e) => e.title.trim() || e.description.trim() || e.bullets.length),
      ),
    ],
    [
      'Skills',
      profile.sections.some(
        (s) => s.type === 'skills' && s.entries.some((e) => e.title.trim() || e.description.trim()),
      ),
    ],
    [
      'Contact or portfolio link',
      Boolean(profile.basics.phone.trim() || profile.basics.linkedin.trim() || profile.basics.website.trim()),
    ],
  ];
  const passed = checks.filter(([, ok]) => ok).length;
  return {
    score: Math.round((passed / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([label]) => label),
  };
}

const STOPWORDS = new Set(
  'about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours ability required requirements skills experience degree bachelor master phd role work team using used include including preferred candidate'.split(
    ' ',
  ),
);
// Common Bangla function words that say nothing about a job's requirements.
'এবং অথবা কিন্তু জন্য সাথে সঙ্গে থেকে একটি একজন করে করতে করা হবে হয় হয়েছে আমি আমার আমরা আপনি আপনার এই সেই যে যা না কোন কোনো প্রতি মধ্যে উপর পর্যন্ত দ্বারা অভিজ্ঞতা দক্ষতা প্রয়োজন'
  .split(' ')
  .forEach((word) => STOPWORDS.add(word));

// Two-letter capitals in a job post are usually acronyms (AI, ML, HR, UI, UX, QA); these are not.
const SHORT_CAPS_STOPWORDS = new Set(
  'am an as at be by do go he if in is me my no of oh ok on or so to up us we'.split(' '),
);

export function extractKeywords(text: string, limit = 24): string[] {
  // Letters and combining marks from any script, so Bangla words (with vowel signs) count too.
  const words: string[] = [...(text.toLowerCase().match(/[\p{L}\p{M}][\p{L}\p{M}\p{N}+#.-]{2,}/gu) || [])];
  // Short skills that the 3-letter minimum above would drop: acronyms written in capitals
  // (AI, ML, HR, UI/UX) and languages such as C# and F#.
  for (const match of text.matchAll(/(?<![\p{L}\p{N}])([A-Z]{2}|[CcFf]#)(?![\p{L}\p{N}#+])/gu)) {
    const word = match[1].toLowerCase();
    if (!SHORT_CAPS_STOPWORDS.has(word)) words.push(word);
  }
  const counts = new Map<string, number>();
  words.forEach((word) => {
    const normalized = word.replace(/^[.-]+|[.-]+$/g, '');
    // Two-character words only come from the acronym list above.
    if (normalized.length < 2 || STOPWORDS.has(normalized) || /^\p{N}+$/u.test(normalized)) return;
    counts.set(normalized, (counts.get(normalized) || 0) + 1);
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

/**
 * True when `text` contains `keyword` as a whole word (any script, case-insensitive).
 * Plain substring search counted "java" as found in "javascript" and "art" in "start",
 * which inflated match scores.
 */
export function containsKeyword(text: string, keyword: string): boolean {
  const term = keyword.trim().toLowerCase();
  if (!term) return false;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escaped}(?![\\p{L}\\p{M}\\p{N}+#])`, 'iu').test(text);
}

/** Matches against what this CV actually shows, including its CV-only rewrites (overrides). */
export function matchJobPost(
  profile: Profile,
  purposeId: PurposeId,
  jobPost: string,
  document?: Pick<CvDocument, 'sectionOrder' | 'entryOrder' | 'entryOverrides'>,
) {
  const keywords = extractKeywords(jobPost, 40);
  const profileText = getProfileText(profile, purposeId, document).toLowerCase();
  const found = keywords.filter((keyword) => containsKeyword(profileText, keyword));
  const missing = keywords.filter((keyword) => !containsKeyword(profileText, keyword));
  return {
    // null: nothing in the text to compare, which must not look like a 0% match.
    score: keywords.length ? Math.round((found.length / keywords.length) * 100) : null,
    found,
    missing,
    keywords,
  };
}

/**
 * Shrinks a photo to fit within maxSize pixels and re-encodes it as JPEG.
 * Phone photos are often several MB; storing them at full size makes every autosave slow
 * and can exceed browser storage quotas.
 */
export async function resizeImageToDataUrl(file: Blob, maxSize = 640, quality = 0.85): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image resizing is not supported in this browser.');
    // JPEG has no transparency; paint white so transparent PNGs do not turn black.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    bitmap.close();
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJSON(value: unknown, filename: string) {
  downloadBlob(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }), filename);
}

/**
 * JSON Resume of a CV. With a purpose it contains what that CV shows (hidden sections and
 * entries left out, CV-only rewrites applied); without one it is the whole master profile.
 */
export function toJSONResume(
  profile: Profile,
  purposeId?: PurposeId,
  document?: Pick<CvDocument, 'sectionOrder' | 'entryOrder' | 'entryOverrides'>,
) {
  const sections = purposeId ? getOrderedSections(profile, purposeId, document) : profile.sections;
  // Every section of the type (a CV can have two skill sections), not only the first.
  const section = (type: string) => sections.filter((s) => s.type === type).flatMap((s) => s.entries);
  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics: {
      name: profile.basics.name,
      label: profile.basics.headline,
      email: profile.basics.email,
      phone: profile.basics.phone,
      location: { address: profile.basics.location },
      url: profile.basics.website,
      profiles: profile.basics.linkedin ? [{ network: 'LinkedIn', url: profile.basics.linkedin }] : [],
      summary: profile.summary,
    },
    work: section('experience').map((e) => ({
      name: e.org,
      position: e.title,
      location: e.location,
      startDate: e.start,
      endDate: e.end,
      summary: e.description,
      highlights: e.bullets,
    })),
    education: section('education').map((e) => ({
      institution: e.org,
      studyType: e.title,
      area: e.description,
      startDate: e.start,
      endDate: e.end,
      location: e.location,
    })),
    projects: section('projects').map((e) => ({
      name: e.title,
      description: e.description,
      highlights: e.bullets,
      url: e.org,
    })),
    skills: section('skills').map((e) => ({
      name: e.title || e.org,
      keywords: (e.description || e.bullets.join(','))
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    })),
    awards: section('awards').map((e) => ({
      title: e.title,
      awarder: e.org,
      date: e.start,
      summary: e.description,
    })),
    certificates: section('certifications').map((e) => ({
      name: e.title,
      issuer: e.org,
      date: e.start,
      url: e.description,
    })),
    languages: section('languages').map((e) => ({ language: e.title, fluency: e.org })),
  };
}

/** Image data and display size (in points, at most maxWidth wide) for a docx ImageRun. */
async function docxImage(dataUrl: string, maxWidth: number) {
  const match = /^data:image\/(png|jpe?g|gif);base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;
  const data = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([data]));
  const scale = Math.min(1, maxWidth / bitmap.width);
  const size = { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) };
  bitmap.close();
  const type = match[1].toLowerCase() === 'png' ? 'png' : match[1].toLowerCase() === 'gif' ? 'gif' : 'jpg';
  return { type, data, transformation: size } as const;
}

export async function exportDocx(
  profile: Profile,
  purposeId: PurposeId,
  pageSize: 'A4' | 'Letter',
  filename: string,
  document?: CvDocument,
) {
  const {
    BorderStyle,
    Document,
    HeadingLevel,
    ImageRun,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import('docx');
  const docxTable = (table: DesignTable) => {
    const line = { style: BorderStyle.SINGLE, size: 4, color: 'C9CFDB' };
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: line,
        bottom: line,
        left: line,
        right: line,
        insideHorizontal: line,
        insideVertical: line,
      },
      rows: table.rows.map(
        (row, rowIndex) =>
          new TableRow({
            tableHeader: table.header !== false && rowIndex === 0,
            children: row.map(
              (cell) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: cell || ' ', bold: table.header !== false && rowIndex === 0 }),
                      ],
                    }),
                  ],
                }),
            ),
          }),
      ),
    });
  };
  const paragraph = (text: string, options: Omit<IParagraphOptions, 'children'> = {}) =>
    new Paragraph({ children: [new TextRun({ text: text || ' ' })], ...options });
  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
  if (profile.basics.name.trim())
    children.push(
      new Paragraph({
        children: [new TextRun({ text: profile.basics.name, bold: true, size: 34, color: '283C70' })],
        spacing: { after: 80 },
      }),
    );
  if (profile.basics.headline)
    children.push(
      new Paragraph({
        children: [new TextRun({ text: profile.basics.headline, color: '68738A', size: 22 })],
        spacing: { after: 100 },
      }),
    );
  const contact = [
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.basics.linkedin,
    profile.basics.website,
  ]
    .filter(Boolean)
    .join(' | ');
  if (contact) children.push(paragraph(contact, { spacing: { after: 180 } }));
  if (profile.summary) {
    children.push(
      new Paragraph({
        text: 'Professional Summary',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 100, after: 60 },
      }),
    );
    children.push(paragraph(profile.summary, { spacing: { after: 120 } }));
  }
  for (const section of getOrderedSections(profile, purposeId, document)) {
    children.push(
      new Paragraph({
        text: section.title,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 160, after: 70 },
      }),
    );
    if (section.table) children.push(docxTable(withoutEmptyRows(section.table)));
    for (const picture of section.pictures ?? []) {
      const image = await docxImage(picture.dataUrl, 180);
      if (image)
        children.push(new Paragraph({ children: [new ImageRun(image)], spacing: { before: 60, after: 20 } }));
      if (picture.caption) children.push(paragraph(picture.caption, { spacing: { after: 80 } }));
    }
    section.entries.forEach((entry) => {
      const heading = [entry.title, entry.org].filter(Boolean).join(' | ');
      if (heading)
        children.push(
          new Paragraph({
            children: [new TextRun({ text: heading, bold: true })],
            spacing: { before: 50, after: 30 },
          }),
        );
      const meta = [entry.location, [entry.start, entry.end].filter(Boolean).join(' - ')]
        .filter(Boolean)
        .join(' | ');
      if (meta)
        children.push(
          new Paragraph({
            children: [new TextRun({ text: meta, italics: true, color: '68738A' })],
            spacing: { after: 30 },
          }),
        );
      if (entry.description) children.push(paragraph(entry.description, { spacing: { after: 30 } }));
      entry.bullets
        .filter(Boolean)
        .forEach((bullet) =>
          children.push(new Paragraph({ text: bullet, bullet: { level: 0 }, spacing: { after: 30 } })),
        );
    });
  }
  const size = pageSize === 'A4' ? { width: 11906, height: 16838 } : { width: 12240, height: 15840 };
  const documentFile = new Document({
    // Bangla is a "complex script" in Word, which uses the cs font for it. Without one set,
    // Word picks its own fallback and Bangla can show as boxes or a poor font.
    styles: {
      default: {
        document: {
          run: { font: { ascii: 'Calibri', hAnsi: 'Calibri', eastAsia: 'Calibri', cs: 'Nirmala UI' } },
        },
      },
    },
    sections: [
      { properties: { page: { size, margin: { top: 720, right: 760, bottom: 720, left: 760 } } }, children },
    ],
  });
  const blob = await Packer.toBlob(documentFile);
  downloadBlob(blob, filename);
}

/** First phone-like number in the text. Year ranges such as "2018 - 2022" are not phone numbers. */
export function findPhoneNumber(text: string): string {
  for (const match of text.matchAll(/\+?\d[\d ()-]{7,}\d/g)) {
    const value = match[0].trim();
    const digits = value.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) continue;
    if (/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}$/.test(value)) continue;
    return value;
  }
  return '';
}

export function parseTextToProfile(text: string): Profile {
  const profile = createBlankProfile();
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (!lines.length) return profile;
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || '';
  const phone = findPhoneNumber(text);
  const sectionAliases: Record<string, SectionType> = {
    experience: 'experience',
    'work experience': 'experience',
    employment: 'experience',
    education: 'education',
    skills: 'skills',
    projects: 'projects',
    research: 'research',
    publications: 'publications',
    certifications: 'certifications',
    awards: 'awards',
    languages: 'languages',
    volunteering: 'volunteer',
    volunteer: 'volunteer',
    training: 'training',
    'leadership and activities': 'leadership',
    'leadership & activities': 'leadership',
    // Common Bangla CV headings
    'শিক্ষাগত যোগ্যতা': 'education',
    শিক্ষা: 'education',
    'কর্ম অভিজ্ঞতা': 'experience',
    'কাজের অভিজ্ঞতা': 'experience',
    'চাকরির অভিজ্ঞতা': 'experience',
    অভিজ্ঞতা: 'experience',
    দক্ষতা: 'skills',
    'কম্পিউটার দক্ষতা': 'skills',
    ভাষা: 'languages',
    'ভাষাগত দক্ষতা': 'languages',
    প্রশিক্ষণ: 'training',
    প্রকল্প: 'projects',
    পুরস্কার: 'awards',
    সনদপত্র: 'certifications',
    সার্টিফিকেট: 'certifications',
    স্বেচ্ছাসেবা: 'volunteer',
    গবেষণা: 'research',
    প্রকাশনা: 'publications',
    রেফারেন্স: 'references',
    তথ্যসূত্র: 'references',
  };
  // Lower-case, NFC and no trailing colon (":" or the Bangla-style "ঃ"), so lines match the keys.
  const headingKey = (line: string) =>
    line
      .normalize('NFC')
      .toLowerCase()
      .replace(/[:ঃ\s]+$/, '');
  const recognized = new Set(Object.keys(sectionAliases).map(headingKey));
  const aliasFor = (line: string) =>
    sectionAliases[Object.keys(sectionAliases).find((key) => headingKey(key) === headingKey(line)) ?? ''];
  const headingLine = lines.findIndex((line) => recognized.has(headingKey(line)));
  profile.basics.name =
    lines.find(
      (line) => !line.includes('@') && !/^\+?\d[\d ()-]{7,}$/.test(line) && !recognized.has(headingKey(line)),
    ) || '';
  profile.basics.email = email;
  profile.basics.phone = phone;
  profile.basics.headline =
    lines.find(
      (line) =>
        line !== profile.basics.name &&
        !line.includes('@') &&
        !/^\+?\d[\d ()-]{7,}$/.test(line) &&
        line.length < 100,
    ) || '';
  const summaryEnd = headingLine >= 0 ? headingLine : Math.min(lines.length, 8);
  profile.summary = lines
    .slice(1, summaryEnd)
    .filter((line) => line !== profile.basics.headline && !line.includes('@') && line !== phone)
    .join(' ');
  const sectionMap = new Map<SectionType, CVSection>();
  profile.sections.forEach((section) => sectionMap.set(section.type, section));
  let activeType: SectionType | null = null;
  lines.forEach((line) => {
    if (recognized.has(headingKey(line))) {
      activeType = aliasFor(line);
      return;
    }
    if (
      !activeType ||
      line === profile.basics.name ||
      line === profile.basics.headline ||
      line.includes('@') ||
      line === phone
    )
      return;
    const section = sectionMap.get(activeType);
    if (!section) return;
    const existing = section.entries[section.entries.length - 1];
    if (line.startsWith('-') || line.startsWith('*') || line.startsWith('\u2022')) {
      if (existing) existing.bullets.push(line.replace(/^[-*\u2022]\s*/, ''));
    } else if (!existing || existing.title || existing.org) {
      section.entries.push({
        id: makeId(),
        title: line.replace(/\s{2,}/g, ' '),
        org: '',
        location: '',
        start: '',
        end: '',
        description: '',
        bullets: [],
        tags: [],
        relevance: 'always',
      });
    } else {
      existing.description = line;
    }
  });
  return profile;
}

type ImportedLayout = { templateId: string; pageSize: 'A4' | 'Letter'; confidence: number };

function parseCSVRows(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === '"' && quoted && source[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = (rows.shift() || []).map((header) => header.trim());
  return rows.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] || ''])),
  );
}

function firstCSVValue(row: Record<string, string>, keys: string[]): string {
  const entries = Object.entries(row);
  for (const key of keys) {
    const found = entries.find(([header]) => header.toLowerCase().trim() === key.toLowerCase());
    if (found?.[1]) return found[1].trim();
  }
  return '';
}

async function parseLinkedInZip(file: File): Promise<Profile> {
  const JSZip = (await import('jszip')).default;
  const archive = await JSZip.loadAsync(await file.arrayBuffer());
  // A LinkedIn export is a few CSV files; refuse archives that would unpack into something huge.
  const entries = Object.values(archive.files);
  const unpacked = entries.reduce(
    (sum, entry) =>
      sum + ((entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0),
    0,
  );
  if (entries.length > LIMITS.zipEntries || unpacked > LIMITS.zipUnpackedBytes)
    throw new Error('This ZIP file is too large to be a LinkedIn export.');
  const findFile = (baseName: string) =>
    Object.keys(archive.files).find(
      (name) => name.split('/').pop()?.toLowerCase() === baseName.toLowerCase(),
    );
  const rows = async (baseName: string) => {
    const path = findFile(baseName);
    return path ? parseCSVRows(await archive.files[path].async('text')) : [];
  };
  const profile = createBlankProfile();
  const [profileRows, positions, education, skills, certifications, projects, languages, honors] =
    await Promise.all([
      rows('Profile.csv'),
      rows('Positions.csv'),
      rows('Education.csv'),
      rows('Skills.csv'),
      rows('Certifications.csv'),
      rows('Projects.csv'),
      rows('Languages.csv'),
      rows('Honors.csv'),
    ]);
  const linkedin = profileRows[0];
  if (linkedin) {
    profile.basics.name = [
      firstCSVValue(linkedin, ['First Name', 'First name']),
      firstCSVValue(linkedin, ['Last Name', 'Last name']),
    ]
      .filter(Boolean)
      .join(' ');
    profile.basics.headline = firstCSVValue(linkedin, ['Headline']);
    profile.basics.email = firstCSVValue(linkedin, ['Email Address', 'Email']);
    profile.basics.location = firstCSVValue(linkedin, ['Geo Location', 'Location']);
    profile.basics.linkedin = firstCSVValue(linkedin, ['URL', 'Profile URL']);
    profile.summary = firstCSVValue(linkedin, ['Summary']);
  }
  const fill = (type: SectionType, entries: CVEntry[]) => {
    const section = profile.sections.find((item) => item.type === type);
    if (section) section.entries = entries;
  };
  fill(
    'experience',
    positions.map((row) => ({
      id: makeId(),
      title: firstCSVValue(row, ['Title', 'Position']),
      org: firstCSVValue(row, ['Company Name', 'Company']),
      location: firstCSVValue(row, ['Location']),
      start: firstCSVValue(row, ['Started On', 'Start Date']),
      end: firstCSVValue(row, ['Finished On', 'End Date']),
      description: firstCSVValue(row, ['Description']),
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  fill(
    'education',
    education.map((row) => ({
      id: makeId(),
      title: [
        firstCSVValue(row, ['Degree Name', 'Degree']),
        firstCSVValue(row, ['Field Of Study', 'Field of study']),
      ]
        .filter(Boolean)
        .join(' — '),
      org: firstCSVValue(row, ['School Name', 'Institution']),
      location: firstCSVValue(row, ['Location']),
      start: firstCSVValue(row, ['Start Date', 'Started On']),
      end: firstCSVValue(row, ['End Date', 'Finished On']),
      description: [firstCSVValue(row, ['Notes']), firstCSVValue(row, ['Activities'])]
        .filter(Boolean)
        .join('\n'),
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  fill(
    'skills',
    skills.map((row) => ({
      id: makeId(),
      title: firstCSVValue(row, ['Name', 'Skill']),
      org: '',
      location: '',
      start: '',
      end: '',
      description: '',
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  fill(
    'certifications',
    certifications.map((row) => ({
      id: makeId(),
      title: firstCSVValue(row, ['Name', 'Certificate Name']),
      org: firstCSVValue(row, ['Authority', 'Issuing Organization']),
      location: '',
      start: firstCSVValue(row, ['Started On', 'Issue Date']),
      end: firstCSVValue(row, ['Finished On', 'Expiration Date']),
      description: firstCSVValue(row, ['Url', 'URL']),
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  fill(
    'projects',
    projects.map((row) => ({
      id: makeId(),
      title: firstCSVValue(row, ['Title', 'Name']),
      org: firstCSVValue(row, ['Url', 'URL']),
      location: '',
      start: firstCSVValue(row, ['Started On', 'Start Date']),
      end: firstCSVValue(row, ['Finished On', 'End Date']),
      description: firstCSVValue(row, ['Description']),
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  fill(
    'languages',
    languages.map((row) => ({
      id: makeId(),
      title: firstCSVValue(row, ['Name', 'Language']),
      org: firstCSVValue(row, ['Proficiency']),
      location: '',
      start: '',
      end: '',
      description: '',
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  fill(
    'awards',
    honors.map((row) => ({
      id: makeId(),
      title: firstCSVValue(row, ['Title', 'Name']),
      org: firstCSVValue(row, ['Issuer', 'Associated With']),
      location: '',
      start: firstCSVValue(row, ['Issued On', 'Date']),
      end: '',
      description: firstCSVValue(row, ['Description']),
      bullets: [],
      tags: [],
      relevance: 'always',
    })),
  );
  if (!profile.basics.name && !profile.basics.email && !positions.length && !education.length)
    throw new Error('This ZIP did not contain recognised LinkedIn profile CSV files.');
  return profile;
}

function parseEuropassXml(text: string): Profile {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('The XML file could not be parsed.');
  const local = (element: Element) =>
    (element.localName || element.tagName.split(':').pop() || '').toLowerCase();
  const textOf = (element: Element | null | undefined) =>
    element?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const first = (root: Element | Document, names: string[]) =>
    Array.from(root.getElementsByTagName('*')).find((element) => names.includes(local(element)));
  const values = (root: Element | Document, names: string[]) =>
    Array.from(root.getElementsByTagName('*')).filter((element) => names.includes(local(element)));
  const profile = createBlankProfile();
  const given = textOf(first(xml, ['givenname', 'firstname', 'firstnames']));
  const family = textOf(first(xml, ['surname', 'familyname', 'lastname']));
  profile.basics.name =
    [given, family].filter(Boolean).join(' ') || textOf(first(xml, ['personname', 'fullName'.toLowerCase()]));
  profile.basics.email = textOf(first(xml, ['email', 'emailaddress']));
  profile.basics.phone = textOf(first(xml, ['telephone', 'mobile', 'phone']));
  profile.basics.location = [textOf(first(xml, ['municipality', 'city'])), textOf(first(xml, ['country']))]
    .filter(Boolean)
    .join(', ');
  profile.basics.website = textOf(first(xml, ['personalwebsite', 'website', 'url']));
  profile.summary = textOf(first(xml, ['personalprofile', 'profile', 'summary', 'personalstatement']));
  const section = (type: SectionType) => profile.sections.find((item) => item.type === type);
  const workNodes = values(xml, ['workexperience', 'workexperienceitem', 'workexperienceinfo']).filter(
    (node) => values(node, ['employer', 'position', 'jobtitle']).length > 0,
  );
  const workSection = section('experience');
  if (workSection && workNodes.length)
    workSection.entries = workNodes.map((node) => ({
      id: makeId(),
      title: textOf(first(node, ['position', 'jobtitle', 'occupation'])),
      org: textOf(first(node, ['employer', 'employername', 'organisation', 'organization'])),
      location: textOf(first(node, ['city', 'location'])),
      start: textOf(first(node, ['from', 'startdate', 'start'])),
      end: textOf(first(node, ['to', 'enddate', 'end'])),
      description: textOf(first(node, ['description', 'activities', 'mainactivities'])),
      bullets: [],
      tags: [],
      relevance: 'always',
    }));
  const educationNodes = values(xml, [
    'education',
    'educationexperience',
    'educationalexperience',
    'educationandtraining',
  ]).filter(
    (node) =>
      values(node, ['organisation', 'organization', 'educationalinstitution', 'qualification', 'title'])
        .length > 0,
  );
  const educationSection = section('education');
  if (educationSection && educationNodes.length)
    educationSection.entries = educationNodes.map((node) => ({
      id: makeId(),
      title: textOf(first(node, ['qualification', 'title', 'studyfield', 'degree'])),
      org: textOf(first(node, ['organisation', 'organization', 'educationalinstitution', 'school'])),
      location: textOf(first(node, ['city', 'location'])),
      start: textOf(first(node, ['from', 'startdate', 'start'])),
      end: textOf(first(node, ['to', 'enddate', 'end'])),
      description: textOf(first(node, ['description', 'mainactivities'])),
      bullets: [],
      tags: [],
      relevance: 'always',
    }));
  const languageNodes = values(xml, ['foreignlanguage', 'language']).filter((node) => textOf(node));
  const languageSection = section('languages');
  if (languageSection && languageNodes.length)
    languageSection.entries = languageNodes.map((node) => ({
      id: makeId(),
      title: textOf(first(node, ['name', 'languagename'])) || textOf(node),
      org: textOf(first(node, ['level', 'proficiency', 'listening'])),
      location: '',
      start: '',
      end: '',
      description: '',
      bullets: [],
      tags: [],
      relevance: 'always',
    }));
  if (
    !profile.basics.name &&
    !profile.basics.email &&
    !workSection?.entries.length &&
    !educationSection?.entries.length
  )
    throw new Error(
      'No familiar Europass profile fields were found. The XML schema may use a different version.',
    );
  return profile;
}

export async function detectImageStyle(
  file: File,
): Promise<{ templateId: string; primary: string; accent: string; pageSize: 'A4' | 'Letter' }> {
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = source;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Could not open the reference image.'));
  });
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Image analysis is not supported by this browser.');
  context.drawImage(image, 0, 0, 40, 40);
  const pixels = context.getImageData(0, 0, 40, 40).data;
  const counts = new Map<string, number>();
  for (let index = 0; index < pixels.length; index += 12) {
    const r = Math.round(pixels[index] / 32) * 32;
    const g = Math.round(pixels[index + 1] / 32) * 32;
    const b = Math.round(pixels[index + 2] / 32) * 32;
    if (r > 224 && g > 224 && b > 224) continue;
    if (r < 24 && g < 24 && b < 24) continue;
    const color = `#${[r, g, b].map((value) => Math.max(0, Math.min(255, value)).toString(16).padStart(2, '0')).join('')}`;
    counts.set(color, (counts.get(color) || 0) + 1);
  }
  const colors = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([color]) => color);
  return {
    templateId: image.width < image.height * 0.8 ? 'sidebar-dark' : 'header-band',
    primary: colors[0] || '#283c70',
    accent: colors.find((color) => color !== colors[0]) || '#4f78e8',
    pageSize: Math.abs(image.width / image.height - 8.5 / 11) < 0.03 ? 'Letter' : 'A4',
  };
}

/** Import limits: generous for real CVs, but stop files that would freeze the browser. */
export const LIMITS = {
  jsonBytes: 20 * 1024 * 1024,
  imageBytes: 10 * 1024 * 1024,
  pdfPages: 100,
  zipEntries: 1000,
  zipUnpackedBytes: 50 * 1024 * 1024,
};

export async function readCVFile(
  file: File,
): Promise<{ profile?: Profile; state?: AppState; text?: string; note?: string; layout?: ImportedLayout }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.zip')) {
    const profile = await parseLinkedInZip(file);
    return {
      profile,
      note: 'LinkedIn export imported from CSV files. Review dates, fields and missing sections.',
    };
  }
  if (lower.endsWith('.xml')) {
    const profile = parseEuropassXml(await file.text());
    return {
      profile,
      note: 'Europass XML imported using best-effort field mapping. Review all parsed fields.',
    };
  }
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|tiff?)$/i.test(lower)) {
    if (file.size > LIMITS.imageBytes)
      throw new Error('This image is larger than 10 MB. Please use a smaller photo or scan.');
    const text = await recognizeImageText(file, 'eng+ben');
    if (!text)
      return { text: '', note: 'OCR could not read text from this image. Try a clearer, well-lit image.' };
    return {
      profile: parseTextToProfile(text),
      text,
      note: 'Image text extracted with browser OCR. This is approximate; review every field before saving.',
    };
  }
  if (lower.endsWith('.cvstudio.json') || lower.endsWith('.json')) {
    if (file.size > LIMITS.jsonBytes)
      throw new Error('This file is larger than 20 MB, too large for a CV or project file.');
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(await file.text()) as Record<string, unknown>;
    } catch {
      throw new Error('This file is not valid JSON. It may be damaged or not a CV Studio file.');
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      throw new Error('This is not a CV or CV Studio project file.');
    if ((raw.profile || raw.people) && raw.documents)
      return { state: raw as unknown as AppState, note: 'Project opened.' };
    if (raw.basics && typeof raw.basics === 'object') {
      const basics = raw.basics as Record<string, unknown>;
      const profile = createBlankProfile();
      profile.basics.name = String(basics.name || '');
      profile.basics.headline = String(basics.label || basics.headline || '');
      profile.basics.email = String(basics.email || '');
      profile.basics.phone = String(basics.phone || '');
      profile.basics.location =
        typeof basics.location === 'string'
          ? basics.location
          : String((basics.location as Record<string, unknown> | undefined)?.address || '');
      profile.basics.website = String(basics.url || '');
      const profiles = Array.isArray(basics.profiles) ? (basics.profiles as Record<string, unknown>[]) : [];
      profile.basics.linkedin = String(
        profiles.find((item) => String(item?.network || '').toLowerCase() === 'linkedin')?.url || '',
      );
      profile.summary = String(basics.summary || '');
      const addEntries = (
        key: string,
        type: SectionType,
        mapper: (item: Record<string, unknown>) => Partial<CVEntry>,
      ) => {
        const values = Array.isArray(raw[key]) ? (raw[key] as Record<string, unknown>[]) : [];
        const section = profile.sections.find((s) => s.type === type);
        if (section)
          section.entries = values.map((item) => ({
            id: makeId(),
            title: '',
            org: '',
            location: '',
            start: '',
            end: '',
            description: '',
            bullets: [],
            tags: [],
            relevance: 'always' as const,
            ...mapper(item),
          }));
      };
      addEntries('work', 'experience', (item) => ({
        title: String(item.position || ''),
        org: String(item.name || ''),
        location: String(item.location || ''),
        start: String(item.startDate || ''),
        end: String(item.endDate || ''),
        description: String(item.summary || ''),
        bullets: Array.isArray(item.highlights) ? item.highlights.map(String) : [],
      }));
      addEntries('education', 'education', (item) => ({
        title: String(item.studyType || item.area || ''),
        org: String(item.institution || ''),
        location: String(item.location || ''),
        start: String(item.startDate || ''),
        end: String(item.endDate || ''),
        description: String(item.area || ''),
      }));
      addEntries('projects', 'projects', (item) => ({
        title: String(item.name || ''),
        org: String(item.url || ''),
        description: String(item.description || ''),
        bullets: Array.isArray(item.highlights) ? item.highlights.map(String) : [],
      }));
      addEntries('skills', 'skills', (item) => ({
        title: String(item.name || ''),
        description: Array.isArray(item.keywords) ? item.keywords.map(String).join(', ') : '',
      }));
      addEntries('awards', 'awards', (item) => ({
        title: String(item.title || ''),
        org: String(item.awarder || ''),
        start: String(item.date || ''),
        description: String(item.summary || ''),
      }));
      addEntries('certificates', 'certifications', (item) => ({
        title: String(item.name || ''),
        org: String(item.issuer || ''),
        start: String(item.date || ''),
        description: String(item.url || ''),
      }));
      addEntries('languages', 'languages', (item) => ({
        title: String(item.language || ''),
        org: String(item.fluency || ''),
      }));
      return { profile, note: 'JSON Resume imported. Review the fields before using it.' };
    }
    return {
      text: await file.text(),
      note: 'JSON file was read as text; it was not recognised as a CV project.',
    };
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const { text, converted } = convertBijoyLines(await file.text(), 0);
    return {
      profile: parseTextToProfile(text),
      text,
      note: `Text imported. Parsing is a best-effort starting point; review each field.${bijoyNote(converted, text)}`,
    };
  }
  if (lower.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const pdf = await loadingTask.promise;
    const pages: string[] = [];
    let layout: ImportedLayout = { templateId: 'ats-classic', pageSize: 'A4', confidence: 0.25 };
    let bijoyPieces = 0;
    try {
      if (pdf.numPages > LIMITS.pdfPages)
        throw new Error(
          `This PDF has ${pdf.numPages} pages. CVs up to ${LIMITS.pdfPages} pages can be imported.`,
        );
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        // Loading the operator list resolves the page's fonts, so their real names
        // (for example "SutonnyMJ") are known and Bijoy text can be converted precisely.
        await page.getOperatorList();
        const fontName = (id: string) => {
          try {
            return (page.commonObjs.get(id) as { name?: string } | undefined)?.name;
          } catch {
            return undefined;
          }
        };
        pages.push(
          content.items
            .map((item) => {
              if (!('str' in item)) return '';
              let text = item.str;
              if (text.trim() && isBijoyFont(fontName(item.fontName))) {
                text = bijoyToUnicode(text);
                bijoyPieces += 1;
              }
              return text + (item.hasEOL ? '\n' : ' ');
            })
            .join(''),
        );
        if (pageNumber === 1) {
          const viewport = page.getViewport({ scale: 1 });
          const positioned = content.items
            .filter((item): item is TextItem => 'str' in item && item.str.trim() !== '')
            .map((item) => ({
              text: item.str,
              x: Array.isArray(item.transform) ? item.transform[4] : 0,
              size: Array.isArray(item.transform) ? Math.abs(item.transform[0]) : 0,
            }));
          const xs = positioned.map((item) => item.x).sort((a, b) => a - b);
          const hasColumnGap = xs.some((x, index) => index > 0 && x - xs[index - 1] > viewport.width * 0.16);
          const letterRatio = 8.5 / 11;
          layout = {
            templateId:
              hasColumnGap && positioned.length > 12
                ? 'sidebar-dark'
                : positioned.some((item) => item.size > 20)
                  ? 'header-band'
                  : 'ats-classic',
            pageSize: Math.abs(viewport.width / viewport.height - letterRatio) < 0.035 ? 'Letter' : 'A4',
            confidence: positioned.length > 20 ? 0.58 : 0.35,
          };
        }
      }
    } finally {
      // Frees the worker's memory; large PDFs otherwise stay loaded for the rest of the visit.
      void loadingTask.destroy();
    }
    const { text, converted } = convertBijoyLines(pages.join('\n'), bijoyPieces);
    return {
      profile: parseTextToProfile(text),
      text,
      layout,
      note: `PDF text imported. Page size and column layout are approximate; colours, fonts and shapes may need manual adjustment.${bijoyNote(converted, text)}`,
    };
  }
  if (lower.endsWith('.docx')) {
    const data = await file.arrayBuffer();
    // The font-aware reader converts Bijoy-font runs precisely; mammoth is the fallback.
    const fontAware = await readDocxText(data).catch(() => null);
    let text: string;
    let converted: number;
    if (fontAware?.text) ({ text, converted } = convertBijoyLines(fontAware.text, fontAware.bijoyRuns));
    else {
      const mammoth = await import('mammoth');
      ({ text, converted } = convertBijoyLines(
        (await mammoth.extractRawText({ arrayBuffer: data })).value,
        0,
      ));
    }
    return {
      profile: parseTextToProfile(text),
      text,
      layout: { templateId: 'ats-classic', pageSize: 'A4', confidence: 0.2 },
      note: `Word text imported. This browser parser does not reconstruct exact Word styling; the layout is a basic fallback.${bijoyNote(converted, text)}`,
    };
  }
  return {
    note: 'That file type is not supported yet. Try PDF, DOCX, TXT, JSON Resume or a CV Studio project.',
  };
}

/**
 * When a file did not say which text used a Bijoy font, converts whole lines that look like
 * Bijoy-encoded Bangla. `alreadyConverted` counts pieces converted using font information.
 */
function convertBijoyLines(text: string, alreadyConverted: number): { text: string; converted: number } {
  let converted = alreadyConverted;
  if (alreadyConverted) return { text, converted };
  const lines = text.split('\n').map((line) => {
    if (!looksLikeBijoy(line)) return line;
    converted += 1;
    return bijoyToUnicode(line);
  });
  return { text: lines.join('\n'), converted };
}

function bijoyNote(converted: number, text: string): string {
  return bijoyMessage(converted) + (converted ? unconvertedNote(text) : '');
}

function bijoyMessage(converted: number): string {
  return converted
    ? ` Bangla typed with a Bijoy font (such as SutonnyMJ) was converted to standard Unicode Bangla in ${converted} place${converted === 1 ? '' : 's'}; please check the spelling.`
    : '';
}

export function createProjectSnapshot(state: AppState) {
  return { ...state, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString() };
}

export function slugify(value: string) {
  return (
    value
      .toLowerCase()
      // Keep letters from any script so a Bangla name still gives a meaningful file name.
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_')
      .replace(/^_+|_+$/g, '') || 'my_cv'
  );
}

export function emptyStateFromCurrent() {
  return createInitialState();
}

export function sectionTitleFor(type: SectionType) {
  return SECTION_DEFS.find((section) => section.type === type)?.title || 'Custom section';
}

export async function decryptShareData(envelopeText: string, passphrase: string): Promise<unknown> {
  if (!globalThis.crypto?.subtle)
    throw new Error('Password-protected share links require HTTPS or localhost.');
  const envelope = JSON.parse(envelopeText) as {
    version: number;
    salt: string;
    iv: string;
    ciphertext: string;
    iterations?: number;
  };
  if (envelope.version !== 1 || !envelope.salt || !envelope.iv || !envelope.ciphertext)
    throw new Error('This protected share link is not supported.');
  const fromBase64 = (value: string) => {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  };
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: fromBase64(envelope.salt),
      iterations: envelope.iterations || 250000,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const clear = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(envelope.iv) },
    key,
    fromBase64(envelope.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(clear)) as unknown;
}

export async function recognizeImageText(file: File, language = 'eng+ben'): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  // The engine and language data ship with the app (see vite.config.ts), so OCR works offline
  // and never contacts a third-party CDN.
  const base = new URL('./ocr/', document.baseURI).href;
  const worker = await createWorker(language, 1, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: `${base}lang`,
    gzip: true,
    // A worker from a normal URL (not a blob) is served by the offline cache.
    workerBlobURL: false,
    logger: () => undefined,
  });
  try {
    const result = await worker.recognize(file);
    return result.data.text.trim();
  } finally {
    await worker.terminate();
  }
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function toMarkdownCV(profile: Profile, purposeId: PurposeId, document?: CvDocument): string {
  const lines = profile.basics.name.trim() ? [`# ${profile.basics.name}`] : [];
  if (profile.basics.headline) lines.push(`**${profile.basics.headline}**`);
  const contact = [
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.basics.linkedin,
    profile.basics.website,
  ].filter(Boolean);
  if (contact.length) lines.push('', contact.join(' · '));
  if (profile.summary.trim()) lines.push('', '## Profile', '', profile.summary.trim());
  getOrderedSections(profile, purposeId, document).forEach((section) => {
    lines.push('', `## ${section.title}`);
    const markdownTable = section.table && withoutEmptyRows(section.table);
    if (markdownTable?.rows.length) {
      const cell = (value: string) => value.replace(/\|/g, '\\|').replace(/\n/g, ' ');
      const [head, ...body] = markdownTable.rows;
      lines.push('', `| ${head.map(cell).join(' | ')} |`, `|${head.map(() => ' --- ').join('|')}|`);
      body.forEach((row) => lines.push(`| ${row.map(cell).join(' | ')} |`));
    }
    section.pictures?.forEach((picture) =>
      lines.push('', `*Picture${picture.caption ? `: ${picture.caption}` : ''}*`),
    );
    section.entries.forEach((entry) => {
      const heading = [entry.title, entry.org].filter(Boolean).join(' — ');
      if (heading) lines.push('', `**${heading}**`);
      const meta = [entry.location, [entry.start, entry.end].filter(Boolean).join(' – ')]
        .filter(Boolean)
        .join(' · ');
      if (meta) lines.push(meta);
      if (entry.description) lines.push('', entry.description);
      entry.bullets.filter(Boolean).forEach((bullet) => lines.push(`- ${bullet}`));
    });
  });
  return lines.join('\n').trim() + '\n';
}

export function exportMarkdownCV(
  profile: Profile,
  purposeId: PurposeId,
  filename: string,
  document?: CvDocument,
): void {
  downloadBlob(
    new Blob([toMarkdownCV(profile, purposeId, document)], { type: 'text/markdown;charset=utf-8' }),
    filename,
  );
}

export function exportStandalonePortfolio(
  profile: Profile,
  purposeId: PurposeId,
  filename: string,
  document?: CvDocument,
): void {
  const contact = [
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.basics.linkedin,
    profile.basics.website,
  ].filter(Boolean);
  const sections = getOrderedSections(profile, purposeId, document)
    .map(
      (section) =>
        `<section><h2>${xmlEscape(section.title)}</h2>${section.entries
          .map(
            (entry) =>
              `<article><div class="entry-head"><strong>${xmlEscape(entry.title || '')}</strong><span>${xmlEscape([entry.start, entry.end].filter(Boolean).join(' – '))}</span></div><div class="meta">${xmlEscape([entry.org, entry.location].filter(Boolean).join(' · '))}</div>${entry.description ? `<p>${xmlEscape(entry.description)}</p>` : ''}${
                entry.bullets.filter(Boolean).length
                  ? `<ul>${entry.bullets
                      .filter(Boolean)
                      .map((bullet) => `<li>${xmlEscape(bullet)}</li>`)
                      .join('')}</ul>`
                  : ''
              }</article>`,
          )
          .join('')}</section>`,
    )
    .join('');
  const photo =
    profile.basics.photoDataUrl && document?.showPhoto !== false
      ? `<img class="avatar" src="${xmlEscape(profile.basics.photoDataUrl)}" alt="Portrait">`
      : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${xmlEscape(profile.basics.name || 'Portfolio')}</title><meta name="description" content="${xmlEscape(profile.basics.headline || 'Personal portfolio')}"><style>*{box-sizing:border-box}body{margin:0;background:#f3f5fa;color:#20283b;font:16px/1.65 system-ui,-apple-system,Segoe UI,'Noto Sans Bengali','Nirmala UI',Vrinda,sans-serif}.wrap{max-width:920px;margin:32px auto;padding:32px;background:#fff;border-radius:18px;box-shadow:0 12px 45px #18203a12}.hero{display:flex;gap:24px;align-items:center;border-bottom:2px solid #4f78e8;padding-bottom:24px}.avatar{width:112px;height:112px;object-fit:cover;border-radius:18px}.name{font-size:clamp(2rem,5vw,3.2rem);line-height:1.1;margin:0;color:#283c70}.headline{color:#68738a;font-size:1.1rem;margin:8px 0}.contact{display:flex;flex-wrap:wrap;gap:6px 14px;color:#68738a;font-size:.9rem;overflow-wrap:anywhere}section{margin-top:28px}h2{font-size:1rem;letter-spacing:.08em;text-transform:uppercase;color:#283c70;border-bottom:1px solid #dce2ee;padding-bottom:7px}article{margin:16px 0}.entry-head{display:flex;justify-content:space-between;gap:14px}.entry-head span,.meta{color:#68738a;font-size:.9rem}.meta:empty{display:none}p{white-space:pre-wrap}a{color:#315dd8}@media(max-width:600px){.wrap{margin:0;padding:22px;border-radius:0}.hero{align-items:flex-start;flex-direction:column}.entry-head{flex-direction:column;gap:0}}@media print{body{background:#fff}.wrap{margin:0;max-width:none;box-shadow:none;border-radius:0;padding:0}}</style></head><body><main class="wrap"><header class="hero">${photo}<div><h1 class="name">${xmlEscape(profile.basics.name)}</h1><p class="headline">${xmlEscape(profile.basics.headline)}</p><div class="contact">${contact.map((value) => `<span>${xmlEscape(value)}</span>`).join('')}</div></div></header>${profile.summary.trim() ? `<section><h2>Profile</h2><p>${xmlEscape(profile.summary)}</p></section>` : ''}${sections}</main></body></html>`;
  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), filename);
}

export function exportApplicationsCalendar(
  applications: AppState['applications'],
  filename = 'cv-studio-deadlines.ics',
): void {
  const escapeIcs = (value: string) =>
    value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const events = applications
    .filter((application) => application.deadline)
    .map((application) => {
      const date = application.deadline.replace(/-/g, '');
      const nextDate = new Date(`${application.deadline}T00:00:00`);
      nextDate.setDate(nextDate.getDate() + 1);
      const endDate = `${nextDate.getFullYear()}${String(nextDate.getMonth() + 1).padStart(2, '0')}${String(nextDate.getDate()).padStart(2, '0')}`;
      return [
        'BEGIN:VEVENT',
        `UID:${application.id}@cv-studio.local`,
        `DTSTAMP:${new Date()
          .toISOString()
          .replace(/[-:]/g, '')
          .replace(/\.\d{3}/, '')}`,
        `DTSTART;VALUE=DATE:${date}`,
        `DTEND;VALUE=DATE:${endDate}`,
        `SUMMARY:${escapeIcs(`${application.organization} — ${application.role} deadline`)}`,
        `DESCRIPTION:${escapeIcs(`Status: ${application.status}. ${application.notes || ''}`)}`,
        'END:VEVENT',
      ].join('\r\n');
    });
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CV Studio//Deadline Calendar//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
  downloadBlob(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), filename);
}

async function fileToBase64(url: string): Promise<string> {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}

/** @font-face rules with the bundled Bangla font inlined, for SVGs rendered to images. */
async function banglaFontFaceCss(font: CvDocument['theme']['font']): Promise<string> {
  const serif = font === 'Georgia';
  const urls = serif
    ? await Promise.all([
        import('@fontsource/noto-serif-bengali/files/noto-serif-bengali-bengali-400-normal.woff2?url'),
        import('@fontsource/noto-serif-bengali/files/noto-serif-bengali-bengali-700-normal.woff2?url'),
      ])
    : await Promise.all([
        import('@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff2?url'),
        import('@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-700-normal.woff2?url'),
      ]);
  const [regular, bold] = await Promise.all(urls.map((module) => fileToBase64(module.default)));
  const family = banglaFontFor(font);
  return `<style>@font-face{font-family:${family};font-weight:400;src:url(data:font/woff2;base64,${regular}) format('woff2')}@font-face{font-family:${family};font-weight:700;src:url(data:font/woff2;base64,${bold}) format('woff2')}</style>`;
}

export async function exportCVPng(
  profile: Profile,
  purposeId: PurposeId,
  theme: CvDocument['theme'],
  filename: string,
  cvDocument?: CvDocument,
): Promise<void> {
  const width = 794;
  const margin = 56;
  const lines: { text: string; size: number; weight?: number; color?: string; gapBefore?: number }[] = [];
  const wrap = (value: string, maxChars: number) => {
    const words = value.split(/\s+/).filter(Boolean);
    const result: string[] = [];
    let current = '';
    words.forEach((word) => {
      if ((current + ' ' + word).trim().length > maxChars && current) {
        result.push(current);
        current = word;
      } else current = (current ? `${current} ` : '') + word;
    });
    if (current) result.push(current);
    return result;
  };
  const add = (
    value: string,
    size: number,
    options: { weight?: number; color?: string; gapBefore?: number; maxChars?: number } = {},
  ) => {
    wrap(value, options.maxChars || Math.max(28, Math.floor((width - margin * 2) / (size * 0.56)))).forEach(
      (text, index) =>
        lines.push({
          text,
          size,
          weight: options.weight,
          color: options.color,
          gapBefore: index === 0 ? options.gapBefore : 0,
        }),
    );
  };
  if (profile.basics.name.trim())
    add(profile.basics.name, 29, { weight: 700, color: theme.primary, maxChars: 35 });
  if (profile.basics.headline) add(profile.basics.headline, 13, { color: theme.muted, maxChars: 75 });
  const contact = [
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.basics.linkedin,
    profile.basics.website,
  ]
    .filter(Boolean)
    .join(' · ');
  if (contact) add(contact, 9, { color: theme.muted, gapBefore: 6, maxChars: 100 });
  if (profile.summary.trim()) {
    add('PROFILE', 12, { weight: 700, color: theme.primary, gapBefore: 24 });
    add(profile.summary, 10, { color: theme.text, gapBefore: 5, maxChars: 112 });
  }
  getOrderedSections(profile, purposeId, cvDocument).forEach((section) => {
    add(section.title.toUpperCase(), 12, { weight: 700, color: theme.primary, gapBefore: 22, maxChars: 70 });
    (section.table ? withoutEmptyRows(section.table).rows : []).forEach((row, index) =>
      add(row.join('  |  '), 9, {
        weight: index === 0 && section.table?.header !== false ? 700 : 400,
        color: theme.text,
        gapBefore: 3,
        maxChars: 110,
      }),
    );
    section.pictures?.forEach((picture) =>
      add(`[Picture${picture.caption ? `: ${picture.caption}` : ''}]`, 9, {
        color: theme.muted,
        gapBefore: 3,
      }),
    );
    section.entries.forEach((entry) => {
      add([entry.title, entry.org].filter(Boolean).join(' — '), 10, {
        weight: 700,
        color: theme.text,
        gapBefore: 7,
        maxChars: 105,
      });
      const meta = [entry.location, [entry.start, entry.end].filter(Boolean).join(' – ')]
        .filter(Boolean)
        .join(' · ');
      if (meta) add(meta, 8, { color: theme.muted, gapBefore: 2, maxChars: 110 });
      if (entry.description) add(entry.description, 9, { color: theme.text, gapBefore: 3, maxChars: 115 });
      entry.bullets
        .filter(Boolean)
        .forEach((bullet) => add(`• ${bullet}`, 9, { color: theme.text, gapBefore: 2, maxChars: 112 }));
    });
  });
  const height = Math.max(
    1123,
    70 + lines.reduce((total, line) => total + line.size * 1.45 + (line.gapBefore || 0), 0) + 40,
  );
  // An SVG drawn as an image cannot use the page's web fonts, so Bangla needs its font embedded.
  const needsBangla = lines.some((line) => hasBangla(line.text));
  const fontStyle = needsBangla ? await banglaFontFaceCss(theme.font) : '';
  const fontFamily = `${theme.font}, ${needsBangla ? `${banglaFontFor(theme.font)}, ` : ''}Arial, sans-serif`;
  let y = 54;
  const textNodes = lines
    .map((line) => {
      y += line.gapBefore || 0;
      y += line.size * 1.25;
      const node = `<text x="${margin}" y="${y}" font-family="${xmlEscape(fontFamily)}" font-size="${line.size}" font-weight="${line.weight || 400}" fill="${line.color || theme.text}">${xmlEscape(line.text)}</text>`;
      y += line.size * 0.2;
      return node;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${fontStyle}<rect width="100%" height="100%" fill="${theme.background}"/><rect width="${width}" height="10" fill="${theme.primary}"/><rect x="${margin}" y="36" width="80" height="3" rx="1.5" fill="${theme.accent}"/>${textNodes}</svg>`;
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not render the CV image.'));
      image.src = objectUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('PNG rendering is not supported in this browser.');
    context.scale(2, 2);
    context.drawImage(image, 0, 0, width, height);
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed.'))), 'image/png'),
    );
    downloadBlob(png, filename);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
