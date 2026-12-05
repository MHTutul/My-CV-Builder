import logoUrl from './assets/logo.png';
import { plainText } from './lib/richText';
import { RichTextField } from './components/RichText';
import { FontPicker } from './components/FontPicker';
import { explain } from './lib/errors';
import { desktop, isDesktop } from './desktop';
import { askText } from './modals/TextPrompt';
import { Tour } from './tour/Tour';
import { PAPER_WIDTH_PX } from './components/PageBreaks';
import { HelpPage } from './pages/HelpPage';
import { ImportReview, type ImportReviewRequest } from './modals/ImportReview';
import { TOURS, markTourSeen, resetTours, setTipsOff, tipsOff, tourSeen, type TourKey } from './tour/tours';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PageSize } from './types';
import type { CSSProperties, ChangeEvent } from 'react';
import {
  createBlankProfile,
  createDemoProfile,
  createSection,
  CONTENT_SECTION_TYPES,
  DEFAULT_THEME,
  JOB_PACKS,
  PURPOSES,
  emptyEntry,
  makeId,
} from './data';
import type { CVEntry, CVTheme, CvDocument, Profile, PurposeId, SectionType } from './types';
import { normalizeState, projectFileProblem } from './state';
import {
  createCv,
  cvFromContent,
  duplicateCv,
  getPerson,
  listCvs,
  listPeople,
  mergeLibrary,
  personFromProfile,
  personLabel,
} from './library/model';
import { ChoiceDialog, type Choice, type ChoiceRequest } from './modals/ChoiceDialog';
import { PeoplePage } from './pages/PeoplePage';
import { CvChangesCard, ScopeBar } from './components/ScopeBar';
import { PageBreaks } from './components/PageBreaks';
import { exportDocx } from './lib/wordExport';
import { promoteBasicsToShared, resetBasicsOverride } from './library/model';
import type { ToolTab } from './tools/toolTypes';
import { useWorkspace } from './hooks/useWorkspace';
import { bijoyToUnicode, looksLikeBijoy, mightBeBijoy, unconvertedNote } from './lib/bijoy';
import { clearSharedCvFromLocation, hasSharedCvInLocation, readSharedCvFromLocation } from './share';
import Icon from './Icon';
import type { IconName } from './Icon';
import {
  calculateCompleteness,
  containsKeyword,
  createProjectSnapshot,
  detectImageStyle,
  downloadJSON,
  estimateCVPages,
  getOrderedSections,
  getPurpose,
  matchJobPost,
  readCVFile,
  resizeImageToDataUrl,
  slugify,
  toJSONResume,
} from './utils';
import './styles.css';
import type { Page, BuilderView, Mode, Level } from './appTypes';
import { BN, setUiLanguage, t, uiLanguage } from './i18n';
import { Field } from './components/Field';
import { SectionAdder } from './components/SectionAdder';
import { SectionEditor } from './components/SectionEditor';
import { CompletenessCard } from './components/CompletenessCard';
import { checkCv, type CvIssue } from './lib/cvCheck';
import { applyUpdate, installApp, usePwa } from './pwa';
import { DesignGallery } from './designs/DesignGallery';
import { DesignPanel } from './designs/DesignPanel';
import { DESIGNS, type DesignPreset } from './designs/catalog';
import { themeFromSpec } from './designs/spec';
import { TemplateMiniPicker } from './components/TemplateMiniPicker';
import { CVPreview } from './components/CVPreview';
import { HomePage } from './pages/HomePage';
import { EasyWizard } from './pages/EasyWizard';
import { JobMatchPage } from './pages/JobMatchPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { CommandPalette } from './modals/CommandPalette';
import { ShortcutsModal } from './modals/ShortcutsModal';
import { SettingsModal } from './modals/SettingsModal';

/** The newest Windows installer is attached to the latest GitHub release. */
const WINDOWS_DOWNLOAD_URL = 'https://github.com/MHTutul/My-CV-Builder/releases/latest';
const onWindowsWeb = typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent) && !isDesktop();

/** Larger files are almost never CVs and can freeze the tab while being parsed. */
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

// Large, optional screens load on first use so the first visit stays light on slow connections.
const DesignerWorkspace = lazy(() => import('./designer/DesignerWorkspace'));
const AdvancedTools = lazy(() => import('./AdvancedTools'));

function App() {
  const [page, setPage] = useState<Page>('home');
  const [builderView, setBuilderView] = useState<BuilderView>('form');
  const [mode, setMode] = useState<Mode>('quick');
  const [level, setLevel] = useState<Level>('standard');
  const [language, setLanguage] = useState<'en' | 'bn'>(uiLanguage);
  const [notice, setNotice] = useState('');
  // An optional button shown with one specific notice (it disappears when the notice changes).
  const [noticeAction, setNoticeAction] = useState<{ notice: string; label: string; run: () => void } | null>(
    null,
  );
  const [expandedSection, setExpandedSection] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [showAllSections, setShowAllSections] = useState(false);
  const [easyStep, setEasyStep] = useState(0);
  const [easyRole, setEasyRole] = useState('');
  const [jobFilter, setJobFilter] = useState('');
  const [scholarshipFilter, setScholarshipFilter] = useState('');
  const [resourceTab, setResourceTab] = useState<'scholarships' | 'jobs'>('scholarships');
  const [showImportHelp, setShowImportHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  /** The first-time tips being shown, if any. */
  const [activeTour, setActiveTour] = useState<TourKey | null>(null);
  const [importReview, setImportReview] = useState<ImportReviewRequest | null>(null);
  const [showHelpMenu, setShowHelpMenu] = useState(false);
  const [showCommand, setShowCommand] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [toolsTab, setToolsTab] = useState<ToolTab>('letters');
  const pwa = usePwa();
  const [showGallery, setShowGallery] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  /**
   * The preview lays the CV out at the real paper width and zooms it to fit, so its lines and
   * pages break exactly as in the PDF (a narrower page would wrap text onto more lines).
   */
  const [previewZoom, setPreviewZoom] = useState(1);
  // Pages counted from the rendered CV (null until the preview has been measured).
  const [measuredPages, setMeasuredPages] = useState<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const {
    state,
    setState,
    ready,
    saveState,
    historySize,
    undo: undoWorkspace,
    redo: redoWorkspace,
    clearHistory,
    doc,
    person,
    profile,
    cvCount,
    scope,
    scopeLocked,
    setScope,
    storage,
    storageActions,
    loadPerson,
    openCv,
    updateProfile,
    updatePerson,
    updateBasics,
    updateSummary,
    updateDoc,
    updateSection,
    updateEntry,
  } = useWorkspace({
    savePreferences: { language, level },
    onLoaded: (restored, info) => {
      if (restored.preferences?.language) setLanguage(restored.preferences.language);
      if (restored.preferences?.level) setLevel(restored.preferences.level);
      if (info.upgraded)
        setNotice(
          'Your CVs were moved to the new CV library: each person’s details are now stored once and shared by their CVs.',
        );
      else if (info.problems.length) setNotice(info.problems.join(' '));
    },
    onProblem: (message) => setNotice(message),
  });

  // A question with a few answers, shown as a dialog; resolves to the chosen value or null.
  const [choiceRequest, setChoiceRequest] = useState<ChoiceRequest | null>(null);
  const ask = useCallback(
    (title: string, message: string, choices: Choice[]) =>
      new Promise<string | null>((resolve) => setChoiceRequest({ title, message, choices, resolve })),
    [],
  );

  /**
   * Adds content read from a file or a share link as a new CV, for a new person or someone
   * already in the library. Nothing already stored is replaced.
   */
  const addCvWithContent = useCallback(
    async (content: Profile, options: { name: string; source: string; look?: Partial<CvDocument> }) => {
      const people = listPeople(state);
      const newName = content.basics.name.trim();
      const target =
        people.length === 1 && !people[0].name && person.sections.every((section) => !section.entries.length)
          ? people[0].id
          : await ask(
              'Who is this CV for?',
              `${options.source} was read. It is added as a new CV, so nothing you already have is changed.`,
              [
                {
                  label: newName ? `New person: ${newName}` : 'A new person',
                  description: 'Their details are kept separately from everyone else’s.',
                  value: '__new__',
                  primary: true,
                },
                ...people.map((item) => ({
                  label: `A new CV for ${personLabel(item)}`,
                  description: 'Uses the imported details for this CV only.',
                  value: item.id,
                })),
              ],
            );
      if (!target) return false;
      if (target === '__new__') {
        const added = personFromProfile(content);
        const cv = { ...createCv(added.id, options.name), ...options.look };
        setState((previous) => ({
          ...previous,
          people: [...previous.people, added],
          documents: [...previous.documents, cv],
          activeDocId: cv.id,
        }));
        return true;
      }
      if (!(await loadPerson(target))) return false;
      setState((previous) => {
        const owner = getPerson(previous, target);
        if (!owner) return previous;
        const emptyOwner =
          !owner.basics.name.trim() && owner.sections.every((section) => !section.entries.length);
        if (emptyOwner) {
          // Filling an empty person (for example on first use): the details become theirs.
          const filled = { ...personFromProfile(content), id: owner.id, createdAt: owner.createdAt };
          const cv = { ...createCv(owner.id, options.name), ...options.look };
          return {
            ...previous,
            people: previous.people.map((item) => (item.id === owner.id ? filled : item)),
            documents: [
              ...previous.documents.filter(
                (item) => !(item.personId === owner.id && item.name === 'My first CV' && !item.targetPost),
              ),
              cv,
            ],
            activeDocId: cv.id,
          };
        }
        const base = { ...createCv(owner.id, options.name), ...options.look };
        const result = cvFromContent(owner, content, base, options.name);
        return {
          ...previous,
          people: previous.people.map((item) => (item.id === owner.id ? result.person : item)),
          documents: [...previous.documents, result.cv],
          activeDocId: result.cv.id,
        };
      });
      return true;
    },
    [ask, loadPerson, person.sections, setState, state],
  );

  // A new version installed in the background: offer to switch, never force it mid-edit.
  useEffect(() => {
    if (!pwa.updateReady) return;
    const message = 'A new version of CV Builder is ready. Your work is saved.';
    setNotice(message);
    setNoticeAction({ notice: message, label: 'Update now', run: applyUpdate });
  }, [pwa.updateReady]);

  /** Gives the open CV a library design; only the look changes, never the content. */
  const applyDesign = useCallback(
    (preset: DesignPreset) => {
      const design = structuredClone(preset.spec);
      updateDoc({ templateId: 'design', design, designId: preset.id, theme: themeFromSpec(design) });
      setShowGallery(false);
      setPage('builder');
      setBuilderView('page');
      setNotice(`“${preset.name}” applied. Change colours, fonts, sizes and shapes on the right.`);
    },
    [updateDoc],
  );

  const undo = useCallback(() => {
    if (undoWorkspace()) setNotice('Undid the last workspace change.');
  }, [undoWorkspace]);
  const redo = useCallback(() => {
    if (redoWorkspace()) setNotice('Redid the last workspace change.');
  }, [redoWorkspace]);

  // Text copied from an old Bijoy (SutonnyMJ) document pastes as Latin letters ("Avwg").
  // Convert it to Unicode Bangla on paste; insertText keeps the browser's own undo working.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editable =
        target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);
      const text = event.clipboardData?.getData('text/plain') || '';
      if (!editable) return;
      if (!looksLikeBijoy(text)) {
        // Short text such as a name can look like Bijoy without being sure: paste it as it is
        // and offer a one-click conversion instead of guessing.
        const field = target as HTMLInputElement | HTMLTextAreaElement;
        if (target.isContentEditable || !mightBeBijoy(text) || field.selectionStart === null) return;
        const start = field.selectionStart;
        const message = 'This pasted text may be Bangla typed with a Bijoy font (such as SutonnyMJ).';
        setNotice(message);
        setNoticeAction({
          notice: message,
          label: 'Convert to Bangla',
          run: () => {
            field.focus();
            // Re-find the pasted text in case the field was edited since.
            const at =
              field.value.slice(start, start + text.length) === text ? start : field.value.lastIndexOf(text);
            if (at < 0) return;
            field.setSelectionRange(at, at + text.length);
            const converted = bijoyToUnicode(text);
            document.execCommand('insertText', false, converted);
            setNotice(`Converted to standard Bangla. Check the spelling.${unconvertedNote(converted)}`);
          },
        });
        return;
      }
      event.preventDefault();
      const converted = bijoyToUnicode(text);
      document.execCommand('insertText', false, converted);
      setNotice(
        `Bijoy (SutonnyMJ) text was converted to standard Bangla as you pasted it. Check the spelling.${unconvertedNote(converted)}`,
      );
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  // A CV shared in the page URL is offered for import once the saved workspace has loaded.
  useEffect(() => {
    if (!ready || !hasSharedCvInLocation()) return;
    readSharedCvFromLocation()
      .then(async (shared) => {
        if (!shared) return;
        const { id: _id, personId: _person, name: _name, ...look } = shared.document;
        const added = await addCvWithContent(shared.profile, {
          name: `Shared - ${shared.document.name || 'CV'}`,
          source: 'A CV shared with you in this link',
          look,
        });
        if (!added) return;
        setPage('builder');
        setBuilderView('page');
        setNotice('Shared CV added as a new CV. Review it before using or exporting.');
      })
      .catch((error: unknown) =>
        setNotice(
          explain(
            error,
            'The shared CV could not be opened',
            'Ask the sender for a new link or a backup file.',
          ),
        ),
      )
      .finally(clearSharedCvFromLocation);
    // Runs once when the library is ready; later state changes must not re-import the link.
  }, [ready]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(
        target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable),
      );
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShowCommand(true);
        return;
      }
      if (event.key === '?' && !typing) {
        event.preventDefault();
        setShowShortcuts(true);
        return;
      }
      // Inside text fields, leave Ctrl+Z to the browser so it undoes typing in that field.
      if (typing) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((event.ctrlKey || event.metaKey) && (key === 'y' || (key === 'z' && event.shiftKey))) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  // Two open tabs each autosave their own copy, so the last one to save silently wins.
  useEffect(() => {
    if (!('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel('cv-studio-tabs');
    channel.onmessage = (event: MessageEvent<string>) => {
      if (event.data === 'hello') channel.postMessage('here');
      setNotice(
        'CV Builder is open in another tab or window. Close all but one, or changes in one may overwrite the other.',
      );
    };
    channel.postMessage('hello');
    return () => channel.close();
  }, []);

  const purpose = useMemo(() => getPurpose(doc.purposeId), [doc.purposeId]);
  const completeness = useMemo(() => calculateCompleteness(profile), [profile]);
  const issues = useMemo(() => checkCv(profile, doc), [profile, doc]);
  const estimatedPages = useMemo(
    () => estimateCVPages(profile, doc.purposeId, doc.theme.spacing, doc),
    [profile, doc],
  );
  // Measured from the rendered CV when the preview is shown; estimated otherwise.
  const pages = measuredPages ?? estimatedPages;
  // Every t() call below reads the current language, so it is set before anything renders.
  setUiLanguage(language);
  const translated = useCallback(
    (label: string) => (language === 'bn' ? BN[label] || label : label),
    [language],
  );

  const addEntry = useCallback(
    (sectionId: string) => {
      updateProfile((profile) => ({
        ...profile,
        sections: profile.sections.map((section) =>
          section.id === sectionId ? { ...section, entries: [...section.entries, emptyEntry()] } : section,
        ),
      }));
      setExpandedSection(sectionId);
      setSelectedSection(sectionId);
    },
    [updateProfile],
  );

  const removeEntry = useCallback(
    (sectionId: string, entryId: string) => {
      updateProfile((profile) => ({
        ...profile,
        sections: profile.sections.map((section) =>
          section.id === sectionId
            ? { ...section, entries: section.entries.filter((entry) => entry.id !== entryId) }
            : section,
        ),
      }));
    },
    [updateProfile],
  );

  const addSection = useCallback(
    (type: SectionType, title?: string) => {
      // Tables and picture groups can repeat; other section types appear once and are re-shown.
      const existing = CONTENT_SECTION_TYPES.includes(type)
        ? undefined
        : profile.sections.find((section) => section.type === type);
      if (existing) {
        updateSection(existing.id, { hidden: false, title: title || existing.title });
        setExpandedSection(existing.id);
        setSelectedSection(existing.id);
        return;
      }
      const section = createSection(type, title);
      updateProfile((profile) => ({ ...profile, sections: [...profile.sections, section] }));
      setExpandedSection(section.id);
      setSelectedSection(section.id);
    },
    [profile.sections, updateProfile, updateSection],
  );

  const deleteSection = useCallback(
    (sectionId: string) => {
      updateProfile((profile) => ({
        ...profile,
        sections: profile.sections.filter((section) => section.id !== sectionId),
      }));
      setExpandedSection('');
      setSelectedSection('');
    },
    [updateProfile],
  );

  const reorderSections = useCallback(
    (sectionId: string, direction: -1 | 1) => {
      updateProfile((profile) => {
        const index = profile.sections.findIndex((section) => section.id === sectionId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= profile.sections.length) return profile;
        const sections = [...profile.sections];
        [sections[index], sections[target]] = [sections[target], sections[index]];
        return { ...profile, sections };
      });
    },
    [updateProfile],
  );

  // Depends on openCv: a version made before the library loaded would find no CVs at all.
  const selectDocument = useCallback(
    async (id: string) => {
      if (!(await openCv(id))) return;
      setPage('builder');
      setBuilderView('page');
    },
    [openCv],
  );

  /** A new CV: for the person of the open CV, someone else in the library, or a new person. */
  const newDocument = useCallback(async () => {
    const people = listPeople(state);
    const target =
      people.length <= 1 && person.basics.name.trim() === ''
        ? person.id
        : await ask('Who is the new CV for?', 'A person’s details are shared by all of their CVs.', [
            ...people.map((item, index) => ({
              label: personLabel(item),
              description:
                index === 0
                  ? 'Starts with their saved details; change anything for this CV only.'
                  : undefined,
              value: item.id,
              primary: item.id === person.id,
            })),
            {
              label: 'Someone new',
              description: 'Starts blank, kept separate from everyone else.',
              value: '__new__',
            },
          ]);
    if (!target) return;
    if (target !== '__new__' && !(await loadPerson(target))) return;
    setState((previous) => {
      if (target === '__new__') {
        const added = personFromProfile(createBlankProfile());
        const cv = createCv(added.id, 'Untitled CV');
        return {
          ...previous,
          people: [...previous.people, added],
          documents: [...previous.documents, cv],
          activeDocId: cv.id,
        };
      }
      const cv = createCv(target, 'Untitled CV');
      return { ...previous, documents: [...previous.documents, cv], activeDocId: cv.id };
    });
    setPage('builder');
    setBuilderView('form');
    setMode('quick');
    setNotice(
      target === '__new__'
        ? 'New person and CV created.'
        : 'New CV created from the saved details. Changes you make here can stay in this CV only.',
    );
  }, [ask, loadPerson, person, setState, state]);

  /** Copies the open CV (same person, same wording and design) and opens the copy. */
  const copyCurrentCv = useCallback(
    (name: string, change: (copy: CvDocument) => CvDocument = (copy) => copy) => {
      setState((previous) => {
        const source = previous.documents.find((item) => item.id === previous.activeDocId);
        const owner = source && getPerson(previous, source.personId);
        if (!source || !owner) return previous;
        const result = duplicateCv(owner, source, name);
        const cv = change(result.cv);
        return {
          ...previous,
          people: previous.people.map((item) => (item.id === owner.id ? result.person : item)),
          documents: [...previous.documents, cv],
          activeDocId: cv.id,
        };
      });
    },
    [setState],
  );

  const duplicateDocument = useCallback(() => {
    copyCurrentCv(`${doc.name} - copy`);
    setNotice('A new version was created from this CV.');
  }, [copyCurrentCv, doc.name]);

  const tailorCurrentDocument = useCallback(() => {
    if (doc.targetPost.trim().length < 30) {
      setNotice('Paste a job or scholarship description first.');
      return;
    }
    const keywords = matchJobPost(profile, doc.purposeId, doc.targetPost, doc).keywords;
    const score = (value: string) =>
      keywords.reduce((total, keyword) => total + (containsKeyword(value, keyword) ? 1 : 0), 0);
    const sections = getOrderedSections(profile, doc.purposeId);
    const sectionOrder = [...sections]
      .sort((a, b) => {
        const aText = a.entries
          .map((entry) =>
            plainText([entry.title, entry.org, entry.description, entry.bullets.join(' ')].join(' ')),
          )
          .join(' ');
        const bText = b.entries
          .map((entry) =>
            plainText([entry.title, entry.org, entry.description, entry.bullets.join(' ')].join(' ')),
          )
          .join(' ');
        return score(bText) - score(aText);
      })
      .map((section) => section.id);
    const entryOrder = profile.sections
      .flatMap((section) =>
        section.entries.map((entry) => ({
          entry,
          text: [
            entry.title,
            entry.org,
            plainText(entry.description),
            plainText(entry.bullets.join(' ')),
            entry.tags.join(' '),
          ].join(' '),
        })),
      )
      .sort((a, b) => score(b.text) - score(a.text))
      .map(({ entry }) => entry.id);
    copyCurrentCv(`${doc.name} - tailored`, (copy) => ({
      ...copy,
      sectionOrder,
      entryOrder,
      targetKeywords: keywords,
    }));
    setPage('builder');
    setBuilderView('page');
    setNotice(
      'Created a separate tailored CV version. Matching entries and sections are prioritised; no facts were added. Review the content and save a checkpoint if needed.',
    );
  }, [doc, profile, copyCurrentCv]);

  const setModeAndGo = (nextMode: Mode) => {
    setMode(nextMode);
    setPage('builder');
    setEasyStep(0);
    if (nextMode === 'quick') setBuilderView('form');
    if (nextMode === 'restyle') setBuilderView('page');
    if (nextMode === 'blank') {
      updateDoc({ templateId: 'custom', designElements: [] });
      setBuilderView('designer');
    }
    if (nextMode === 'use-look') {
      setBuilderView('form');
      window.setTimeout(() => fileInputRef.current?.click(), 100);
    }
    if (nextMode === 'continue') setBuilderView('page');
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setNotice('This file is larger than 25 MB. Please choose a smaller file or export the CV again.');
      return;
    }
    try {
      const importingLook = mode === 'use-look';
      const imageStyle =
        importingLook && file.type.startsWith('image/') ? await detectImageStyle(file) : undefined;
      const result = await readCVFile(file);
      if (result.state) {
        const problem = projectFileProblem(result.state);
        if (problem) throw new Error(problem);
        const imported = normalizeState(result.state);
        if (!imported)
          throw new Error(
            'This backup file is incomplete, so it was not opened. Try another backup file; nothing in your library was changed.',
          );
        const people = imported.people.length;
        const cvs = imported.documents.length;
        if (
          !window.confirm(
            `Add ${people} ${people === 1 ? 'person' : 'people'} and ${cvs} CV${cvs === 1 ? '' : 's'} from "${file.name}" to your library? Nothing you already have is changed.`,
          )
        )
          return;
        let firstCv: string | undefined;
        setState((previous) => {
          const merged = mergeLibrary(previous, imported);
          firstCv = merged.firstCvId;
          return { ...merged.state, activeDocId: merged.firstCvId ?? previous.activeDocId };
        });
        setPage('builder');
        setBuilderView('page');
        setNotice(
          firstCv === undefined
            ? 'Project added to your library.'
            : 'Project added to your library and opened.',
        );
      } else if (result.profile) {
        // The look of the imported file, used for the new CV in "Use this look".
        const look: Partial<CvDocument> | undefined = !importingLook
          ? undefined
          : imageStyle
            ? {
                templateId: imageStyle.templateId,
                pageSize: imageStyle.pageSize,
                theme: { ...doc.theme, primary: imageStyle.primary, accent: imageStyle.accent },
              }
            : result.layout
              ? { templateId: result.layout.templateId, pageSize: result.layout.pageSize }
              : file.name.toLowerCase().endsWith('.docx')
                ? { templateId: 'ats-classic', pageSize: 'A4' }
                : undefined;
        // Show what was found so it can be corrected before it is added.
        const reviewed = await new Promise<Profile | null>((resolve) =>
          setImportReview({ profile: result.profile!, fileName: `“${file.name}”`, resolve }),
        );
        if (!reviewed) return;
        const added = await addCvWithContent(reviewed, {
          name: file.name.replace(/\.[^.]+$/, '') || 'Imported CV',
          source: `“${file.name}”`,
          look,
        });
        if (!added) return;
        setPage('builder');
        setBuilderView(importingLook ? 'page' : 'form');
        setMode(importingLook ? 'restyle' : 'quick');
        setNotice(
          importingLook
            ? `${result.note || 'CV imported.'} ${imageStyle ? 'Image colours and broad layout were approximated locally.' : result.layout ? `Layout confidence: ${Math.round(result.layout.confidence * 100)}%.` : 'Word text was imported, but exact page styling could not be recovered.'}`
            : result.note || 'CV imported. Review all fields before exporting.',
        );
      } else {
        setNotice(result.note || 'The file could not be imported.');
      }
    } catch (error) {
      setNotice(
        explain(
          error,
          'This file could not be opened',
          'Try a CV saved as PDF, Word (.docx), a picture, or a CV Builder backup (.cvstudio.json).',
        ),
      );
    }
  };

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('Please choose a JPG, PNG or WebP image.');
      return;
    }
    try {
      updateBasics('photoDataUrl', await resizeImageToDataUrl(file));
    } catch {
      setNotice(
        'This photo could not be read. Choose a JPG or PNG picture (a phone photo or a scan works); HEIC photos from iPhones must be converted first.',
      );
    }
  };

  /**
   * Adds only the starter-pack skills and duties the user ticked as true. Choosing the same pack
   * again replaces its earlier entries instead of adding duplicates.
   */
  const addJobPack = useCallback(
    (packId: string, skills: string[], duties: string[]) => {
      const pack = JOB_PACKS.find((item) => item.id === packId);
      if (!pack) return;
      updateProfile((profile) => {
        let sections = profile.sections.map((section) => ({
          ...section,
          entries: section.entries.filter((entry) => !entry.tags.includes(pack.id)),
        }));
        const ensure = (type: 'skills' | 'experience', title: string) => {
          const existing = sections.find((section) => section.type === type);
          if (existing) return existing.id;
          const created = createSection(type, title);
          sections = [...sections, created];
          return created.id;
        };
        const add = (sectionId: string, entry: CVEntry) => {
          sections = sections.map((section) =>
            section.id === sectionId ? { ...section, entries: [...section.entries, entry] } : section,
          );
        };
        if (skills.length)
          add(ensure('skills', 'Skills'), {
            ...emptyEntry(),
            title: 'Practical skills',
            description: skills.join(', '),
            tags: [pack.id],
            relevance: 'job',
          });
        if (duties.length)
          add(ensure('experience', 'Experience'), {
            ...emptyEntry(),
            title: pack.title,
            bullets: duties,
            tags: [pack.id],
            relevance: 'job',
          });
        return { ...profile, sections };
      });
      setNotice(
        skills.length || duties.length
          ? 'Added what you ticked. Add where and when you did it in the form.'
          : 'Nothing was added from the starter examples.',
      );
    },
    [updateProfile],
  );

  const startVoice = (onText: (value: string) => void) => {
    type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };
    type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
    type Recognition = {
      lang: string;
      interimResults: boolean;
      onresult: ((event: RecognitionEvent) => void) | null;
      onerror: (() => void) | null;
      start: () => void;
    };
    type RecognitionConstructor = new () => Recognition;
    const speechWindow = window as Window & {
      SpeechRecognition?: RecognitionConstructor;
      webkitSpeechRecognition?: RecognitionConstructor;
    };
    const RecognitionApi = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (isDesktop()) {
      // The browser voice service is not available in the Windows app; Windows has its own.
      setNotice('For voice typing in the Windows app, click in the box and press the Windows key + H.');
      return;
    }
    if (!RecognitionApi) {
      setNotice('Voice typing is not supported in this browser. Try the microphone on your phone keyboard.');
      return;
    }
    const recognition = new RecognitionApi();
    recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => onText(event.results[0]?.[0]?.transcript || '');
    recognition.onerror = () => setNotice('Voice input did not work. You can type instead.');
    recognition.start();
  };

  const listen = (text: string) => {
    if (!('speechSynthesis' in window)) {
      setNotice('This browser cannot read text aloud. Use Chrome or Edge, or the CV Builder app.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  /** The example CV is a separate example person, so it never mixes with anyone's real details. */
  const showExample = () => {
    const example = personFromProfile(createDemoProfile());
    const cv = createCv(example.id, 'Example CV');
    setState((previous) => ({
      ...previous,
      people: [...previous.people, example],
      documents: [...previous.documents, cv],
      activeDocId: cv.id,
    }));
    setPage('builder');
    setBuilderView('page');
    setNotice(
      'This is an example person and CV, kept apart from your own. Delete it any time under People & data.',
    );
  };

  /**
   * Last check before a CV leaves the app: example content, a missing name or a mistyped email
   * are easy to miss and costly once sent. The user can still continue.
   */
  const confirmReadyToExport = () => {
    const problems = issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message);
    return (
      !problems.length ||
      window.confirm(`Before you download:\n\n- ${problems.join('\n- ')}\n\nDownload anyway?`)
    );
  };

  /** Takes the user to the field or section an issue is about. */
  const fixIssue = (issue: CvIssue) => {
    if (!issue.fix) return;
    setPage('builder');
    setMode('quick');
    if (level === 'easy') setLevel('standard');
    setBuilderView('form');
    if ('field' in issue.fix) {
      const id = `field-${issue.fix.field}`;
      window.setTimeout(() => {
        const element = document.getElementById(id);
        element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        element?.focus();
        if (!element && issue.fix && 'field' in issue.fix && issue.fix.field === 'photoDataUrl')
          photoInputRef.current?.click();
      }, 60);
      return;
    }
    const type = issue.fix.section;
    const existing = profile.sections.find((section) => section.type === type);
    if (existing) {
      setShowAllSections(true);
      setExpandedSection(existing.id);
      setSelectedSection(existing.id);
    } else addSection(type);
  };

  const exportPDF = () => {
    if (!confirmReadyToExport()) return;
    setPage('builder');
    setBuilderView('page');
    const savePdf = desktop()?.savePdf;
    // The Windows app saves a PDF file directly; browsers use their print dialog ("Save as PDF").
    if (savePdf) {
      window.setTimeout(() => {
        void savePdf(`${slugify(profile.basics.name || doc.name)}_CV.pdf`)
          .then((saved) => saved && setNotice('PDF saved.'))
          .catch(() => setNotice('The PDF could not be saved. Try again, or use Print.'));
      }, 300);
      return;
    }
    window.setTimeout(() => window.print(), 80);
  };

  /** A backup of the whole library: every person, CV, image, application and version. */
  const exportProject = async () => {
    try {
      const everything = await storageActions.everything();
      downloadJSON(
        createProjectSnapshot(everything),
        `cv-studio-backup-${new Date().toISOString().slice(0, 10)}.cvstudio.json`,
      );
      setNotice(
        'Backup downloaded. Keep it somewhere safe; open it on another device to bring everything across.',
      );
    } catch (error) {
      setNotice(
        explain(
          error,
          'The backup file could not be made',
          'Your CVs are still saved. Free some space on the computer and try again.',
        ),
      );
    }
  };

  const exportWord = async () => {
    if (!confirmReadyToExport()) return;
    try {
      await exportDocx(
        profile,
        doc.purposeId,
        doc.pageSize,
        `${slugify(profile.basics.name || doc.name)}_CV.docx`,
        doc,
      );
      setNotice('Word file downloaded. It opens in Microsoft Word, LibreOffice or Google Docs for editing.');
    } catch (error) {
      setNotice(
        explain(
          error,
          'The Word file could not be made',
          'Try again. If it keeps failing, use Download PDF, which shows exactly what you see.',
        ),
      );
    }
  };

  /**
   * Windows app: install a version from a downloaded CV-Builder-Setup-<version>.exe. Unsaved
   * changes are written and a backup is made first; the installer replaces only the program, so
   * people, CVs, backups and settings stay exactly as they are.
   */
  const installFromFile = async () => {
    const app = desktop();
    if (!app?.chooseInstaller || !app.runInstaller) return;
    const picked = await app.chooseInstaller();
    if (!picked) return;
    if ('error' in picked) {
      // Shown on top of Settings, where the notice bar would be hidden.
      const again = await ask('This file cannot be installed', picked.error, [
        { label: 'Choose another file', value: 'again', primary: true },
        { label: 'Close', value: 'close' },
      ]);
      if (again === 'again') void installFromFile();
      return;
    }
    const what = picked.version
      ? picked.same
        ? `Reinstall version ${picked.version}`
        : `Update from ${picked.current} to ${picked.version}`
      : `Install ${picked.fileName}`;
    const choice = await ask(
      what,
      'CV Builder saves your work and makes a backup, then closes, installs the new version and opens again by itself. Your people, CVs, designs, backups and settings are kept exactly as they are.',
      [
        { label: 'Install now', value: 'go', primary: true, description: 'Takes about a minute.' },
        { label: 'Not now', value: 'cancel' },
      ],
    );
    if (choice !== 'go') return;
    setShowSettings(false);
    setNotice('Saving and backing up before installing…');
    try {
      await storageActions.backupBeforeUpdate();
    } catch (error) {
      const proceed = await ask(
        'The backup could not be made',
        explain(
          error,
          'The backup before installing did not work',
          'Your CVs are still saved. You can install anyway, or cancel and try again.',
        ),
        [
          { label: 'Cancel', value: 'cancel', primary: true },
          { label: 'Install anyway', value: 'go' },
        ],
      );
      if (proceed !== 'go') return;
    }
    if (!(await app.runInstaller()))
      setNotice(
        'The installer file could not be found any more. Choose it again under Settings → Install update from file.',
      );
  };

  const resetToBlank = () => {
    if (
      !window.confirm(
        `Clear all of ${personLabel({ name: person.basics.name })}’s details and start blank? Their CVs keep their designs.`,
      )
    )
      return;
    const blank = createBlankProfile();
    updatePerson(person.id, (current) => ({ ...current, ...blank, id: current.id, isDemo: false }));
    setNotice('Blank details ready. The CVs and their design settings are still here.');
  };

  const clearAll = async () => {
    if (
      !window.confirm(
        `Delete everything in your CV library (${storage.label}): every person, CV, image, application and version? Save a backup first if you need one.`,
      )
    )
      return;
    // Backups are what protect against mistakes, so deleting them is a separate choice.
    const withBackups = window.confirm(
      'Also delete the automatic backups? Choose OK on a shared computer so nothing is left behind. Choose Cancel to keep them, so everything can still be restored later.',
    );
    try {
      await storageActions.clearEverything({ withBackups });
      // Otherwise Undo would bring the cleared CVs back, which matters on shared computers.
      clearHistory();
      setNotice('Your CV library was cleared. A blank workspace is ready.');
    } catch (error) {
      setNotice(
        explain(
          error,
          'The library could not be cleared completely',
          'Close other CV Builder windows or tabs, then try again. Nothing else was changed.',
        ),
      );
    }
  };

  useEffect(() => {
    const host = previewRef.current;
    if (!host) return;
    const update = () => {
      const width = host.clientWidth;
      if (width > 0)
        setPreviewZoom(Math.min(1, Math.floor((width / PAPER_WIDTH_PX[doc.pageSize]) * 1000) / 1000));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    return () => observer.disconnect();
  }, [doc.pageSize, page, builderView]);

  // ---- first-time tips ----
  const tourKey: TourKey =
    page === 'builder'
      ? builderView === 'designer'
        ? 'designer'
        : builderView === 'page'
          ? 'builder-page'
          : level === 'easy' && mode === 'quick'
            ? 'easy'
            : 'builder-form'
      : page === 'designer'
        ? 'designer'
        : page === 'help'
          ? 'home'
          : page;
  const modalOpen = showSettings || showGallery || showCommand || Boolean(choiceRequest);
  useEffect(() => {
    if (!ready || modalOpen || activeTour || page === 'help' || tipsOff() || tourSeen(tourKey)) return;
    // Let the page draw first so the parts to highlight exist.
    const timer = window.setTimeout(() => setActiveTour(tourKey), 700);
    return () => window.clearTimeout(timer);
  }, [ready, tourKey, modalOpen, activeTour, page]);

  const navItems: { id: Page; label: string; icon: IconName }[] = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'builder', label: 'My CVs', icon: 'file' },
    { id: 'match', label: 'Job match', icon: 'target' },
    { id: 'resources', label: 'Resources', icon: 'compass' },
    { id: 'applications', label: 'Applications', icon: 'briefcase' },
    { id: 'tools', label: 'More tools', icon: 'plus' },
    { id: 'people', label: 'People & data', icon: 'people' },
  ];

  // Editing before the saved workspace has loaded would be overwritten by the load.
  if (storage.status === 'needs-permission')
    return (
      <div className="startup-screen">
        <div className="panel-card">
          <h1>{t('Open your CV library')}</h1>
          <p>
            Your CVs are saved in the folder <strong>{storage.label}</strong> on this computer. For your
            privacy the browser asks again before CV Builder may use it.
          </p>
          <div className="tool-button-row">
            <button className="button button-primary" onClick={() => void storageActions.reconnect()}>
              Allow access to “{storage.label}”
            </button>
            <button className="button button-light" onClick={() => void storageActions.useBrowserInstead()}>
              {t('Use the copy in this browser')}
            </button>
          </div>
          <p className="mini-help">
            If the folder was moved or deleted, choose “Use the copy in this browser” and pick the folder
            again under People &amp; data.
          </p>
        </div>
      </div>
    );
  if (storage.status === 'error')
    return (
      <div className="startup-screen">
        <div className="panel-card">
          <h1>{t('Your CV library could not be opened')}</h1>
          <p>{storage.error}</p>
          <div className="tool-button-row">
            <button className="button button-primary" onClick={() => void storageActions.reload()}>
              {t('Try again')}
            </button>
            <button className="button button-light" onClick={() => void storageActions.useBrowserInstead()}>
              {t('Open the copy in this browser')}
            </button>
          </div>
        </div>
      </div>
    );
  // Editing before the library has loaded would be overwritten by the load.
  if (!ready) return <div className="lazy-loading">{t('Opening your CVs…')}</div>;

  return (
    <div
      className={`app-shell level-${level} ${state.preferences?.highContrast ? 'high-contrast' : ''} ${state.preferences?.easyRead ? 'easy-read' : ''} text-${state.preferences?.textScale || 'normal'}`}
      dir={state.preferences?.rtl ? 'rtl' : 'ltr'}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md,.json,.cvstudio.json,.zip,.xml,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff"
        className="visually-hidden"
        onChange={handleFile}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="visually-hidden"
        onChange={handlePhoto}
      />
      <aside className="sidebar no-print">
        <button className="brand" onClick={() => setPage('home')} aria-label={t('CV Builder home')}>
          <img className="brand-mark" src={logoUrl} alt="" />
          <span>
            <strong>cv builder</strong>
            <small>{t('Make your next move')}</small>
          </span>
        </button>
        <div className="side-label">{t('WORKSPACE')}</div>
        <nav className="main-nav" aria-label={t('Main navigation')}>
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id || (item.id === 'builder' && page === 'designer') ? 'active' : ''}`}
              onClick={() => {
                setPage(item.id);
                if (item.id === 'builder') setBuilderView('page');
              }}
            >
              <span className="nav-symbol">
                <Icon name={item.icon} />
              </span>
              <span>{translated(item.label)}</span>
              {item.id === 'builder' && <span className="nav-count">{listCvs(state).length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        {!pwa.installed && (pwa.canInstall || pwa.iosHint || onWindowsWeb) && (
          <div className="install-card">
            <strong>{t('Install CV Builder')}</strong>
            {pwa.canInstall ? (
              <>
                <p>{t('Opens like an app and works without internet. Nothing else to install.')}</p>
                <button
                  className="button button-primary button-block"
                  onClick={() =>
                    void installApp().then((done) => {
                      if (done)
                        setNotice(
                          'CV Builder is installed. Open it from your desktop, Start menu or home screen.',
                        );
                    })
                  }
                >
                  {t('Install app')}
                </button>
              </>
            ) : pwa.iosHint ? (
              <p>
                On iPhone or iPad: tap the Share button in Safari, then <b>{t('Add to Home Screen')}</b>. It
                then works without internet.
              </p>
            ) : null}
            {onWindowsWeb && (
              <a
                className="welcome-link install-download"
                href={WINDOWS_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
              >
                {t('Or download the Windows installer (.exe)')}
              </a>
            )}
          </div>
        )}
        <div className="privacy-card">
          <div className="privacy-icon">
            <Icon name="lock" size={16} />
          </div>
          <strong>{t('Private by design')}</strong>
          <p>{translated('Your CV stays on your device.')}</p>
          <span className="privacy-status">
            <i /> {pwa.offlineReady ? t('Works offline') : t('Local saving is on')}
          </span>
        </div>
        <button
          className={`nav-item muted-nav${page === 'help' ? ' active' : ''}`}
          onClick={() => setPage('help')}
        >
          <span className="nav-symbol">
            <Icon name="book" />
          </span>
          <span>{t('Help & guide')}</span>
        </button>
        <button className="nav-item muted-nav" onClick={() => setShowSettings(true)}>
          <span className="nav-symbol">
            <Icon name="settings" />
          </span>
          <span>{translated('Settings & data')}</span>
        </button>
        <div className="sidebar-footer">
          <span className="status-dot" />{' '}
          {saveState === 'saving'
            ? t('Saving changes...')
            : saveState === 'error'
              ? t('Local save issue')
              : t('All changes saved')}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar no-print">
          <div className="breadcrumb">
            <span>{translated('Workspace')}</span>
            <span className="crumb-divider">/</span>
            <strong>
              {page === 'home'
                ? translated('Overview')
                : page === 'builder' || page === 'designer'
                  ? doc.name
                  : page === 'match'
                    ? translated('Job match')
                    : page === 'resources'
                      ? translated('Opportunities')
                      : page === 'applications'
                        ? translated('Applications')
                        : page === 'people'
                          ? translated('People & data')
                          : page === 'help'
                            ? t('User guide')
                            : translated('More tools')}
            </strong>
          </div>
          <div className="top-actions">
            <div className="help-menu-wrap">
              <button
                data-tour="help"
                className="button button-small button-light help-trigger"
                onClick={() => setShowHelpMenu((open) => !open)}
                aria-expanded={showHelpMenu}
                title={t('Help: tips for this page and the user guide')}
              >
                <Icon name="help" /> <span>{t('Help')}</span>
              </button>
              {showHelpMenu && (
                <div className="help-menu" role="menu" onMouseLeave={() => setShowHelpMenu(false)}>
                  <button
                    role="menuitem"
                    disabled={!TOURS[tourKey]?.length}
                    onClick={() => {
                      setShowHelpMenu(false);
                      setActiveTour(tourKey);
                    }}
                  >
                    <strong>{t('Tips for this page')}</strong>
                    <span>{t('A short tour of what is on this screen')}</span>
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setShowHelpMenu(false);
                      setPage('help');
                    }}
                  >
                    <strong>{t('User guide')}</strong>
                    <span>{t('Step-by-step help for everything in CV Builder')}</span>
                  </button>
                </div>
              )}
            </div>
            <button
              className="button button-small button-light command-trigger"
              onClick={() => setShowCommand(true)}
              title={t('Command search (Ctrl+K)')}
            >
              ⌘ K
            </button>
            <button
              className="button button-small button-light"
              onClick={undo}
              disabled={!historySize.undo}
              title={t('Undo (Ctrl+Z)')}
            >
              ↶
            </button>
            <button
              className="button button-small button-light"
              onClick={redo}
              disabled={!historySize.redo}
              title={t('Redo (Ctrl+Y)')}
            >
              ↷
            </button>
            <div className="save-indicator">
              <span className={saveState === 'error' ? 'save-dot error' : 'save-dot'} />
              {saveState === 'saving'
                ? t('Saving')
                : saveState === 'error'
                  ? t('Save issue')
                  : t('Saved locally')}
            </div>
            <label className="language-select">
              <span className="language-globe">A</span>
              <select
                aria-label={t('Interface language')}
                value={language}
                onChange={(event) => setLanguage(event.target.value as 'en' | 'bn')}
              >
                <option value="en">{t('English')}</option>
                <option value="bn">{t('Bangla')}</option>
              </select>
            </label>
            <button
              className="avatar-button"
              onClick={() => setShowSettings(true)}
              aria-label={t('Settings')}
            >
              {profile.basics.name.trim().slice(0, 1).toUpperCase() || 'U'}
            </button>
          </div>
        </header>

        {notice && (
          <div className="notice no-print" role="status">
            <span>{notice}</span>
            {noticeAction?.notice === notice && (
              <button className="notice-action" onClick={noticeAction.run}>
                {noticeAction.label}
              </button>
            )}
            <button onClick={() => setNotice('')} aria-label={t('Dismiss notification')}>
              x
            </button>
          </div>
        )}

        {page === 'home' && (
          <HomePage
            state={state}
            completeness={completeness}
            level={level}
            setLevel={setLevel}
            onStart={setModeAndGo}
            onSelectDoc={selectDocument}
            onNew={newDocument}
            onOpen={() => fileInputRef.current?.click()}
            onPage={setPage}
            onShowExample={showExample}
            translated={translated}
          />
        )}

        {page === 'builder' && (
          <div className="workspace-page builder-page">
            <div className="page-heading no-print">
              <div>
                <div className="eyebrow">{t('YOUR WORKSPACE / CV EDITOR')}</div>
                <h1>{doc.name}</h1>
                {listPeople(state).length > 1 && (
                  <button className="person-chip" onClick={() => setPage('people')}>
                    For {personLabel({ name: person.basics.name })}
                  </button>
                )}
                <p>{t('One profile. Every application. Make it yours.')}</p>
              </div>
              <div className="heading-actions">
                <button className="button button-light" onClick={duplicateDocument}>
                  {t('Duplicate version')}
                </button>
                <button className="button button-light" onClick={() => void exportWord()}>
                  {t('Download Word')}
                </button>
                <button className="button button-primary" onClick={exportPDF}>
                  {t('Download PDF')}
                </button>
              </div>
            </div>
            <div className="editor-toolbar no-print">
              <div className="view-toggle" role="tablist" aria-label={t('Editor view')}>
                <button
                  className={builderView === 'form' ? 'selected' : ''}
                  onClick={() => setBuilderView('form')}
                >
                  {t('Form')}
                </button>
                <button
                  className={builderView === 'page' ? 'selected' : ''}
                  onClick={() => setBuilderView('page')}
                >
                  {t('Page')}
                </button>
                <button
                  className={builderView === 'designer' ? 'selected' : ''}
                  onClick={() => {
                    setBuilderView('designer');
                    setPage('builder');
                  }}
                >
                  {t('Designer')}
                </button>
              </div>
              <div className="toolbar-right">
                <span className="tiny-lock">
                  <Icon name="lock" size={13} />
                </span>
                <span>{t('Private on this device')}</span>
                <button className="button button-small button-light" onClick={exportProject}>
                  {t('Save project')}
                </button>
                <button
                  className="button button-small button-light"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t('Open file')}
                </button>
              </div>
            </div>

            {builderView !== 'designer' && (
              <ScopeBar
                personName={person.basics.name}
                cvCount={cvCount}
                scope={scope}
                locked={scopeLocked}
                setScope={setScope}
              />
            )}
            {level === 'easy' && mode === 'quick' && builderView === 'form' ? (
              <EasyWizard
                profile={profile}
                step={easyStep}
                setStep={setEasyStep}
                selectedRole={easyRole}
                setSelectedRole={setEasyRole}
                updateBasics={updateBasics}
                updateSummary={updateSummary}
                updateProfile={updateProfile}
                onAddPack={addJobPack}
                onFinish={() => {
                  setBuilderView('page');
                  setNotice('Your CV preview is ready. Review every detail before downloading.');
                }}
                listen={listen}
                startVoice={startVoice}
              />
            ) : builderView === 'form' ? (
              <div className="form-layout no-print">
                <div className="form-column">
                  <div className="panel-card profile-card">
                    <div className="panel-title-row">
                      <div>
                        <span className="step-chip">01</span>
                        <div>
                          <h2>{t('Personal details')}</h2>
                          <p>{t('The basics employers need to reach you.')}</p>
                        </div>
                      </div>
                      <button className="text-button" onClick={() => photoInputRef.current?.click()}>
                        {t('+ Add photo')}
                      </button>
                    </div>
                    <div className="profile-form-grid">
                      <div className="photo-field">
                        <button
                          className={`photo-upload ${profile.basics.photoDataUrl ? 'has-photo' : ''}`}
                          onClick={() => photoInputRef.current?.click()}
                          aria-label={t('Upload profile photo')}
                        >
                          {profile.basics.photoDataUrl ? (
                            <img src={profile.basics.photoDataUrl} alt="Profile" />
                          ) : (
                            <span>+</span>
                          )}
                        </button>
                        <small>{t('Optional photo')}</small>
                      </div>
                      <div className="field-grid">
                        <Field
                          label={t('Full name')}
                          value={profile.basics.name}
                          onChange={(value) => updateBasics('name', value)}
                          id="field-name"
                          placeholder="e.g. Samira Rahman"
                          required
                        />
                        <Field
                          label={t('Professional headline')}
                          value={profile.basics.headline}
                          onChange={(value) => updateBasics('headline', value)}
                          id="field-headline"
                          placeholder={t('e.g. Marketing graduate')}
                        />
                        <Field
                          label={t('Email address')}
                          value={profile.basics.email}
                          onChange={(value) => updateBasics('email', value)}
                          id="field-email"
                          placeholder="you@example.com"
                          type="email"
                          required
                        />
                        <Field
                          label={t('Phone number')}
                          value={profile.basics.phone}
                          onChange={(value) => updateBasics('phone', value)}
                          id="field-phone"
                          placeholder="+880 1XXX-XXXXXX"
                        />
                        <Field
                          label={t('City / location')}
                          value={profile.basics.location}
                          onChange={(value) => updateBasics('location', value)}
                          id="field-location"
                          placeholder="Dhaka, Bangladesh"
                        />
                        <Field
                          label="LinkedIn"
                          value={profile.basics.linkedin}
                          onChange={(value) => updateBasics('linkedin', value)}
                          id="field-linkedin"
                          placeholder="linkedin.com/in/you"
                        />
                        <Field
                          label={t('Portfolio / website')}
                          value={profile.basics.website}
                          onChange={(value) => updateBasics('website', value)}
                          id="field-website"
                          placeholder="yourportfolio.com"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="panel-card">
                    <div className="panel-title-row">
                      <div>
                        <span className="step-chip">02</span>
                        <div>
                          <h2>{t('Professional summary')}</h2>
                          <p>{t('A short introduction that fits the opportunity.')}</p>
                        </div>
                      </div>
                      <button
                        className="icon-button"
                        onClick={() =>
                          listen(
                            profile.summary || 'Write two or three sentences about your strengths and goals.',
                          )
                        }
                        title={t('Read aloud')}
                      >
                        {t('Listen')}
                      </button>
                    </div>
                    <RichTextField
                      id="field-summary"
                      className="summary-area"
                      label={t('Professional summary')}
                      value={profile.summary}
                      onChange={updateSummary}
                      placeholder={t(
                        'Write 2-4 lines about your strengths, experience and the value you bring.',
                      )}
                      rows={4}
                    />
                    <div className="field-footnote">
                      <span>{profile.summary.trim().split(/\s+/).filter(Boolean).length} words</span>
                      <span>{t('Tip: keep it specific and easy to scan.')}</span>
                    </div>
                  </div>

                  <div className="panel-card purpose-card">
                    <div className="panel-title-row">
                      <div>
                        <span className="step-chip">03</span>
                        <div>
                          <h2>{t('Choose your purpose')}</h2>
                          <p>{t('Your CV sections are reordered to fit your goal.')}</p>
                        </div>
                      </div>
                    </div>
                    <label className="select-field">
                      <span>{t("I'm applying for")}</span>
                      <select
                        value={doc.purposeId}
                        onChange={(event) => updateDoc({ purposeId: event.target.value as PurposeId })}
                      >
                        {PURPOSES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {t(item.label)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="purpose-note">
                      <span className="purpose-note-icon">i</span>
                      <div>
                        <strong>{purpose.pages} target</strong>
                        <p>{purpose.description}</p>
                      </div>
                      <span className={`ats-tag ats-${purpose.ats}`}>
                        {purpose.ats === 'high'
                          ? 'ATS friendly'
                          : purpose.ats === 'medium'
                            ? 'Some design risk'
                            : 'Visual format'}
                      </span>
                    </div>
                  </div>

                  <div className="panel-card sections-card">
                    <div className="panel-title-row">
                      <div>
                        <span className="step-chip">04</span>
                        <div>
                          <h2>{t('Your sections')}</h2>
                          <p>{t('Add the experience and achievements that tell your story.')}</p>
                        </div>
                      </div>
                      <span className="section-count">
                        {profile.sections.filter((section) => section.entries.length > 0).length} active
                      </span>
                    </div>
                    <div className="section-list">
                      {profile.sections
                        .filter(
                          (section) =>
                            showAllSections || section.entries.length > 0 || section.id === expandedSection,
                        )
                        .map((section) => (
                          <SectionEditor
                            key={section.id}
                            section={section}
                            expanded={expandedSection === section.id}
                            selected={selectedSection === section.id}
                            onToggle={() =>
                              setExpandedSection(expandedSection === section.id ? '' : section.id)
                            }
                            onSelect={() => setSelectedSection(section.id)}
                            onUpdate={(patch) => updateSection(section.id, patch)}
                            onUpdateEntry={(entryId, patch) => updateEntry(section.id, entryId, patch)}
                            onAdd={() => addEntry(section.id)}
                            onRemoveEntry={(entryId) => removeEntry(section.id, entryId)}
                            onDelete={() => deleteSection(section.id)}
                            onMove={(direction) => reorderSections(section.id, direction)}
                          />
                        ))}
                      {!showAllSections &&
                        !expandedSection &&
                        profile.sections.every((section) => section.entries.length === 0) && (
                          <div className="empty-inline">
                            <strong>{t('No sections yet')}</strong>
                            <span>
                              {t('Add education, work, skills or a project to start filling your CV.')}
                            </span>
                          </div>
                        )}
                    </div>
                    <div className="section-actions">
                      <button
                        className="button button-light"
                        onClick={() => setShowAllSections(!showAllSections)}
                      >
                        {showAllSections ? 'Show active sections' : 'Browse all sections'}
                      </button>
                      <SectionAdder
                        onAdd={addSection}
                        existing={profile.sections.map((section) => section.type)}
                      />
                    </div>
                  </div>

                  {profile.isDemo && (
                    <div className="demo-note">
                      <span>i</span>
                      <div>
                        <strong>{t('This is example content')}</strong>
                        <p>
                          {t(
                            'Replace the sample details and remove any example claims that do not describe you.',
                          )}
                        </p>
                      </div>
                      <button className="text-button" onClick={resetToBlank}>
                        {t('Start blank')}
                      </button>
                    </div>
                  )}
                </div>
                <aside className="form-side-column">
                  <CvChangesCard
                    doc={doc}
                    person={person}
                    onReset={(key) =>
                      setState((previous) => ({
                        ...previous,
                        documents: previous.documents.map((item) =>
                          item.id !== doc.id
                            ? item
                            : key === 'summary'
                              ? { ...item, summaryOverride: undefined, updatedAt: new Date().toISOString() }
                              : resetBasicsOverride(item, key),
                        ),
                      }))
                    }
                    onShare={(key) =>
                      setState((previous) => {
                        const current = previous.documents.find((item) => item.id === doc.id);
                        const owner = current && getPerson(previous, current.personId);
                        if (!current || !owner) return previous;
                        const result =
                          key === 'summary'
                            ? {
                                person: { ...owner, summary: current.summaryOverride ?? owner.summary },
                                cv: { ...current, summaryOverride: undefined },
                              }
                            : promoteBasicsToShared(owner, current, key);
                        return {
                          ...previous,
                          people: previous.people.map((item) =>
                            item.id === owner.id ? result.person : item,
                          ),
                          documents: previous.documents.map((item) =>
                            item.id === current.id ? result.cv : item,
                          ),
                        };
                      })
                    }
                    onOpenWording={() => {
                      setToolsTab('overrides');
                      setPage('tools');
                    }}
                  />
                  <CompletenessCard issues={issues} onFix={fixIssue} />
                  <div className="panel-card side-card">
                    <div className="side-card-heading">
                      <span className="small-icon">T</span>
                      <div>
                        <h3>{t('Quick design')}</h3>
                        <p>{t('Change the look any time.')}</p>
                      </div>
                    </div>
                    <TemplateMiniPicker
                      current={doc.templateId}
                      onChoose={(templateId) => updateDoc({ templateId })}
                    />
                    <button
                      className="button button-light button-block"
                      onClick={() => setBuilderView('page')}
                    >
                      {t('Preview full CV')}
                    </button>
                  </div>
                  <div className="panel-card side-card">
                    <div className="side-card-heading">
                      <span className="small-icon">+</span>
                      <div>
                        <h3>{t('Need a starting point?')}</h3>
                        <p>{t('Use job examples, then edit them honestly.')}</p>
                      </div>
                    </div>
                    <button
                      className="button button-light button-block"
                      onClick={() => {
                        setMode('quick');
                        setLevel('easy');
                        setEasyStep(2);
                      }}
                    >
                      {t('Open guided builder')}
                    </button>
                    <button
                      className="button button-quiet button-block"
                      onClick={() => setShowImportHelp(!showImportHelp)}
                    >
                      {t('Import an old CV')}
                    </button>
                    {showImportHelp && (
                      <p className="mini-help">
                        {t(
                          'Upload a PDF, Word file, text file, JSON Resume or CV Builder project. The imported fields are a starting point and should be checked.',
                        )}
                      </p>
                    )}
                  </div>
                  <div className="scam-note">
                    <strong>{t('Stay safe while applying')}</strong>
                    <p>
                      {t(
                        'Never pay an agent to get a job. Keep your NID and passport numbers private unless an official process truly requires them.',
                      )}
                    </p>
                  </div>
                </aside>
              </div>
            ) : builderView === 'page' ? (
              <div className="page-editor-layout">
                <div className="preview-stage">
                  <div className="preview-stage-top no-print">
                    <div>
                      <strong>{t('Live preview')}</strong>
                      <span>{t('Click a name or section heading to edit it.')}</span>
                    </div>
                    <div className="preview-page-control">
                      <select
                        aria-label={t('Page size')}
                        value={doc.pageSize}
                        onChange={(event) => updateDoc({ pageSize: event.target.value as PageSize })}
                      >
                        <option value="A4">{t('A4 paper')}</option>
                        <option value="Letter">{t('US Letter')}</option>
                        <option value="Legal">{t('US Legal')}</option>
                        <option value="A5">{t('A5 (small)')}</option>
                      </select>
                      <button
                        className="button button-small button-light"
                        onClick={() => {
                          const nextSpacing = pages > 1 ? 'compact' : 'normal';
                          updateDoc({
                            theme: { ...doc.theme, spacing: nextSpacing },
                            ...(doc.design ? { design: { ...doc.design, spacing: nextSpacing } } : {}),
                          });
                          setNotice(
                            `Auto-fit set ${nextSpacing} spacing. The page count below is measured from the CV itself; nothing was removed.`,
                          );
                        }}
                      >
                        Auto-fit · {pages} page{pages === 1 ? '' : 's'}
                      </button>
                    </div>
                  </div>
                  {!profile.basics.name.trim() &&
                    !profile.summary.trim() &&
                    profile.sections.every((section) => !section.entries.length) && (
                      <div className="empty-cv-hint no-print">
                        <div>
                          <strong>{t('Your CV is empty')}</strong>
                          <span>{t('Add your details and they appear here as you type.')}</span>
                        </div>
                        <button className="button button-primary" onClick={() => setBuilderView('form')}>
                          {t('Fill in my details')}
                        </button>
                      </div>
                    )}
                  <div
                    className="printable-area fitted-preview"
                    ref={previewRef}
                    style={
                      {
                        position: 'relative',
                        '--paper-w': `${PAPER_WIDTH_PX[doc.pageSize]}px`,
                        '--paper-zoom': previewZoom,
                      } as CSSProperties
                    }
                  >
                    <PageBreaks
                      container={previewRef}
                      pageSize={doc.pageSize}
                      watch={`${doc.updatedAt}|${profile.basics.name}|${doc.templateId}`}
                      onPages={setMeasuredPages}
                    />
                    <CVPreview
                      profile={profile}
                      doc={doc}
                      onSelectSection={(sectionId) => {
                        setSelectedSection(sectionId);
                        setExpandedSection(sectionId);
                        setBuilderView('form');
                      }}
                      onUpdateBasics={updateBasics}
                      onUpdateSummary={updateSummary}
                    />
                  </div>
                  <div className="preview-footer no-print">
                    <span>
                      <span className="status-dot" /> Live preview updates as you type
                    </span>
                    <span>
                      {purpose.pages} target / {doc.pageSize} · {pages} page{pages === 1 ? '' : 's'}
                      {measuredPages === null ? ' (estimated)' : ''}
                    </span>
                  </div>
                </div>
                <aside className="design-controls no-print">
                  <div className="controls-heading">
                    <div>
                      <span className="eyebrow">{t('PERSONALISE')}</span>
                      <h2>{t('Make it yours')}</h2>
                    </div>
                    <button
                      className="icon-button"
                      onClick={() => updateDoc({ theme: { ...DEFAULT_THEME } })}
                    >
                      {t('Reset')}
                    </button>
                  </div>
                  <div className="control-section design-library-cta">
                    <h3>{t('Design library')}</h3>
                    <p className="mini-help">
                      {DESIGNS.length}{' '}
                      {t(
                        'designs for jobs, internships, scholarships, research and more. Your details stay the same; only the look changes.',
                      )}
                    </p>
                    <button
                      className="button button-primary button-block"
                      onClick={() => setShowGallery(true)}
                    >
                      {t('Browse designs')}
                    </button>
                  </div>
                  {doc.templateId === 'design' && doc.design && (
                    <DesignPanel doc={doc} updateDoc={updateDoc} />
                  )}
                  <div className="control-section">
                    <h3>{t(doc.templateId === 'design' ? 'Or a classic template' : 'Classic templates')}</h3>
                    <TemplateMiniPicker
                      current={doc.templateId}
                      onChoose={(templateId) => updateDoc({ templateId })}
                      large
                    />
                  </div>
                  {doc.templateId !== 'design' && (
                    <div className="control-section">
                      <div className="control-heading-row">
                        <h3>{t('Colour palette')}</h3>
                        <button
                          className="text-button"
                          onClick={() => {
                            const palettes = [
                              ['#283c70', '#4f78e8'],
                              ['#145b55', '#2aa889'],
                              ['#5e3b7a', '#b38ad7'],
                              ['#9a4c25', '#e5a15d'],
                              ['#263238', '#82959c'],
                            ];
                            const index = Math.floor(Math.random() * palettes.length);
                            updateDoc({
                              theme: {
                                ...doc.theme,
                                primary: palettes[index][0],
                                accent: palettes[index][1],
                              },
                            });
                          }}
                        >
                          {t('Shuffle')}
                        </button>
                      </div>
                      <div className="palette-row">
                        {[
                          ['#283c70', '#4f78e8'],
                          ['#145b55', '#2aa889'],
                          ['#5e3b7a', '#b38ad7'],
                          ['#9a4c25', '#e5a15d'],
                          ['#263238', '#82959c'],
                          ['#20283b', '#d39b38'],
                        ].map(([primary, accent]) => (
                          <button
                            key={primary}
                            className={`palette-swatch ${doc.theme.primary === primary ? 'active' : ''}`}
                            style={
                              { '--swatch-primary': primary, '--swatch-accent': accent } as CSSProperties
                            }
                            onClick={() => updateDoc({ theme: { ...doc.theme, primary, accent } })}
                            aria-label={`Use ${primary} palette`}
                          >
                            <span />
                            <i />
                          </button>
                        ))}
                      </div>
                      <div className="theme-colors">
                        {(
                          [
                            ['primary', 'Main colour'],
                            ['accent', 'Accent'],
                            ['text', 'Text'],
                            ['background', 'Page'],
                          ] as const
                        ).map(([key, label]) => (
                          <label key={key} className="theme-color">
                            <input
                              type="color"
                              value={doc.theme[key]}
                              onChange={(event) =>
                                updateDoc({ theme: { ...doc.theme, [key]: event.target.value } })
                              }
                            />
                            <span>{t(label)}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="control-section">
                    <div className="control-heading-row">
                      <h3>{t('Text size')}</h3>
                      <span className="text-size-value">{Math.round((doc.textScale ?? 1) * 100)}%</span>
                    </div>
                    <input
                      className="text-size-slider"
                      type="range"
                      min={80}
                      max={130}
                      step={5}
                      value={Math.round((doc.textScale ?? 1) * 100)}
                      aria-label={t('Text size of the whole CV')}
                      onChange={(event) => {
                        const value = Number(event.target.value) / 100;
                        updateDoc({ textScale: value === 1 ? undefined : value });
                      }}
                    />
                    <p className="mini-help">
                      {t(
                        'Makes all text on the CV larger or smaller. To change one word or sentence, select it while typing.',
                      )}
                    </p>
                  </div>
                  <div className="control-section">
                    <h3>{t('ATS safety')}</h3>
                    <p className="mini-help">
                      {t(
                        'A single-column, plain layout is the safest default for most applicant tracking systems.',
                      )}
                    </p>
                    <button
                      className="button button-light button-block top-gap"
                      onClick={() => {
                        // A twin is a separate version, so the designed CV stays as it was.
                        copyCurrentCv(`${doc.name} - ATS`, (twin) => ({
                          ...twin,
                          templateId: 'ats-classic',
                          theme: {
                            ...twin.theme,
                            primary: '#20283b',
                            accent: '#4b5563',
                            font: 'Arial' as const,
                            spacing: 'compact' as const,
                          },
                        }));
                        setNotice(
                          'Created a plain, ATS-friendly copy of this CV. Your designed version is unchanged in My CVs.',
                        );
                      }}
                    >
                      {t('Create ATS twin')}
                    </button>
                  </div>
                  {doc.templateId !== 'design' && (
                    <div className="control-section">
                      <h3>{t('Font')}</h3>
                      <FontPicker
                        label={t('CV font')}
                        value={doc.theme.font}
                        onChange={(font) => updateDoc({ theme: { ...doc.theme, font } })}
                      />
                      <p className="mini-help">
                        {t(
                          'Fonts marked in the list as built in look the same on every computer and in the PDF.',
                        )}
                      </p>
                    </div>
                  )}
                  {doc.templateId !== 'design' && (
                    <div className="control-section">
                      <h3>{t('Spacing')}</h3>
                      <div className="spacing-options">
                        {(['compact', 'normal', 'airy'] as CVTheme['spacing'][]).map((spacing) => (
                          <button
                            key={spacing}
                            className={doc.theme.spacing === spacing ? 'selected' : ''}
                            onClick={() => updateDoc({ theme: { ...doc.theme, spacing } })}
                          >
                            {spacing === 'compact' ? 'Compact' : spacing === 'normal' ? 'Normal' : 'Airy'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="control-section">
                    <h3>{t('CV version')}</h3>
                    <input
                      className="text-input"
                      value={doc.name}
                      onChange={(event) => updateDoc({ name: event.target.value })}
                      aria-label={t('CV version name')}
                    />
                    <button className="button button-light button-block top-gap" onClick={duplicateDocument}>
                      {t('Duplicate for another application')}
                    </button>
                  </div>
                  <div className="control-section">
                    <h3>{t('Content tools')}</h3>
                    <button
                      className="button button-light button-block"
                      onClick={() => {
                        setPage('match');
                        setNotice('Paste a job post to see keyword coverage and gaps.');
                      }}
                    >
                      {t('Check against a job post')}
                    </button>
                    <button
                      className="button button-light button-block top-gap"
                      onClick={() =>
                        downloadJSON(
                          toJSONResume(profile, doc.purposeId, doc),
                          `${slugify(profile.basics.name || 'resume')}-json-resume.json`,
                        )
                      }
                    >
                      {t('Export JSON Resume')}
                    </button>
                  </div>
                </aside>
              </div>
            ) : (
              <Suspense fallback={<div className="lazy-loading">{t('Opening the designer…')}</div>}>
                <DesignerWorkspace
                  profile={profile}
                  doc={doc}
                  updateDoc={updateDoc}
                  onEditField={(field, value) =>
                    field === 'summary' ? updateSummary(value) : updateBasics(field, value)
                  }
                  saveTemplate={async () => {
                    const name = await askText({
                      title: 'Save as my template',
                      message:
                        'Your layout is saved on this device so you can use it again for any CV. Give it a name you will recognise.',
                      label: 'Template name',
                      defaultValue: 'My custom template',
                      confirmLabel: 'Save template',
                    });
                    if (!name) return;
                    setState((previous) => ({
                      ...previous,
                      savedTemplates: [
                        ...previous.savedTemplates,
                        {
                          id: makeId(),
                          name: name.trim(),
                          templateId: 'custom',
                          theme: { ...doc.theme },
                          designElements: doc.designElements.map((element) => ({ ...element })),
                        },
                      ],
                    }));
                    setNotice('Your design was saved as a reusable template on this device.');
                  }}
                />
              </Suspense>
            )}
          </div>
        )}

        {page === 'match' && (
          <JobMatchPage
            profile={profile}
            doc={doc}
            updateDoc={updateDoc}
            onBack={() => {
              setPage('builder');
              setBuilderView('page');
            }}
            onTailor={tailorCurrentDocument}
          />
        )}
        {page === 'resources' && (
          <ResourcesPage
            tab={resourceTab}
            setTab={setResourceTab}
            scholarshipFilter={scholarshipFilter}
            setScholarshipFilter={setScholarshipFilter}
            jobFilter={jobFilter}
            setJobFilter={setJobFilter}
            profile={profile}
            onStart={() => setModeAndGo('quick')}
          />
        )}
        {page === 'applications' && (
          <ApplicationsPage
            state={state}
            setState={setState}
            onSelectDoc={selectDocument}
            loadPerson={loadPerson}
            onOpenSnapshot={async (application) => {
              const meta = listCvs(state).find((cv) => cv.id === application.cvId);
              if (meta && !(await loadPerson(meta.personId))) return;
              setState((previous) => {
                const snapshot = previous.versions?.find(
                  (version) => version.id === application.submittedSnapshotId,
                );
                const owner = snapshot && getPerson(previous, snapshot.personId || meta?.personId || '');
                if (!snapshot || !owner) return previous;
                const result = cvFromContent(
                  owner,
                  snapshot.profile,
                  snapshot.document,
                  `Sent to ${application.organization}`,
                );
                return {
                  ...previous,
                  people: previous.people.map((item) => (item.id === owner.id ? result.person : item)),
                  documents: [...previous.documents, result.cv],
                  activeDocId: result.cv.id,
                };
              });
              setPage('builder');
              setBuilderView('page');
              setNotice(
                'This is a copy of the CV exactly as you sent it, opened as a new CV. Your other CVs are unchanged.',
              );
            }}
          />
        )}
        {page === 'help' && (
          <HelpPage
            onShowTips={() => {
              resetTours();
              setNotice('Tips will show again the first time you open each page.');
              setPage('home');
            }}
          />
        )}
        {page === 'people' && (
          <PeoplePage
            state={state}
            setState={setState}
            activePersonId={person.id}
            storage={storage}
            storageActions={storageActions}
            loadPerson={loadPerson}
            onOpenCv={(cvId) => {
              void selectDocument(cvId);
            }}
            onNotice={setNotice}
          />
        )}
        {page === 'tools' && (
          <Suspense fallback={<div className="lazy-loading">{t('Loading tools…')}</div>}>
            <AdvancedTools
              key={toolsTab}
              initialTab={toolsTab}
              state={state}
              setState={setState}
              doc={doc}
              profile={profile}
              person={person}
              library={{
                everything: storageActions.everything,
                replaceEverything: storageActions.replaceEverything,
              }}
              updateDoc={updateDoc}
              updateProfile={updateProfile}
              onNotice={setNotice}
              onSelectDoc={selectDocument}
              onStartDesigner={() => {
                setPage('builder');
                setBuilderView('designer');
              }}
            />
          </Suspense>
        )}

        <footer className="main-footer no-print">
          <span>
            CV Builder <span className="footer-dot">/</span> local-first CV builder
          </span>
          <span>{t('Built for real people, from first CV to next opportunity.')}</span>
        </footer>
      </main>

      {showCommand && (
        <CommandPalette
          onClose={() => setShowCommand(false)}
          onAction={(action) => {
            setShowCommand(false);
            action();
          }}
          actions={[
            { label: 'Go to Home', hint: 'Overview', run: () => setPage('home') },
            {
              label: 'Open CV form',
              hint: 'Edit profile and sections',
              run: () => {
                setPage('builder');
                setBuilderView('form');
              },
            },
            {
              label: 'Preview current CV',
              hint: 'Page view',
              run: () => {
                setPage('builder');
                setBuilderView('page');
              },
            },
            {
              label: 'Open Designer',
              hint: 'Edit layout elements',
              run: () => {
                setPage('builder');
                setBuilderView('designer');
              },
            },
            { label: 'Job match', hint: 'Compare with a job post', run: () => setPage('match') },
            { label: 'Resources', hint: 'Scholarships and job sites', run: () => setPage('resources') },
            { label: 'Applications', hint: 'Track deadlines and status', run: () => setPage('applications') },
            { label: 'More tools', hint: 'Letters, history, sync, exports', run: () => setPage('tools') },
            {
              label: 'Duplicate this CV',
              hint: 'Create a separate application version',
              run: duplicateDocument,
            },
            { label: 'Download PDF', hint: 'Save the CV as a PDF', run: exportPDF },
            {
              label: 'Download Word',
              hint: 'Save the CV as an editable .docx',
              run: () => void exportWord(),
            },
            { label: 'Save project backup', hint: 'Download .cvstudio.json', run: exportProject },
            { label: 'Settings and data', hint: 'Preferences and backups', run: () => setShowSettings(true) },
          ]}
        />
      )}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
      {showGallery && (
        <DesignGallery
          profile={profile}
          doc={doc}
          onChoose={applyDesign}
          onClose={() => setShowGallery(false)}
        />
      )}
      {choiceRequest && <ChoiceDialog request={choiceRequest} onDone={() => setChoiceRequest(null)} />}
      {importReview && <ImportReview request={importReview} onDone={() => setImportReview(null)} />}
      {activeTour && (
        <Tour
          key={activeTour}
          steps={TOURS[activeTour]}
          onClose={() => {
            markTourSeen(activeTour);
            setActiveTour(null);
          }}
          onTurnOff={() => {
            markTourSeen(activeTour);
            setTipsOff(true);
            setActiveTour(null);
            setNotice('Tips are off. Turn them back on under Settings, or press Help → Tips for this page.');
          }}
        />
      )}
      {showSettings && (
        <SettingsModal
          storageLabel={
            storage.kind === 'folder'
              ? `the folder “${storage.label}”`
              : isDesktop()
                ? 'the app’s own storage'
                : 'this browser'
          }
          onOpenLibrary={() => {
            setShowSettings(false);
            setPage('people');
          }}
          onClose={() => setShowSettings(false)}
          level={level}
          setLevel={setLevel}
          onExport={exportProject}
          onOpen={() => fileInputRef.current?.click()}
          onReset={resetToBlank}
          onClear={clearAll}
          onInstallFromFile={desktop()?.chooseInstaller ? () => void installFromFile() : undefined}
          appVersion={desktop()?.version}
          onShowTips={() => {
            resetTours();
            setShowSettings(false);
            setNotice('Tips will show again the first time you open each page.');
            setActiveTour(tourKey);
          }}
        />
      )}
    </div>
  );
}

export default App;
