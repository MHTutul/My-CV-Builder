import type { Dispatch, SetStateAction } from 'react';
import type { AppState, CvDocument, Person, Profile } from '../types';

export type ToolTab =
  | 'letters'
  | 'overrides'
  | 'compare'
  | 'career'
  | 'bulk'
  | 'versions'
  | 'calendar'
  | 'regions'
  | 'portfolio'
  | 'share'
  | 'sync'
  | 'templates'
  | 'ocr'
  | 'ai'
  | 'scholarships';

export type AdvancedToolsProps = {
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  doc: CvDocument;
  /** What the open CV shows (the person's shared details with this CV's changes). */
  profile: Profile;
  /** The person the open CV is for. */
  person: Person;
  updateDoc: (patch: Partial<CvDocument>) => void;
  /** Edits what the open CV shows; stored per the editing scope (this CV / all CVs). */
  updateProfile: (updater: (profile: Profile) => Profile) => void;
  onNotice: (message: string) => void;
  /** The whole library, for backups that must include people not opened yet. */
  library: { everything: () => Promise<AppState>; replaceEverything: (next: AppState) => Promise<void> };
  onSelectDoc: (id: string) => void;
  onStartDesigner: () => void;
};

export type AiTask = 'rewrite' | 'summary' | 'letter' | 'sop' | 'bullet';

/** State that more than one tab reads or writes, owned by AdvancedTools. */
export type SharedToolState = {
  setTab: Dispatch<SetStateAction<ToolTab>>;
  aiTask: AiTask;
  setAiTask: Dispatch<SetStateAction<AiTask>>;
  pasteText: string;
  setPasteText: Dispatch<SetStateAction<string>>;
  referenceImage: File | null;
  setReferenceImage: Dispatch<SetStateAction<File | null>>;
  referenceImagePreview: string;
  setReferenceImagePreview: Dispatch<SetStateAction<string>>;
};

export type ToolTabProps = AdvancedToolsProps & { shared: SharedToolState };
