import { t } from './i18n';
import { useState } from 'react';
import type { AdvancedToolsProps, AiTask, SharedToolState, ToolTab } from './tools/toolTypes';
import { LettersTab } from './tools/tabs/LettersTab';
import { OverridesTab } from './tools/tabs/OverridesTab';
import { CompareTab } from './tools/tabs/CompareTab';
import { CareerTab } from './tools/tabs/CareerTab';
import { BulkTab } from './tools/tabs/BulkTab';
import { VersionsTab } from './tools/tabs/VersionsTab';
import { CalendarTab } from './tools/tabs/CalendarTab';
import { RegionsTab } from './tools/tabs/RegionsTab';
import { PortfolioTab } from './tools/tabs/PortfolioTab';
import { ShareTab } from './tools/tabs/ShareTab';
import { SyncTab } from './tools/tabs/SyncTab';
import { TemplatesTab } from './tools/tabs/TemplatesTab';
import { OcrTab } from './tools/tabs/OcrTab';
import { AiTab } from './tools/tabs/AiTab';
import { ScholarshipsTab } from './tools/tabs/ScholarshipsTab';

/** Tools grouped by what people want to do, so the list is easy to scan. */
const TOOL_GROUPS: { title: string; ids: ToolTab[] }[] = [
  { title: 'Write', ids: ['letters', 'overrides', 'compare', 'career', 'bulk'] },
  { title: 'Organise', ids: ['versions', 'calendar', 'scholarships', 'regions'] },
  { title: 'Share and export', ids: ['portfolio', 'share', 'templates', 'sync'] },
  { title: 'Import and AI', ids: ['ocr', 'ai'] },
];

export default function AdvancedTools({
  state,
  setState,
  doc,
  profile,
  person,
  updateDoc,
  updateProfile,
  onNotice,
  library,
  onSelectDoc,
  onStartDesigner,
  initialTab = 'letters',
}: AdvancedToolsProps & { initialTab?: ToolTab }) {
  const [tab, setTab] = useState<ToolTab>(initialTab);
  const [pasteText, setPasteText] = useState('');
  const [aiTask, setAiTask] = useState<AiTask>('rewrite');
  const [referenceImage, setReferenceImage] = useState<File | null>(null);
  const [referenceImagePreview, setReferenceImagePreview] = useState('');
  const tabs: { id: ToolTab; label: string; symbol: string }[] = [
    { id: 'letters', label: 'Letters & SOP', symbol: '✎' },
    { id: 'overrides', label: 'CV-only edits', symbol: '✎' },
    { id: 'compare', label: 'Compare purposes', symbol: '⇄' },
    { id: 'career', label: 'Career gap', symbol: '↗' },
    { id: 'bulk', label: 'Bulk edit / paste', symbol: '⌘' },
    { id: 'versions', label: 'Version history', symbol: '◷' },
    { id: 'calendar', label: 'Deadline calendar', symbol: '▦' },
    { id: 'regions', label: 'Region & branding', symbol: '◎' },
    { id: 'portfolio', label: 'Portfolio exports', symbol: '↗' },
    { id: 'share', label: 'Share CV', symbol: '↗' },
    { id: 'sync', label: 'Encrypted sync', symbol: '▣' },
    { id: 'templates', label: 'Template gallery', symbol: '▤' },
    { id: 'ocr', label: 'OCR / use a look', symbol: '⌕' },
    { id: 'ai', label: 'Optional AI', symbol: '✦' },
    { id: 'scholarships', label: 'Scholarship presets', symbol: '☆' },
  ];
  const shared: SharedToolState = {
    setTab,
    aiTask,
    setAiTask,
    pasteText,
    setPasteText,
    referenceImage,
    setReferenceImage,
    referenceImagePreview,
    setReferenceImagePreview,
  };
  const tabProps = {
    state,
    setState,
    doc,
    profile,
    person,
    updateDoc,
    updateProfile,
    onNotice,
    library,
    onSelectDoc,
    onStartDesigner,
    shared,
  };

  return (
    <div className="workspace-page advanced-tools-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t('POWER TOOLS / LOCAL-FIRST')}</div>
          <h1>{t('More tools')}</h1>
          <p>{t('Writing, tailoring, portability, templates and optional integrations.')}</p>
        </div>
        <button className="button button-light" onClick={onStartDesigner}>
          {t('Open Designer')}
        </button>
      </div>
      <div className="tool-privacy-banner">
        <span>🔒</span>
        <div>
          <strong>{t('Your CV stays on this device by default.')}</strong>
          <p>
            {t(
              'Everything here works offline. Only the optional AI helper, the template gallery and encrypted sync use the internet, and only when you use them.',
            )}
          </p>
        </div>
      </div>
      <div className="tool-tabs" role="tablist" aria-label={t('More tools')}>
        {TOOL_GROUPS.map((group) => (
          <div className="tool-group" key={group.title}>
            <span className="tool-group-title">{t(group.title)}</span>
            <div className="tool-group-tabs">
              {group.ids.map((id) => {
                const item = tabs.find((entry) => entry.id === id)!;
                return (
                  <button
                    key={item.id}
                    role="tab"
                    aria-selected={tab === item.id}
                    className={tab === item.id ? 'active' : ''}
                    onClick={() => setTab(item.id)}
                  >
                    <span>{item.symbol}</span>
                    {t(item.label)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {tab === 'letters' && <LettersTab {...tabProps} />}

      {tab === 'overrides' && <OverridesTab {...tabProps} />}

      {tab === 'compare' && <CompareTab {...tabProps} />}

      {tab === 'career' && <CareerTab {...tabProps} />}

      {tab === 'bulk' && <BulkTab {...tabProps} />}

      {tab === 'versions' && <VersionsTab {...tabProps} />}

      {tab === 'calendar' && <CalendarTab {...tabProps} />}

      {tab === 'regions' && <RegionsTab {...tabProps} />}

      {tab === 'portfolio' && <PortfolioTab {...tabProps} />}

      {tab === 'share' && <ShareTab {...tabProps} />}

      {tab === 'sync' && <SyncTab {...tabProps} />}

      {tab === 'templates' && <TemplatesTab {...tabProps} />}

      {tab === 'ocr' && <OcrTab {...tabProps} />}

      {tab === 'ai' && <AiTab {...tabProps} />}

      {tab === 'scholarships' && <ScholarshipsTab {...tabProps} />}
    </div>
  );
}
