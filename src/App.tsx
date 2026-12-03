import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import {
  createBlankProfile,
  createDemoProfile,
  createDocument,
  createSection,
  CONTENT_SECTION_TYPES,
  DEFAULT_THEME,
  JOB_PACKS,
  PURPOSES,
  emptyEntry,
  makeId,
} from './data';
import type { CVEntry, CVTheme, PurposeId, SectionType } from './types';
import { clearAppState } from './storage';
import { normalizeState, withCheckpoint } from './state';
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
  exportDocx,
  getActiveDocument,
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
import { BN } from './i18n';
import { Field } from './components/Field';
import { SectionAdder } from './components/SectionAdder';
import { SectionEditor } from './components/SectionEditor';
import { CompletenessCard } from './components/CompletenessCard';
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
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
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
  const [showCommand, setShowCommand] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
    updateProfile,
    updateBasics,
    updateSummary,
    updateDoc,
    updateSection,
    updateEntry,
  } = useWorkspace({
    savePreferences: { language, level },
    onLoaded: (restored) => {
      if (restored?.preferences?.language) setLanguage(restored.preferences.language);
      if (restored?.preferences?.level) setLevel(restored.preferences.level);
    },
  });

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
      .then((shared) => {
        if (
          !shared ||
          !window.confirm(
            'This CV was shared with you in the URL. Import it into this browser? It will replace the current master profile but will not delete other CV versions.',
          )
        )
          return;
        const sharedDoc = {
          ...shared.document,
          id: makeId(),
          name: `Shared - ${shared.document.name || 'CV'}`,
          updatedAt: new Date().toISOString(),
        };
        setState((previous) => ({
          ...withCheckpoint(previous, 'Before importing a shared CV'),
          profile: shared.profile,
          documents: [...previous.documents, sharedDoc],
          activeDocId: sharedDoc.id,
        }));
        setPage('builder');
        setBuilderView('page');
        setNotice(
          'Shared CV imported. Your previous profile was saved in More tools → Versions in case you need it back.',
        );
      })
      .catch((error: unknown) =>
        setNotice(error instanceof Error ? error.message : 'This shared CV link could not be opened.'),
      )
      .finally(clearSharedCvFromLocation);
  }, [ready, setState]);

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
        'CV Studio is open in another tab or window. Close all but one, or changes in one may overwrite the other.',
      );
    };
    channel.postMessage('hello');
    return () => channel.close();
  }, []);

  const doc = useMemo(() => getActiveDocument(state), [state]);
  const purpose = useMemo(() => getPurpose(doc.purposeId), [doc.purposeId]);
  const completeness = useMemo(() => calculateCompleteness(state.profile), [state.profile]);
  const estimatedPages = useMemo(
    () => estimateCVPages(state.profile, doc.purposeId, doc.theme.spacing, doc),
    [state.profile, doc],
  );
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
        : state.profile.sections.find((section) => section.type === type);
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
    [state.profile.sections, updateProfile, updateSection],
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

  const selectDocument = useCallback((id: string) => {
    setState((previous) => ({ ...previous, activeDocId: id }));
    setPage('builder');
    setBuilderView('page');
  }, []);

  const newDocument = useCallback(() => {
    const next = createDocument('Untitled CV');
    setState((previous) => ({ ...previous, documents: [...previous.documents, next], activeDocId: next.id }));
    setPage('builder');
    setBuilderView('form');
    setMode('quick');
    setNotice('New CV created. Your master profile stays connected.');
  }, []);

  const duplicateDocument = useCallback(() => {
    const next = createDocument(`${doc.name} - copy`, doc);
    setState((previous) => ({ ...previous, documents: [...previous.documents, next], activeDocId: next.id }));
    setNotice('A new version was created from this CV.');
  }, [doc]);

  const tailorCurrentDocument = useCallback(() => {
    if (doc.targetPost.trim().length < 30) {
      setNotice('Paste a job or scholarship description first.');
      return;
    }
    const keywords = matchJobPost(state.profile, doc.purposeId, doc.targetPost, doc).keywords;
    const score = (value: string) =>
      keywords.reduce((total, keyword) => total + (containsKeyword(value, keyword) ? 1 : 0), 0);
    const sections = getOrderedSections(state.profile, doc.purposeId);
    const sectionOrder = [...sections]
      .sort((a, b) => {
        const aText = a.entries
          .map((entry) => [entry.title, entry.org, entry.description, entry.bullets.join(' ')].join(' '))
          .join(' ');
        const bText = b.entries
          .map((entry) => [entry.title, entry.org, entry.description, entry.bullets.join(' ')].join(' '))
          .join(' ');
        return score(bText) - score(aText);
      })
      .map((section) => section.id);
    const entryOrder = state.profile.sections
      .flatMap((section) =>
        section.entries.map((entry) => ({
          entry,
          text: [
            entry.title,
            entry.org,
            entry.description,
            entry.bullets.join(' '),
            entry.tags.join(' '),
          ].join(' '),
        })),
      )
      .sort((a, b) => score(b.text) - score(a.text))
      .map(({ entry }) => entry.id);
    const next = {
      ...doc,
      id: makeId(),
      name: `${doc.name} - tailored`,
      sectionOrder,
      entryOrder,
      targetKeywords: keywords,
      updatedAt: new Date().toISOString(),
    };
    setState((previous) => ({ ...previous, documents: [...previous.documents, next], activeDocId: next.id }));
    setPage('builder');
    setBuilderView('page');
    setNotice(
      'Created a separate tailored CV version. Matching entries and sections are prioritised; no facts were added. Review the content and save a checkpoint if needed.',
    );
  }, [doc, state.profile, setState]);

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
        const imported = normalizeState(result.state);
        if (!imported) throw new Error('This project file is missing required data.');
        if (
          !window.confirm(
            'Open this project? It replaces everything in CV Studio on this device (profile, CVs, applications and versions). Use "Save project" first if you want to keep the current work.',
          )
        )
          return;
        setState({ ...imported, preferences: { ...imported.preferences, language, level } });
        setPage('builder');
        setBuilderView('page');
        setNotice('Project opened successfully.');
      } else if (result.profile) {
        if (
          hasOwnWork &&
          !window.confirm(
            'Replace your current master profile with the imported CV? Your current profile will be kept as a restore point in More tools → Versions.',
          )
        )
          return;
        if (hasOwnWork) setState((previous) => withCheckpoint(previous, `Before importing ${file.name}`));
        if (importingLook) {
          if (imageStyle)
            updateDoc({
              templateId: imageStyle.templateId,
              pageSize: imageStyle.pageSize,
              theme: { ...doc.theme, primary: imageStyle.primary, accent: imageStyle.accent },
            });
          else if (result.layout)
            updateDoc({ templateId: result.layout.templateId, pageSize: result.layout.pageSize });
          else if (file.name.toLowerCase().endsWith('.docx'))
            updateDoc({ templateId: 'ats-classic', pageSize: 'A4' });
        }
        updateProfile(() => result.profile!);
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
        error instanceof Error
          ? `Import failed: ${error.message}`
          : 'Import failed. Please try another file.',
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
      setNotice('This photo could not be read. Please try a JPG or PNG image.');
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
      setNotice('Read-aloud is not supported by this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  const hasOwnWork =
    !state.profile.isDemo &&
    Boolean(
      state.profile.basics.name.trim() ||
      state.profile.summary.trim() ||
      state.profile.sections.some((section) => section.entries.length),
    );

  const showExample = () => {
    if (
      hasOwnWork &&
      !window.confirm(
        'Load the example CV? Your own profile is saved as a restore point in More tools → Versions.',
      )
    )
      return;
    setState((previous) => ({
      ...(hasOwnWork ? withCheckpoint(previous, 'Before loading the example CV') : previous),
      profile: createDemoProfile(),
    }));
    setPage('builder');
    setBuilderView('page');
    setNotice('This is an example CV. Use "Start blank" in the form when you are ready to write your own.');
  };

  /**
   * Last check before a CV leaves the app: example content, a missing name or a mistyped email
   * are easy to miss and costly once sent. The user can still continue.
   */
  const confirmReadyToExport = () => {
    const problems: string[] = [];
    if (state.profile.isDemo)
      problems.push('It still contains the example person (Alex Morgan) and their sample details.');
    if (!state.profile.basics.name.trim()) problems.push('Your name is missing.');
    const email = state.profile.basics.email.trim();
    if (!email) problems.push('Your email address is missing.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      problems.push(`The email address "${email}" does not look right.`);
    return (
      !problems.length ||
      window.confirm(`Before you download:\n\n- ${problems.join('\n- ')}\n\nDownload anyway?`)
    );
  };

  const exportPDF = () => {
    if (!confirmReadyToExport()) return;
    setPage('builder');
    setBuilderView('page');
    window.setTimeout(() => window.print(), 80);
  };

  const exportProject = () => {
    downloadJSON(createProjectSnapshot(state), `${slugify(doc.name)}.cvstudio.json`);
    setNotice('Project backup downloaded. Keep it somewhere safe to move your CV to another device.');
  };

  const exportWord = async () => {
    if (!confirmReadyToExport()) return;
    try {
      await exportDocx(
        state.profile,
        doc.purposeId,
        doc.pageSize,
        `${slugify(state.profile.basics.name || doc.name)}_CV.docx`,
        doc,
      );
      setNotice('Word document generated. Complex custom designs use a clean, single-column layout.');
    } catch (error) {
      setNotice(error instanceof Error ? `Word export failed: ${error.message}` : 'Word export failed.');
    }
  };

  const resetToBlank = () => {
    if (
      !window.confirm(
        'Clear the sample profile and start with a blank profile? This replaces the current master profile.',
      )
    )
      return;
    updateProfile(() => createBlankProfile());
    setNotice('Blank profile ready. Your CVs and design settings are still here.');
  };

  const clearAll = async () => {
    if (
      !window.confirm(
        'Clear all CV Studio data stored on this device? Download a project backup first if you need one.',
      )
    )
      return;
    await clearAppState();
    const blankProfile = createBlankProfile();
    const blankDoc = createDocument('My first CV');
    setState({
      profile: blankProfile,
      documents: [blankDoc],
      activeDocId: blankDoc.id,
      applications: [],
      savedTemplates: [],
    });
    // Otherwise Undo would bring the cleared CV back, which matters on shared computers.
    clearHistory();
    setNotice('Local data cleared. A blank workspace is ready.');
  };

  const navItems: { id: Page; label: string; icon: IconName }[] = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'builder', label: 'My CVs', icon: 'file' },
    { id: 'match', label: 'Job match', icon: 'target' },
    { id: 'resources', label: 'Resources', icon: 'compass' },
    { id: 'applications', label: 'Applications', icon: 'briefcase' },
    { id: 'tools', label: 'More tools', icon: 'plus' },
  ];

  // Editing before the saved workspace has loaded would be overwritten by the load.
  if (!ready) return <div className="lazy-loading">Opening your CVs…</div>;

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
        <button className="brand" onClick={() => setPage('home')} aria-label="CV Studio home">
          <span className="brand-mark">CV</span>
          <span>
            <strong>cv studio</strong>
            <small>Make your next move</small>
          </span>
        </button>
        <div className="side-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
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
              {item.id === 'builder' && <span className="nav-count">{state.documents.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="privacy-card">
          <div className="privacy-icon">*</div>
          <strong>Private by design</strong>
          <p>{translated('Your CV stays on your device.')}</p>
          <span className="privacy-status">
            <i /> Local saving is on
          </span>
        </div>
        <button className="nav-item muted-nav" onClick={() => setShowSettings(true)}>
          <span className="nav-symbol">
            <Icon name="settings" />
          </span>
          <span>{translated('Settings & data')}</span>
        </button>
        <div className="sidebar-footer">
          <span className="status-dot" />{' '}
          {saveState === 'saving'
            ? 'Saving changes...'
            : saveState === 'error'
              ? 'Local save issue'
              : 'All changes saved'}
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
                        : translated('More tools')}
            </strong>
          </div>
          <div className="top-actions">
            <button
              className="button button-small button-light command-trigger"
              onClick={() => setShowCommand(true)}
              title="Command search (Ctrl+K)"
            >
              ⌘ K
            </button>
            <button
              className="button button-small button-light"
              onClick={undo}
              disabled={!historySize.undo}
              title="Undo (Ctrl+Z)"
            >
              ↶
            </button>
            <button
              className="button button-small button-light"
              onClick={redo}
              disabled={!historySize.redo}
              title="Redo (Ctrl+Y)"
            >
              ↷
            </button>
            <div className="save-indicator">
              <span className={saveState === 'error' ? 'save-dot error' : 'save-dot'} />
              {saveState === 'saving' ? 'Saving' : saveState === 'error' ? 'Save issue' : 'Saved locally'}
            </div>
            <label className="language-select">
              <span className="language-globe">A</span>
              <select
                aria-label="Interface language"
                value={language}
                onChange={(event) => setLanguage(event.target.value as 'en' | 'bn')}
              >
                <option value="en">English</option>
                <option value="bn">Bangla</option>
              </select>
            </label>
            <button className="avatar-button" onClick={() => setShowSettings(true)} aria-label="Settings">
              {state.profile.basics.name.trim().slice(0, 1).toUpperCase() || 'U'}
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
            <button onClick={() => setNotice('')} aria-label="Dismiss notification">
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
                <div className="eyebrow">YOUR WORKSPACE / CV EDITOR</div>
                <h1>{doc.name}</h1>
                <p>One profile. Every application. Make it yours.</p>
              </div>
              <div className="heading-actions">
                <button className="button button-light" onClick={duplicateDocument}>
                  Duplicate version
                </button>
                <button className="button button-primary" onClick={exportPDF}>
                  Download PDF
                </button>
              </div>
            </div>
            <div className="editor-toolbar no-print">
              <div className="view-toggle" role="tablist" aria-label="Editor view">
                <button
                  className={builderView === 'form' ? 'selected' : ''}
                  onClick={() => setBuilderView('form')}
                >
                  Form
                </button>
                <button
                  className={builderView === 'page' ? 'selected' : ''}
                  onClick={() => setBuilderView('page')}
                >
                  Page
                </button>
                <button
                  className={builderView === 'designer' ? 'selected' : ''}
                  onClick={() => {
                    setBuilderView('designer');
                    setPage('builder');
                  }}
                >
                  Designer
                </button>
              </div>
              <div className="toolbar-right">
                <span className="tiny-lock">*</span>
                <span>Private on this device</span>
                <button className="button button-small button-light" onClick={exportProject}>
                  Save project
                </button>
                <button
                  className="button button-small button-light"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Open file
                </button>
              </div>
            </div>

            {level === 'easy' && mode === 'quick' && builderView === 'form' ? (
              <EasyWizard
                profile={state.profile}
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
                          <h2>Personal details</h2>
                          <p>The basics employers need to reach you.</p>
                        </div>
                      </div>
                      <button className="text-button" onClick={() => photoInputRef.current?.click()}>
                        + Add photo
                      </button>
                    </div>
                    <div className="profile-form-grid">
                      <div className="photo-field">
                        <button
                          className={`photo-upload ${state.profile.basics.photoDataUrl ? 'has-photo' : ''}`}
                          onClick={() => photoInputRef.current?.click()}
                          aria-label="Upload profile photo"
                        >
                          {state.profile.basics.photoDataUrl ? (
                            <img src={state.profile.basics.photoDataUrl} alt="Profile" />
                          ) : (
                            <span>+</span>
                          )}
                        </button>
                        <small>Optional photo</small>
                      </div>
                      <div className="field-grid">
                        <Field
                          label="Full name"
                          value={state.profile.basics.name}
                          onChange={(value) => updateBasics('name', value)}
                          placeholder="e.g. Samira Rahman"
                          required
                        />
                        <Field
                          label="Professional headline"
                          value={state.profile.basics.headline}
                          onChange={(value) => updateBasics('headline', value)}
                          placeholder="e.g. Marketing graduate"
                        />
                        <Field
                          label="Email address"
                          value={state.profile.basics.email}
                          onChange={(value) => updateBasics('email', value)}
                          placeholder="you@example.com"
                          type="email"
                          required
                        />
                        <Field
                          label="Phone number"
                          value={state.profile.basics.phone}
                          onChange={(value) => updateBasics('phone', value)}
                          placeholder="+880 1XXX-XXXXXX"
                        />
                        <Field
                          label="City / location"
                          value={state.profile.basics.location}
                          onChange={(value) => updateBasics('location', value)}
                          placeholder="Dhaka, Bangladesh"
                        />
                        <Field
                          label="LinkedIn"
                          value={state.profile.basics.linkedin}
                          onChange={(value) => updateBasics('linkedin', value)}
                          placeholder="linkedin.com/in/you"
                        />
                        <Field
                          label="Portfolio / website"
                          value={state.profile.basics.website}
                          onChange={(value) => updateBasics('website', value)}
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
                          <h2>Professional summary</h2>
                          <p>A short introduction that fits the opportunity.</p>
                        </div>
                      </div>
                      <button
                        className="icon-button"
                        onClick={() =>
                          listen(
                            state.profile.summary ||
                              'Write two or three sentences about your strengths and goals.',
                          )
                        }
                        title="Read aloud"
                      >
                        Listen
                      </button>
                    </div>
                    <textarea
                      className="text-area summary-area"
                      value={state.profile.summary}
                      onChange={(event) => updateSummary(event.target.value)}
                      placeholder="Write 2-4 lines about your strengths, experience and the value you bring."
                      rows={4}
                    />
                    <div className="field-footnote">
                      <span>{state.profile.summary.trim().split(/\s+/).filter(Boolean).length} words</span>
                      <span>Tip: keep it specific and easy to scan.</span>
                    </div>
                  </div>

                  <div className="panel-card purpose-card">
                    <div className="panel-title-row">
                      <div>
                        <span className="step-chip">03</span>
                        <div>
                          <h2>Choose your purpose</h2>
                          <p>Your CV sections are reordered to fit your goal.</p>
                        </div>
                      </div>
                    </div>
                    <label className="select-field">
                      <span>I'm applying for</span>
                      <select
                        value={doc.purposeId}
                        onChange={(event) => updateDoc({ purposeId: event.target.value as PurposeId })}
                      >
                        {PURPOSES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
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
                          <h2>Your sections</h2>
                          <p>Add the experience and achievements that tell your story.</p>
                        </div>
                      </div>
                      <span className="section-count">
                        {state.profile.sections.filter((section) => section.entries.length > 0).length} active
                      </span>
                    </div>
                    <div className="section-list">
                      {state.profile.sections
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
                        state.profile.sections.every((section) => section.entries.length === 0) && (
                          <div className="empty-inline">
                            <strong>No sections yet</strong>
                            <span>Add education, work, skills or a project to start filling your CV.</span>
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
                        existing={state.profile.sections.map((section) => section.type)}
                      />
                    </div>
                  </div>

                  {state.profile.isDemo && (
                    <div className="demo-note">
                      <span>i</span>
                      <div>
                        <strong>This is example content</strong>
                        <p>
                          Replace the sample details and remove any example claims that do not describe you.
                        </p>
                      </div>
                      <button className="text-button" onClick={resetToBlank}>
                        Start blank
                      </button>
                    </div>
                  )}
                </div>
                <aside className="form-side-column">
                  <CompletenessCard
                    score={completeness.score}
                    missing={completeness.missing}
                    onFix={() => {
                      const first = state.profile.sections.find((section) => section.type === 'education');
                      if (first) {
                        setExpandedSection(first.id);
                        setSelectedSection(first.id);
                      } else setNotice(`Add these details: ${completeness.missing.join(', ')}`);
                    }}
                  />
                  <div className="panel-card side-card">
                    <div className="side-card-heading">
                      <span className="small-icon">T</span>
                      <div>
                        <h3>Quick design</h3>
                        <p>Change the look any time.</p>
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
                      Preview full CV
                    </button>
                  </div>
                  <div className="panel-card side-card">
                    <div className="side-card-heading">
                      <span className="small-icon">+</span>
                      <div>
                        <h3>Need a starting point?</h3>
                        <p>Use job examples, then edit them honestly.</p>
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
                      Open guided builder
                    </button>
                    <button
                      className="button button-quiet button-block"
                      onClick={() => setShowImportHelp(!showImportHelp)}
                    >
                      Import an old CV
                    </button>
                    {showImportHelp && (
                      <p className="mini-help">
                        Upload a PDF, Word file, text file, JSON Resume or CV Studio project. The imported
                        fields are a starting point and should be checked.
                      </p>
                    )}
                  </div>
                  <div className="scam-note">
                    <strong>Stay safe while applying</strong>
                    <p>
                      Never pay an agent to get a job. Keep your NID and passport numbers private unless an
                      official process truly requires them.
                    </p>
                  </div>
                </aside>
              </div>
            ) : builderView === 'page' ? (
              <div className="page-editor-layout">
                <div className="preview-stage">
                  <div className="preview-stage-top no-print">
                    <div>
                      <strong>Live preview</strong>
                      <span>Click a name or section heading to edit it.</span>
                    </div>
                    <div className="preview-page-control">
                      <select
                        aria-label="Page size"
                        value={doc.pageSize}
                        onChange={(event) => updateDoc({ pageSize: event.target.value as 'A4' | 'Letter' })}
                      >
                        <option value="A4">A4 paper</option>
                        <option value="Letter">US Letter</option>
                      </select>
                      <button
                        className="button button-small button-light"
                        onClick={() => {
                          const nextSpacing = estimatedPages > 1 ? 'compact' : 'normal';
                          updateDoc({ theme: { ...doc.theme, spacing: nextSpacing } });
                          setNotice(
                            `Auto-fit set ${nextSpacing} spacing. Estimated length: ${estimateCVPages(state.profile, doc.purposeId, nextSpacing, doc)} page(s); all content is retained. Check the print preview before submitting.`,
                          );
                        }}
                      >
                        Auto-fit · ~{estimatedPages}p
                      </button>
                      <button className="button button-small button-light" onClick={exportWord}>
                        Download Word
                      </button>
                    </div>
                  </div>
                  <div className="printable-area">
                    <CVPreview
                      profile={state.profile}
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
                      {purpose.pages} target / {doc.pageSize} · estimated {estimatedPages} page
                      {estimatedPages === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
                <aside className="design-controls no-print">
                  <div className="controls-heading">
                    <div>
                      <span className="eyebrow">PERSONALISE</span>
                      <h2>Make it yours</h2>
                    </div>
                    <button
                      className="icon-button"
                      onClick={() => updateDoc({ theme: { ...DEFAULT_THEME } })}
                    >
                      Reset
                    </button>
                  </div>
                  <div className="control-section">
                    <h3>Templates</h3>
                    <TemplateMiniPicker
                      current={doc.templateId}
                      onChoose={(templateId) => updateDoc({ templateId })}
                      large
                    />
                  </div>
                  <div className="control-section">
                    <div className="control-heading-row">
                      <h3>Colour palette</h3>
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
                            theme: { ...doc.theme, primary: palettes[index][0], accent: palettes[index][1] },
                          });
                        }}
                      >
                        Shuffle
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
                          style={{ '--swatch-primary': primary, '--swatch-accent': accent } as CSSProperties}
                          onClick={() => updateDoc({ theme: { ...doc.theme, primary, accent } })}
                          aria-label={`Use ${primary} palette`}
                        >
                          <span />
                          <i />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="control-section">
                    <h3>ATS safety</h3>
                    <p className="mini-help">
                      A single-column, plain layout is the safest default for most applicant tracking systems.
                    </p>
                    <button
                      className="button button-light button-block top-gap"
                      onClick={() => {
                        // A twin is a separate version, so the designed CV stays as it was.
                        const twin = {
                          ...createDocument(`${doc.name} - ATS`, doc),
                          templateId: 'ats-classic',
                          theme: {
                            ...doc.theme,
                            primary: '#20283b',
                            accent: '#4b5563',
                            font: 'Arial' as const,
                            spacing: 'compact' as const,
                          },
                        };
                        setState((previous) => ({
                          ...previous,
                          documents: [...previous.documents, twin],
                          activeDocId: twin.id,
                        }));
                        setNotice(
                          'Created a plain, ATS-friendly copy of this CV. Your designed version is unchanged in My CVs.',
                        );
                      }}
                    >
                      Create ATS twin
                    </button>
                  </div>
                  <div className="control-section">
                    <h3>Font pair</h3>
                    <div className="font-options">
                      {(['Inter', 'Arial', 'Georgia', 'Trebuchet MS'] as CVTheme['font'][]).map((font) => (
                        <button
                          key={font}
                          className={doc.theme.font === font ? 'font-option selected' : 'font-option'}
                          onClick={() => updateDoc({ theme: { ...doc.theme, font } })}
                        >
                          <span style={{ fontFamily: font }}>Aa</span>
                          <small>{font}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="control-section">
                    <h3>Spacing</h3>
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
                  <div className="control-section">
                    <h3>CV version</h3>
                    <input
                      className="text-input"
                      value={doc.name}
                      onChange={(event) => updateDoc({ name: event.target.value })}
                      aria-label="CV version name"
                    />
                    <button className="button button-light button-block top-gap" onClick={duplicateDocument}>
                      Duplicate for another application
                    </button>
                  </div>
                  <div className="control-section">
                    <h3>Content tools</h3>
                    <button
                      className="button button-light button-block"
                      onClick={() => {
                        setPage('match');
                        setNotice('Paste a job post to see keyword coverage and gaps.');
                      }}
                    >
                      Check against a job post
                    </button>
                    <button
                      className="button button-light button-block top-gap"
                      onClick={() =>
                        downloadJSON(
                          toJSONResume(state.profile, doc.purposeId, doc),
                          `${slugify(state.profile.basics.name || 'resume')}-json-resume.json`,
                        )
                      }
                    >
                      Export JSON Resume
                    </button>
                  </div>
                </aside>
              </div>
            ) : (
              <Suspense fallback={<div className="lazy-loading">Opening the designer…</div>}>
                <DesignerWorkspace
                  profile={state.profile}
                  doc={doc}
                  updateDoc={updateDoc}
                  onEditField={(field, value) =>
                    field === 'summary' ? updateSummary(value) : updateBasics(field, value)
                  }
                  saveTemplate={() => {
                    const name = window.prompt('Name this template', 'My custom template');
                    if (!name?.trim()) return;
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
            profile={state.profile}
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
            profile={state.profile}
            onStart={() => setModeAndGo('quick')}
          />
        )}
        {page === 'applications' && (
          <ApplicationsPage state={state} setState={setState} onSelectDoc={selectDocument} />
        )}
        {page === 'tools' && (
          <Suspense fallback={<div className="lazy-loading">Loading tools…</div>}>
            <AdvancedTools
              state={state}
              setState={setState}
              doc={doc}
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
            CV Studio <span className="footer-dot">/</span> local-first CV builder
          </span>
          <span>Built for real people, from first CV to next opportunity.</span>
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
            { label: 'Download PDF', hint: 'Open print dialog', run: exportPDF },
            { label: 'Save project backup', hint: 'Download .cvstudio.json', run: exportProject },
            { label: 'Settings and data', hint: 'Preferences and backups', run: () => setShowSettings(true) },
          ]}
        />
      )}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          level={level}
          setLevel={setLevel}
          onExport={exportProject}
          onOpen={() => fileInputRef.current?.click()}
          onReset={resetToBlank}
          onClear={clearAll}
        />
      )}
    </div>
  );
}

export default App;
