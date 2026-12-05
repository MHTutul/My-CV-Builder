import { createBlankProfile, createSection, makeId } from '../data';
import type { CVEntry, CVSection, Profile, SectionType } from '../types';

/**
 * Turns the plain text of a CV (from a PDF, a Word file, a photo or pasted text) into a profile.
 *
 * Real CVs are written in many styles, so this works in steps that each tolerate variation:
 * 1. find the section headings (a long list of names in English and Bangla, with or without
 *    a colon, in capitals or not, alone on a line or followed by text);
 * 2. read the top of the CV (before the first heading) as name, contact details and address;
 * 3. join lines that were only wrapped by the page width, and split items at bullets
 *    (•, ✓, ➢, -, numbers …);
 * 4. read each section in the way that suits it: "Label : value" rows for education, dates and
 *    "role in/at organisation from … to …" for jobs, "Label: list" for skills, one entry per item
 *    for projects and publications, a paragraph for summaries and interests.
 */

type Target =
  | { kind: 'section'; type: SectionType }
  | { kind: 'custom'; title: string }
  | { kind: 'summary' }
  | { kind: 'personal' }
  | { kind: 'skip' };

const S = (type: SectionType): Target => ({ kind: 'section', type });

/** Heading names (lower case, "&" written as "and", no colon) and where their content goes. */
const HEADINGS: Record<string, Target> = {};
// Stored in the same form the lookups use (lower case, Unicode NFC), so Bangla matches reliably.
const add = (target: Target, ...names: string[]) =>
  names.forEach(
    (name) =>
      (HEADINGS[name.normalize('NFC').toLowerCase().replace(/&/g, ' and ').replace(/\s+/g, ' ')] = target),
  );
add(
  S('experience'),
  'experience',
  'experiences',
  'work experience',
  'working experience',
  'professional experience',
  'job experience',
  'employment',
  'employment history',
  'employment record',
  'work history',
  'career history',
  'professional background',
  'internship',
  'internships',
  'internship experience',
  'job history',
);
add(S('teaching'), 'teaching experience', 'teaching', 'teaching and supervision');
add(S('research'), 'research experience', 'research', 'research projects', 'research work');
add(
  S('education'),
  'education',
  'educations',
  'academic qualification',
  'academic qualifications',
  'educational qualification',
  'educational qualifications',
  'educational background',
  'academic background',
  'academic record',
  'academic records',
  'academic profile',
  'academic history',
  'academic credentials',
  'qualifications',
  'qualification',
  'education and training',
  'education and qualifications',
);
add(
  S('skills'),
  'skills',
  'technical skills',
  'technical skill',
  'computer skills',
  'computer skill',
  'it skills',
  'key skills',
  'core skills',
  'core competencies',
  'competencies',
  'professional skills',
  'software skills',
  'technical proficiency',
  'tools and technologies',
  'technical expertise',
  'areas of expertise',
  'expertise',
  'skills and abilities',
  'skill set',
  'skillset',
);
add(
  S('softSkills'),
  'personal skills',
  'personal skill',
  'soft skills',
  'interpersonal skills',
  'personal qualities',
  'personal attributes',
  'strengths',
  'key strengths',
);
add(
  S('languages'),
  'languages',
  'language',
  'language proficiency',
  'language skills',
  'linguistic proficiency',
  'languages known',
);
add(
  S('testScores'),
  'test scores',
  'test score',
  'standardized tests',
  'standardised tests',
  'english proficiency',
  'english language proficiency',
  'language test',
  'language tests',
  'ielts',
  'toefl',
  'gre',
  'gmat',
  'sat',
  'pte',
  'duolingo english test',
  'ielts score',
  'gre score',
);
add(
  S('projects'),
  'projects',
  'project',
  'academic projects',
  'academic project',
  'project works',
  'project work',
  'key projects',
  'personal projects',
  'selected projects',
  'major projects',
);
add(
  S('thesis'),
  'thesis',
  'undergraduate thesis',
  'masters thesis',
  "master's thesis",
  'master thesis',
  'msc thesis',
  'bsc thesis',
  'b.sc. thesis',
  'm.sc. thesis',
  'phd thesis',
  'dissertation',
  'thesis and project',
  'thesis or project',
);
add(
  S('publications'),
  'publications',
  'publication',
  'journal publications',
  'journal articles',
  'conference publications',
  'research publications',
  'selected publications',
  'papers',
  'research papers',
  'publications and presentations',
  'list of publications',
);
add(
  S('certifications'),
  'certifications',
  'certification',
  'certificates',
  'certificate',
  'licenses',
  'licences',
  'licenses and certifications',
  'licences and certifications',
  'professional certifications',
);
add(
  S('training'),
  'training',
  'trainings',
  'workshops',
  'training and workshops',
  'trainings and workshops',
  'workshops and trainings',
  'courses and training',
  'professional training',
  'seminars',
  'seminars and workshops',
  'training and certification',
  'training and certifications',
);
add(S('courses'), 'relevant coursework', 'coursework', 'courses', 'relevant courses', 'courses taken');
add(
  S('awards'),
  'awards',
  'award',
  'honors',
  'honours',
  'achievements',
  'achievement',
  'honors and awards',
  'honours and awards',
  'awards and achievements',
  'awards and honors',
  'awards and honours',
  'scholarships',
  'scholarships and awards',
  'accomplishments',
);
add(
  S('leadership'),
  'leadership',
  'leadership and activities',
  'positions of responsibility',
  'leadership experience',
);
add(
  S('extracurricular'),
  'extracurricular activities',
  'extra curricular activities',
  'extra-curricular activities',
  'co-curricular activities',
  'co curricular activities',
  'extracurricular',
  'activities',
);
add(S('volunteer'), 'volunteer', 'volunteering', 'volunteer experience', 'volunteer work', 'social work');
add(
  S('memberships'),
  'memberships',
  'membership',
  'professional memberships',
  'affiliations',
  'professional affiliations',
);
add(S('conferences'), 'conferences', 'conference', 'conference presentations', 'talks', 'presentations');
add(S('grants'), 'grants', 'funding', 'grants and funding', 'research grants');
add(S('patents'), 'patents', 'patent');
add(S('hobbies'), 'hobbies', 'interests', 'hobbies and interests', 'personal interests');
add(S('references'), 'references', 'reference', 'referees', 'referee');
add(
  { kind: 'summary' },
  'profile',
  'summary',
  'professional summary',
  'career summary',
  'career objective',
  'career objectives',
  'objective',
  'objectives',
  'about me',
  'personal statement',
  'professional profile',
  'personal profile',
  'introduction',
);
add(
  { kind: 'personal' },
  'personal information',
  'personal info',
  'personal details',
  'personal data',
  'personal particulars',
  'contact',
  'contact information',
  'contact details',
  'contact info',
);
add({ kind: 'skip' }, 'declaration', 'self declaration', 'certification statement');
// Common Bangla headings.
add(S('education'), 'শিক্ষাগত যোগ্যতা', 'শিক্ষা');
add(S('experience'), 'কর্ম অভিজ্ঞতা', 'কাজের অভিজ্ঞতা', 'চাকরির অভিজ্ঞতা', 'অভিজ্ঞতা');
add(S('skills'), 'দক্ষতা', 'কম্পিউটার দক্ষতা');
add(S('languages'), 'ভাষা', 'ভাষাগত দক্ষতা');
add(S('training'), 'প্রশিক্ষণ');
add(S('projects'), 'প্রকল্প');
add(S('awards'), 'পুরস্কার');
add(S('certifications'), 'সনদপত্র', 'সার্টিফিকেট');
add(S('volunteer'), 'স্বেচ্ছাসেবা');
add(S('research'), 'গবেষণা');
add(S('publications'), 'প্রকাশনা');
add(S('references'), 'রেফারেন্স', 'তথ্যসূত্র');
add({ kind: 'summary' }, 'উদ্দেশ্য', 'ক্যারিয়ার উদ্দেশ্য', 'পেশাগত সারসংক্ষেপ');
add({ kind: 'personal' }, 'ব্যক্তিগত তথ্য');

/** Headings with a topic of the person's own, kept as a section with that heading. */
const CUSTOM_HEADING =
  /^(research interests?|areas? of interests?|fields? of interests?|research areas?|areas of research|career interests?|interests and research)$/;

/**
 * Headings no list can foresee ("Where I've Worked", "Honours & Recognition") are sorted by the
 * words in them. Checked in order: the more specific kinds come first.
 */
const KEYWORDS: [RegExp, Target][] = [
  [/\bdeclar/, { kind: 'skip' }],
  [/research interest|areas? of interest|fields? of interest/, { kind: 'custom', title: '' }],
  [/summary|objective|profile|about( me)?\b|statement|introduc|overview|who i am/, { kind: 'summary' }],
  [/teach|lectur|tutor/, S('teaching')],
  [/thesis|dissertation/, S('thesis')],
  [/research/, S('research')],
  [/publi|paper|journal|article/, S('publications')],
  [
    /ielts|toefl|\bgre\b|gmat|\bsat\b|test score|standardi[sz]ed|english proficiency|language test/,
    S('testScores'),
  ],
  [/soft skill|personal skill|interpersonal|personal qualit|strength|attribute|character/, S('softSkills')],
  [/language/, S('languages')],
  [
    /skill|competenc|expertise|technolog|tools?\b|proficienc|software|computer|literacy|know-?how|capabilit/,
    S('skills'),
  ],
  [
    /educat|academic|qualification|degree|stud(y|ies)|school|universit|college|schooling|learning/,
    S('education'),
  ],
  [/project|portfolio of work/, S('projects')],
  [/award|honou?r|achiev|scholarship|recogni|prize|distinction|accolade|proud|accomplish/, S('awards')],
  [/certif|licen[cs]e|credential/, S('certifications')],
  [/train|workshop|seminar|bootcamp/, S('training')],
  [/course/, S('courses')],
  [/volunt|social work|community|charity|ngo/, S('volunteer')],
  [/lead|responsibilit/, S('leadership')],
  [/extra|co-?curricular|activit|club/, S('extracurricular')],
  [/member|affiliat|societ/, S('memberships')],
  [/conferen|talk|presentation|speak/, S('conferences')],
  [/grant|fund/, S('grants')],
  [/patent/, S('patents')],
  [/hobb|interest|passion|pastime/, S('hobbies')],
  [/referee|reference/, S('references')],
  [/work|worked|job|employ|career|experience|internship|position|journey|history|roles?\b/, S('experience')],
  [/personal|contact|detail|information|particular|bio\b/, { kind: 'personal' }],
];

function classify(title: string): Target | null {
  const words = key(title);
  for (const [pattern, target] of KEYWORDS)
    if (pattern.test(words))
      return target.kind === 'custom' ? { kind: 'custom', title: titleCase(words) } : target;
  return null;
}

/** A line of the CV with what is known about its look (from PDF or Word; plain text has none). */
export interface CvLine {
  text: string;
  /** Font size in points. */
  size?: number;
  bold?: boolean;
  /** The source marked it as a heading (a Word "Heading" style). */
  heading?: boolean;
}

/** The title line some CVs start with; not a name and not a section. */
const DOCUMENT_TITLE =
  /^(curriculum vitae|curriculum vita|resume|résumé|cv|c\.v\.|bio-?data|personal resume|জীবনবৃত্তান্ত|বায়োডাটা)$/i;

const BULLET = /^\s*(?:[•●○◦▪▫■□◆◇►▶➢➤➣✓✔✗☑\-–—*·]|\d{1,2}[.)]\s|\(\d{1,2}\)\s|[a-z][.)]\s)\s*/i;
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const DATE = `(?:${MONTH}\\s*(?:\\d{1,2},?\\s*)?)?(?:19|20)\\d{2}|\\d{1,2}[/.-](?:19|20)\\d{2}`;
const NOW = '(?:present|current|now|till date|to date|ongoing|running|continuing|date)';
const RANGE = new RegExp(`(${DATE})\\s*(?:-|–|—|to|till|until)\\s*(${DATE}|${NOW})`, 'i');
const FROM_TO = new RegExp(
  `\\bfrom\\s+(${MONTH}\\s*(?:\\d{1,2},?\\s*)?(?:19|20)\\d{2}|(?:19|20)\\d{2})\\s+(?:to|till|until)\\s+(${DATE}|${NOW})`,
  'i',
);
const SINCE = new RegExp(
  `\\b(?:since|from)\\s+(${MONTH}\\s*(?:\\d{1,2},?\\s*)?(?:19|20)\\d{2}|(?:19|20)\\d{2})`,
  'i',
);
const YEAR = /\b(19|20)\d{2}\b/;

const key = (line: string) =>
  line
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/^[\s•●▪■►➢✓✔\-–*]+/, '')
    .replace(/^\d{1,2}[.)]\s*/, '')
    .replace(/[:ঃ\-–—.\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

interface Heading {
  target: Target;
  /** The heading as written, tidied (for custom sections and section titles). */
  title: string;
  /** Text after the heading on the same line ("IELTS: 7.5"). */
  rest: string;
}

/** Whether a line is a section heading (alone, or followed by ":" and text). */
function headingOf(line: string): Heading | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 70) return null;
  const tidy = (text: string) =>
    text
      .replace(/[:ঃ\s]+$/, '')
      .replace(/^[\s•▪■►➢\d.)]+/, '')
      .trim();
  const whole = key(trimmed);
  if (HEADINGS[whole]) return { target: HEADINGS[whole], title: tidy(trimmed), rest: '' };
  if (CUSTOM_HEADING.test(whole))
    return { target: { kind: 'custom', title: titleCase(tidy(trimmed)) }, title: tidy(trimmed), rest: '' };
  // "Heading: text" on one line.
  const colon = /^([^:ঃ]{2,40})[:ঃ]\s*(.+)$/.exec(trimmed);
  if (colon) {
    const head = key(colon[1]);
    if (HEADINGS[head] && HEADINGS[head].kind !== 'personal')
      return { target: HEADINGS[head], title: tidy(colon[1]), rest: colon[2].trim() };
    if (CUSTOM_HEADING.test(head))
      return {
        target: { kind: 'custom', title: titleCase(tidy(colon[1])) },
        title: tidy(colon[1]),
        rest: colon[2].trim(),
      };
  }
  return null;
}

function titleCase(text: string): string {
  return text.replace(/\b([a-z])([a-z]*)/g, (_, first: string, rest: string) => first.toUpperCase() + rest);
}

const isBullet = (line: string) => BULLET.test(line) && !/^\d{1,2}[.)]\d/.test(line.trim());
const stripBullet = (line: string) => line.replace(BULLET, '').trim();
/** "Label : value" with a short label (education rows, personal details, skill groups). */
const keyValue = (line: string) => {
  const match = /^([^:]{2,45}?)\s*[:ঃ]\s+(.+)$/.exec(line.trim());
  if (!match || /https?$/i.test(match[1])) return null;
  return { label: match[1].trim(), value: match[2].trim() };
};
const endsSentence = (line: string) => /[.!?;:)]$/.test(line.trim());

/**
 * Lines of a section grouped into items: a bullet starts an item, a blank line ends one, and a
 * line that only continues the previous one (wrapped by the page width) is joined to it.
 */
function items(lines: string[]): string[] {
  const out: string[] = [];
  let current = '';
  let currentIsBullet = false;
  const flush = () => {
    if (current.trim()) out.push(current.trim());
    current = '';
    currentIsBullet = false;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (isBullet(line)) {
      flush();
      current = stripBullet(line);
      currentIsBullet = true;
      continue;
    }
    const continues =
      current &&
      !keyValue(line) &&
      (/^[a-z(]/.test(line) ||
        /[,&(/-]$/.test(current) ||
        (current.length >= 60 && !endsSentence(current)) ||
        (currentIsBullet && !endsSentence(current) && line.length < 60 && !/^[A-Z][^ ]* [A-Z]/.test(line)));
    if (continues) current = `${current} ${line}`;
    else {
      flush();
      current = line;
    }
  }
  flush();
  return out.map((item) => item.replace(/\s+([,.;:)])/g, '$1').replace(/\(\s+/g, '('));
}

function emptyEntry(patch: Partial<CVEntry> = {}): CVEntry {
  return {
    id: makeId(),
    title: '',
    org: '',
    location: '',
    start: '',
    end: '',
    description: '',
    bullets: [],
    tags: [],
    relevance: 'always',
    ...patch,
  };
}

/** "March 14, 2017" → "Mar 2017"; "present" → "Present". */
function tidyDate(text: string): string {
  const value = text.trim().replace(/[.,]$/, '');
  if (new RegExp(`^${NOW}$`, 'i').test(value)) return 'Present';
  const month = new RegExp(`^(${MONTH})`, 'i').exec(value)?.[1];
  const year = /(19|20)\d{2}/.exec(value)?.[0];
  if (month && year) return `${month.slice(0, 1).toUpperCase()}${month.slice(1, 3).toLowerCase()} ${year}`;
  return year || value;
}

/** Dates in a line, and the line without them. */
function takeDates(line: string): { start: string; end: string; rest: string } {
  for (const pattern of [FROM_TO, RANGE]) {
    const match = pattern.exec(line);
    if (match)
      return {
        start: tidyDate(match[1]),
        end: tidyDate(match[2]),
        rest: line
          .replace(match[0], ' ')
          .replace(/\s+/g, ' ')
          .replace(/[\s,(|–-]+$/, '')
          .replace(/\(\s*\)/, '')
          .trim(),
      };
  }
  const since = SINCE.exec(line);
  if (since)
    return {
      start: tidyDate(since[1]),
      end: 'Present',
      rest: line.replace(since[0], ' ').replace(/\s+/g, ' ').trim(),
    };
  return { start: '', end: '', rest: line };
}

/** Jobs: "Role in/at Organisation from … to …", or a role line, an organisation line and bullets. */
function readJobs(lines: string[]): CVEntry[] {
  const entries: CVEntry[] = [];
  let current: CVEntry | null = null;
  for (const raw of lines) {
    if (!raw.trim()) {
      current = null;
      continue;
    }
    if (isBullet(raw) && current) {
      current.bullets.push(stripBullet(raw));
      continue;
    }
    const line = stripBullet(raw).replace(/\.$/, '');
    const { start, end, rest } = takeDates(line);
    // A line with only dates belongs to the job above it.
    if (current && start && !rest.replace(/[|,()–-]/g, '').trim() && !current.start) {
      current.start = start;
      current.end = end;
      continue;
    }
    if (
      current &&
      !current.org &&
      !start &&
      !current.bullets.length &&
      rest.length < 90 &&
      !endsSentence(raw)
    ) {
      current.org = rest;
      continue;
    }
    if (current && !start && !current.start && YEAR.test(rest) && rest.length < 40) {
      const year = YEAR.exec(rest)![0];
      current.start = year;
      continue;
    }
    if (current && !start && rest.length >= 90) {
      current.description = current.description ? `${current.description} ${rest}` : rest;
      continue;
    }
    // "Lecturer in Jashore University … " / "Engineer at Grameenphone, Dhaka".
    const split = /^(.{2,60}?)(?:\s+(?:in|at|@)\s+|\s*[,|–-]\s+)(.{3,})$/i.exec(rest);
    current = emptyEntry({
      title: split ? split[1].trim() : rest,
      org: split ? split[2].trim() : '',
      start,
      end,
    });
    entries.push(current);
  }
  return entries;
}

const DEGREE_LABEL =
  /^(recent |last |highest )?(degree|exam|examination|qualification|program|programme|course|level)( name| title)?$/i;
const SCHOOL_LABEL =
  /^(institution|institute|university|school|college|board|name of (the )?(institution|institute|university))$/i;
const YEAR_LABEL =
  /^(year|year of passing|passing year|session|duration|period|graduation year|year of graduation)$/i;
const MAJOR_LABEL = /^(major|subject|group|department|discipline|concentration|field of study)$/i;

/** Education: "Degree : …" style rows, or a degree line with an institution and a year. */
function readEducation(lines: string[]): CVEntry[] {
  const rows = lines.map((line) => line.trim()).filter(Boolean);
  const labelled = rows.filter((line) => keyValue(line)).length;
  if (labelled >= 2 && labelled >= rows.length / 2) {
    const entries: CVEntry[] = [];
    let current: CVEntry | null = null;
    const notes: string[] = [];
    const close = () => {
      if (current) {
        current.description = notes.join(' · ');
        entries.push(current);
      }
      notes.length = 0;
    };
    for (const line of rows) {
      const pair = keyValue(stripBullet(line));
      if (!pair) {
        if (current) notes.push(line);
        continue;
      }
      const value = pair.value.replace(/[,;]$/, '').trim();
      if (DEGREE_LABEL.test(pair.label)) {
        close();
        current = emptyEntry({ title: value });
      } else {
        if (!current) current = emptyEntry();
        if (SCHOOL_LABEL.test(pair.label) && !current.org) current.org = value;
        else if (YEAR_LABEL.test(pair.label) && !current.end) {
          const dates = takeDates(value);
          current.start = dates.start;
          current.end = dates.end || tidyDate(value);
        } else if (MAJOR_LABEL.test(pair.label) && current.title)
          current.title = `${current.title}, ${value}`;
        else notes.push(`${pair.label}: ${value}`);
      }
    }
    close();
    return entries;
  }
  // Free-form: each item is a degree; an institution or year on the next lines joins it.
  const entries: CVEntry[] = [];
  for (const item of items(lines)) {
    const { start, end, rest } = takeDates(item);
    const year = !start ? (/\b((?:19|20)\d{2})\b/.exec(rest)?.[1] ?? '') : '';
    const text = year
      ? rest
          .replace(year, '')
          .replace(/[\s,(|–-]+$/, '')
          .replace(/\(\s*\)/, '')
          .trim()
      : rest;
    const last = entries[entries.length - 1];
    if (
      last &&
      !last.org &&
      text.length < 90 &&
      /(university|college|school|institute|board|academy)/i.test(text)
    ) {
      last.org = text;
      if (!last.end) {
        last.start = start;
        last.end = end || year;
      }
      continue;
    }
    const [title, ...orgParts] = text.split(
      /\s*[,|]\s*(?=[^,|]*(?:university|college|school|institute|board|academy))/i,
    );
    entries.push(
      emptyEntry({ title: title.trim(), org: orgParts.join(', ').trim(), start, end: end || year }),
    );
  }
  return entries;
}

/** Skills: "Group: a, b, c" becomes a group; anything else is one skill or quality per item. */
function readList(lines: string[]): CVEntry[] {
  return items(lines).map((item) => {
    const pair = keyValue(item);
    return pair && pair.label.split(' ').length <= 5
      ? emptyEntry({ title: pair.label, description: pair.value.replace(/\.$/, '') })
      : emptyEntry({ title: item.replace(/\.$/, '') });
  });
}

/** Test scores under a test's own heading ("IELTS:") or as "IELTS: 7.5" items. */
function readScores(lines: string[], heading: string): CVEntry[] {
  const list = items(lines);
  const test = /^(ielts|toefl|gre|gmat|sat|pte|duolingo)/i.exec(heading)?.[1];
  if (test && list.length) return [emptyEntry({ title: test.toUpperCase(), description: list.join(' · ') })];
  return list.map((item) => {
    const pair = keyValue(item);
    return pair ? emptyEntry({ title: pair.label, description: pair.value }) : emptyEntry({ title: item });
  });
}

/** References: one block (separated by blank lines) per referee. */
function readReferences(lines: string[]): CVEntry[] {
  const blocks: string[][] = [[]];
  for (const line of lines) {
    if (!line.trim()) {
      if (blocks[blocks.length - 1].length) blocks.push([]);
    } else blocks[blocks.length - 1].push(stripBullet(line));
  }
  return blocks
    .filter((block) => block.length)
    .map(([name, ...rest]) =>
      emptyEntry({
        title: name.replace(/[,.]$/, ''),
        org: rest.slice(0, 2).join(', '),
        description: rest.slice(2).join(' · '),
      }),
    );
}

const LABEL_WORDS =
  /^(mailing address|present address|permanent address|address|contact address|current address|e-?mail|email address|phone|mobile|cell|tel|telephone|contact( no| number)?|phone no|mobile no|linkedin|github|website|web|portfolio|skype|whatsapp)$/i;

function isContactLine(line: string): boolean {
  return (
    /@/.test(line) ||
    /\+?\d[\d ()-]{7,}\d/.test(line) ||
    /linkedin\.com|github\.com|https?:\/\/|www\./i.test(line) ||
    Boolean(keyValue(line) && LABEL_WORDS.test(keyValue(line)!.label))
  );
}

/** Reads a CV's plain text. See the comment at the top of this file. */
export function parseCvText(text: string): Profile {
  return parseCvLines(
    text
      .replace(/\r/g, '')
      .split('\n')
      .map((line) => ({ text: line })),
  );
}

const isAllCaps = (text: string) => /[A-Z]{3}/.test(text) && text === text.toUpperCase();
const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/**
 * Which lines are section headings. Known heading names always count. Their look (size, bold,
 * capitals, a closing colon) is then learned, and other short lines with the same look count
 * too, so headings with unusual names are found in any design. Without known headings, a strong
 * look (capitals, a colon, clearly larger text) is enough.
 */
function findHeadings(lines: CvLine[], nameIndex: number): Map<number, Heading> {
  const result = new Map<number, Heading>();
  const filled = lines.map((line, index) => ({ ...line, index })).filter((line) => line.text);
  const body = median(filled.filter((line) => line.size).map((line) => line.size!));
  const look = (line: CvLine) =>
    `${line.size ? Math.round(line.size * 2) / 2 : '-'}|${line.bold ? 1 : 0}|${isAllCaps(line.text) ? 1 : 0}|${/[:ঃ]$/.test(line.text) ? 1 : 0}|${line.heading ? 1 : 0}`;
  const short = (text: string) =>
    text.length <= 48 &&
    text.split(/\s+/).length <= 6 &&
    /\p{L}/u.test(text) &&
    !/[.!?;,]$/.test(text) &&
    !/\d{3,}|@|https?:|www\./i.test(text) &&
    !isBullet(text) &&
    !RANGE.test(text);
  const learned = new Set<string>();
  for (const line of filled) {
    if (line.index === nameIndex || DOCUMENT_TITLE.test(key(line.text))) continue;
    const heading = headingOf(line.text);
    if (!heading) continue;
    result.set(line.index, heading);
    if (!heading.rest && short(line.text)) learned.add(look(line));
  }
  // A look shared by much of the text is body text, not a heading style.
  for (const style of [...learned])
    if (filled.filter((line) => look(line) === style).length > filled.length * 0.3) learned.delete(style);
  const blankBefore = (index: number) => index === 0 || !lines[index - 1].text;
  const nextText = (index: number) => lines.slice(index + 1).find((line) => line.text)?.text ?? '';
  for (const line of filled) {
    if (result.has(line.index) || line.index === nameIndex || !short(line.text)) continue;
    if (DOCUMENT_TITLE.test(key(line.text)) || isContactLine(line.text)) continue;
    const next = nextText(line.index);
    if (!next || headingOf(next)) continue;
    const strong =
      line.heading ||
      isAllCaps(line.text) ||
      /[:ঃ]$/.test(line.text) ||
      Boolean(body && line.size && line.size >= body * 1.15 && (line.bold || line.size >= body * 1.3));
    const known = classify(line.text);
    const sameLook = learned.has(look(line));
    // Unfamiliar words need the CV's heading look, or a strong look and space above.
    if (!(
      sameLook ||
      (strong && known) ||
      (strong && !learned.size && blankBefore(line.index)) ||
      line.heading
    ))
      continue;
    const title = line.text.replace(/[:ঃ\s]+$/, '').trim();
    result.set(line.index, {
      target: known ?? { kind: 'custom', title: isAllCaps(title) ? titleCase(title.toLowerCase()) : title },
      title,
      rest: '',
    });
  }
  return result;
}

/** The name: the largest text near the top (or a "Name:" line), never a title like "CURRICULUM VITAE". */
function findName(lines: CvLine[]): number {
  const top = lines
    .map((line, index) => ({ ...line, index }))
    .filter((line) => line.text && !DOCUMENT_TITLE.test(key(line.text)))
    .slice(0, 8);
  const labelled = top.find((line) => /^(full )?name\s*[:ঃ]/i.test(line.text));
  if (labelled) return labelled.index;
  const candidates = top.filter(
    (line) =>
      !isContactLine(line.text) &&
      !headingOf(line.text) &&
      line.text.length <= 60 &&
      !/\d{3,}/.test(line.text) &&
      line.text.split(' ').length <= 7 &&
      !/[.!?]$/.test(line.text),
  );
  if (!candidates.length) return -1;
  const sized = candidates.filter((line) => line.size);
  if (sized.length) return sized.reduce((best, line) => (line.size! > best.size! ? line : best)).index;
  return candidates[0].index;
}

/** Reads a CV's lines, with their look when known (PDF and Word). */
export function parseCvLines(input: CvLine[]): Profile {
  const profile = createBlankProfile();
  const lines: CvLine[] = input.map((line) => ({
    ...line,
    text: line.text
      .replace(/[\t ]+/g, ' ')
      .replace(/\u00a0/g, ' ')
      .trim(),
  }));
  const text = lines.map((line) => line.text).join('\n');
  if (!lines.some((line) => line.text)) return profile;

  // Contact details anywhere in the CV (header, sidebar or a contact section).
  profile.basics.email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || '';
  for (const match of text.matchAll(/\+?\d[\d ()-]{7,}\d/g)) {
    const digits = match[0].replace(/\D/g, '');
    if (digits.length >= 9 && digits.length <= 15 && !/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}$/.test(match[0])) {
      profile.basics.phone = match[0].trim();
      break;
    }
  }
  profile.basics.linkedin = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s,;)]+/i)?.[0] || '';
  profile.basics.website =
    text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s,;)]+/i)?.[0] ||
    text.match(/https?:\/\/(?!(?:www\.)?linkedin)[^\s,;)]+/i)?.[0] ||
    '';

  // Split into the header (before the first heading) and sections.
  const nameIndex = findName(lines);
  const headings = findHeadings(lines, nameIndex);
  const blocks: { heading: Heading; lines: string[] }[] = [];
  const header: string[] = [];
  lines.forEach((line, index) => {
    if (DOCUMENT_TITLE.test(key(line.text)) && line.text) return;
    const heading = headings.get(index);
    if (heading) {
      blocks.push({ heading, lines: heading.rest ? [heading.rest] : [] });
      return;
    }
    if (index === nameIndex) return;
    if (blocks.length) blocks[blocks.length - 1].lines.push(line.text);
    else header.push(line.text);
  });
  const nameLine = nameIndex >= 0 ? lines[nameIndex].text : '';
  const name = nameLine.replace(/^(full )?name\s*[:ঃ]\s*/i, '').trim();
  profile.basics.name = name;

  // ---- header: headline, address, anything else ----
  const headerLines = header.filter(Boolean);
  const summaryLines: string[] = [];
  let address: string[] = [];
  let inAddress = false;
  headerLines.forEach((line, index) => {
    const pair = keyValue(line);
    if (pair && /address/i.test(pair.label)) {
      inAddress = true;
      address = [pair.value];
      return;
    }
    if (isContactLine(line)) {
      inAddress = false;
      return;
    }
    if (inAddress) {
      address.push(line);
      return;
    }
    if (!profile.basics.headline && index === 0 && line.length <= 80 && !endsSentence(line))
      profile.basics.headline = line;
    else summaryLines.push(line);
  });
  if (address.length) {
    // The town line (usually the last one, often with a postcode and the country) is the location.
    const town =
      [...address].reverse().find((line) => /\d{4}|bangladesh|india|pakistan|nepal|,/i.test(line)) ??
      address[address.length - 1];
    profile.basics.location = town.replace(/[.,;]+$/, '').trim();
  } else {
    const place = summaryLines.find((line) => line.length < 50 && /,\s*[A-Z][a-z]+$/.test(line));
    if (place) {
      profile.basics.location = place;
      summaryLines.splice(summaryLines.indexOf(place), 1);
    }
  }
  profile.summary = summaryLines.join(' ');

  // ---- sections ----
  const sections = new Map<SectionType, CVSection>(
    profile.sections.map((section) => [section.type, section]),
  );
  const used: CVSection[] = [];
  const use = (section: CVSection) => {
    if (!used.includes(section)) used.push(section);
    return section;
  };
  // Letters only (any script), so "Md. Mehedi Hasan" matches "MD MEHEDI HASAN" and Bangla works.
  const signatureKey = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, '');
  const isSignature = (line: string) =>
    /hereby (certify|declare|confirm)|^i (certify|declare)|^(signature|date|place)\s*[:.]?$/i.test(line) ||
    (signatureKey(name) !== '' && signatureKey(line) === signatureKey(name));

  for (const { heading, lines: rawLines } of blocks) {
    // The closing declaration and what follows it (signature, date) are not CV content.
    const stop = rawLines.findIndex((line) => line && isSignature(line));
    const content = stop >= 0 ? rawLines.slice(0, stop) : rawLines;
    const { target } = heading;
    if (target.kind === 'skip') continue;
    if (target.kind === 'summary') {
      const paragraph = items(content).join(' ');
      profile.summary = profile.summary ? `${profile.summary} ${paragraph}` : paragraph;
      continue;
    }
    if (target.kind === 'personal') {
      // Contact lines fill the contact details; everything else (father's name, date of birth,
      // nationality …) is kept in a "Personal Details" section the person can show or hide.
      const kept: CVEntry[] = [];
      let address: string[] = [];
      for (const line of content) {
        if (!line) continue;
        const pair = keyValue(line);
        if (pair && /address/i.test(pair.label)) {
          address = [pair.value];
          continue;
        }
        if (pair && /^(full )?name$/i.test(pair.label)) {
          if (!profile.basics.name) profile.basics.name = pair.value;
          continue;
        }
        if (isContactLine(line)) continue;
        if (pair) kept.push(emptyEntry({ title: pair.label, description: pair.value }));
        else if (address.length) address.push(line);
        else kept.push(emptyEntry({ description: line }));
      }
      if (address.length && !profile.basics.location)
        profile.basics.location = address[address.length - 1].replace(/[.,;]+$/, '').trim();
      if (kept.length) {
        const section = createSection('custom', 'Personal Details');
        section.entries = kept;
        profile.sections.push(section);
        use(section);
      }
      continue;
    }
    if (target.kind === 'custom') {
      const section = createSection('custom', target.title);
      section.entries = items(content).map((item) => emptyEntry({ description: item }));
      if (section.entries.length) {
        profile.sections.push(section);
        use(section);
      }
      continue;
    }
    const section = sections.get(target.type) ?? createSection(target.type);
    if (!sections.has(target.type)) {
      sections.set(target.type, section);
      profile.sections.push(section);
    }
    // Keep the CV's own wording for the heading ("Academic Qualification", "Personal Skills").
    if (!used.includes(section) && heading.title) {
      const own = heading.title.replace(/[:ঃ]+$/, '').trim();
      section.title = isAllCaps(own) && own.length > 5 ? titleCase(own.toLowerCase()) : own;
    }
    let entries: CVEntry[];
    switch (target.type) {
      case 'experience':
      case 'teaching':
      case 'research':
      case 'volunteer':
      case 'leadership':
        entries = readJobs(content);
        break;
      case 'education':
        entries = readEducation(content);
        break;
      case 'skills':
      case 'softSkills':
      case 'languages':
      case 'hobbies':
      case 'courses':
        entries = readList(content);
        break;
      case 'testScores':
        entries = readScores(content, heading.title);
        break;
      case 'references':
        entries = readReferences(content);
        break;
      default:
        entries = items(content).map((item) => {
          const { start, end, rest } = takeDates(item);
          return emptyEntry({ title: rest.replace(/\.$/, ''), start, end });
        });
    }
    if (!entries.length) continue;
    section.entries.push(...entries);
    use(section);
  }

  // No headline found: the most recent job, which is how most people describe themselves.
  const job = sections.get('experience')?.entries[0];
  if (!profile.basics.headline && job?.title)
    profile.basics.headline = job.org ? `${job.title}, ${job.org}` : job.title;

  // Sections in the order the CV had them, then the empty ones.
  profile.sections = [...used, ...profile.sections.filter((section) => !used.includes(section))];
  return profile;
}
