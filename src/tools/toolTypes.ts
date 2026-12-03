import type { Dispatch, SetStateAction } from 'react';
import type { AppState, CvDocument, Profile } from '../types';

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
  updateDoc: (patch: Partial<CvDocument>) => void;
  updateProfile: (updater: (profile: Profile) => Profile) => void;
  onNotice: (message: string) => void;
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
