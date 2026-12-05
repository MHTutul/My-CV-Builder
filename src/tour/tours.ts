/**
 * First-time tips: a short tour the first time each page is opened. They can be replayed from the
 * "?" button and turned back on in Settings. Text is English; Bangla comes from i18n.ts.
 */
export interface TourStep {
  /** CSS selector of the part to highlight; no target shows the tip in the middle. */
  target?: string;
  title: string;
  body: string;
}

export type TourKey =
  | 'home'
  | 'builder-form'
  | 'easy'
  | 'builder-page'
  | 'designer'
  | 'people'
  | 'match'
  | 'resources'
  | 'applications'
  | 'tools';

export const TOURS: Record<TourKey, TourStep[]> = {
  home: [
    {
      title: 'Welcome to CV Builder',
      body: 'A quick look around takes under a minute. You can skip it, and replay it any time with the ? button at the top.',
    },
    {
      target: '[data-tour="create"]',
      title: 'Start here',
      body: 'Create my CV asks for your details step by step and builds your first CV. Nothing is sent anywhere; it is saved on this computer.',
    },
    {
      target: '.level-switcher',
      title: 'Choose how much help you want',
      body: 'Easy asks one question at a time. Standard gives forms with a live preview. Pro adds the free designer. You can switch whenever you like.',
    },
    {
      target: '.start-grid',
      title: 'Other ways to start',
      body: 'Restyle a CV, start from a blank page, or bring in an existing CV from a PDF, Word file or photo.',
    },
    {
      target: '.language-select',
      title: 'English or Bangla',
      body: 'Switch the app between English and বাংলা here. Your CV text stays as you typed it.',
    },
    {
      target: '[data-tour="help"]',
      title: 'Help is always here',
      body: 'Press ? for the tips of the page you are on, or open the full user guide.',
    },
  ],
  'builder-form': [
    {
      target: '.editor-toolbar .view-toggle',
      title: 'Three ways to work',
      body: 'Form: type your details. Page: see the CV exactly as it will print. Designer: place text, shapes and pictures freely.',
    },
    {
      target: '.scope-bar',
      title: 'This CV or all CVs',
      body: 'When a person has several CVs, choose whether a change goes into this CV only, or into their saved details used by all of them.',
    },
    {
      target: '.profile-card',
      title: 'Your details',
      body: 'Fill these in first. Fields marked * are needed. A photo is optional; many employers prefer CVs without one.',
    },
    {
      target: '.section-actions',
      title: 'Add sections',
      body: 'Add education, experience, skills and more. "Create custom section" makes one with your own heading, such as Publications.',
    },
    {
      target: '.completeness-card',
      title: 'CV check',
      body: 'Lists what is missing or could be better. Press Go to jump straight to it.',
    },
    {
      target: '.heading-actions',
      title: 'Download your CV',
      body: 'PDF is what you send to employers. Word is for editing later in Microsoft Word or Google Docs.',
    },
  ],
  easy: [
    {
      target: '.easy-progress',
      title: 'One question at a time',
      body: 'Answer each question and press Continue. You can go back, or skip to the preview whenever you want.',
    },
    {
      target: '.voice-button',
      title: 'Speak instead of typing',
      body: 'Press the microphone to say your answer, or Read aloud to hear the question.',
    },
  ],
  'builder-page': [
    {
      target: '.preview-stage-top',
      title: 'Your CV as it prints',
      body: 'Choose the paper size. Auto-fit tightens spacing to save a page. Dashed lines show where each printed page ends.',
    },
    {
      target: '.design-library-cta',
      title: 'Change the look',
      body: 'Browse the design library: pick any design and your details stay the same; only the look changes.',
    },
    {
      target: '.printable-area',
      title: 'Edit on the page',
      body: 'Click a name or a section heading on the page to edit it directly.',
    },
  ],
  designer: [
    {
      target: '.dz-tray',
      title: 'Add things to the page',
      body: 'Drag an item onto the page, or click it to add. "Draw your own" lets you draw a shape corner by corner.',
    },
    {
      target: '.dz-stage',
      title: 'Move, resize, rotate',
      body: 'Drag to move. Drag the corner squares to resize and the top circle to rotate. Double-click text to edit it. Ctrl+Z undoes.',
    },
    {
      target: '.dz-properties',
      title: 'Colours, fonts and shapes',
      body: 'With nothing selected, change the look of the whole CV. Select an item to change only that item: its colour, gradient, shading or shape.',
    },
    {
      target: '[data-tour="save-template"]',
      title: 'Keep your layout',
      body: 'Save a layout you like as your own template and use it again for any CV.',
    },
  ],
  people: [
    {
      target: '.storage-card',
      title: 'Where your CVs are kept',
      body: 'Everything is saved on this computer. Choose a folder to keep the files where you can see and copy them.',
    },
    {
      target: '.backup-panel',
      title: 'Automatic backups',
      body: 'Backups are made when the app opens and closes and every half hour. Restore any of them here if something goes wrong.',
    },
    {
      target: '.people-list',
      title: 'One person, many CVs',
      body: 'Each person’s details are saved once and shared by all of their CVs. You can make CVs for several people.',
    },
  ],
  match: [
    {
      target: '.job-post-area',
      title: 'Paste a job advert',
      body: 'Paste the requirements from a job or scholarship post. The check runs on this computer; nothing is sent.',
    },
    {
      target: '.match-score-card',
      title: 'See what is missing',
      body: 'Words from the advert that your CV already covers, and the ones it does not. Add the missing ones only if they are true for you.',
    },
  ],
  resources: [
    {
      target: '.resource-tabs',
      title: 'Scholarships and jobs',
      body: 'Official websites of well-known scholarships and job sites. Always check the latest dates on the official page.',
    },
  ],
  applications: [
    {
      target: '[data-tour="add-application"]',
      title: 'Track your applications',
      body: 'Add each job or scholarship you apply for, with its deadline. When you mark it Applied, the exact CV you sent is kept.',
    },
  ],
  tools: [
    {
      target: '.tool-tabs',
      title: 'More tools',
      body: 'Cover letters, statements of purpose, version history, sharing, importing from a photo and more. Each tab explains itself.',
    },
  ],
};

const SEEN_KEY = 'cv-studio-tips-seen';
const OFF_KEY = 'cv-studio-tips-off';

function read(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function tourSeen(key: TourKey): boolean {
  return Boolean(read()[key]);
}

export function markTourSeen(key: TourKey): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ ...read(), [key]: true }));
  } catch {
    // Storage blocked: the tip may show again, which is harmless.
  }
}

export function tipsOff(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTipsOff(off: boolean): void {
  try {
    if (off) localStorage.setItem(OFF_KEY, '1');
    else localStorage.removeItem(OFF_KEY);
  } catch {
    // Ignore: the setting simply is not kept.
  }
}

/** Shows every tip again (Settings → Show tips again). */
export function resetTours(): void {
  try {
    localStorage.removeItem(SEEN_KEY);
    localStorage.removeItem(OFF_KEY);
  } catch {
    // Ignore.
  }
}
