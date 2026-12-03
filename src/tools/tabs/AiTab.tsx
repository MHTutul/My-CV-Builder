import { useState } from 'react';
import { fileToDataUrl, dataUrlParts } from '../../lib/files';
import { generateLetter, generateSop } from '../../lib/writing';
import type { ToolTabProps } from '../toolTypes';

export function AiTab({ state, doc, updateDoc, updateProfile, onNotice, shared }: ToolTabProps) {
  const { aiTask, setAiTask, referenceImage, setReferenceImagePreview } = shared;
  const [aiKey, setAiKey] = useState('');
  const [aiModel, setAiModel] = useState('claude-3-5-haiku-latest');
  const [aiConsent, setAiConsent] = useState(false);
  const [aiText, setAiText] = useState(doc.coverLetter || '');
  const [aiResult, setAiResult] = useState('');
  const [aiOriginal, setAiOriginal] = useState('');
  const [aiEntryId, setAiEntryId] = useState(
    state.profile.sections.flatMap((section) => section.entries)[0]?.id || '',
  );
  const [aiBusy, setAiBusy] = useState(false);
  const callAI = async (prompt: string, image?: { mediaType: string; data: string }) => {
    if (!aiKey.trim())
      throw new Error('Enter your Anthropic API key first. It is held in memory for this session only.');
    if (!aiConsent)
      throw new Error('Confirm that you want to send the displayed content to Anthropic before continuing.');
    const content: Array<Record<string, unknown>> = [];
    if (image)
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: image.mediaType, data: image.data },
      });
    content.push({ type: 'text', text: prompt });
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': aiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: aiModel.trim() || 'claude-3-5-haiku-latest',
        max_tokens: 1800,
        messages: [{ role: 'user', content }],
      }),
    });
    const result = (await response.json()) as {
      content?: { type: string; text?: string }[];
      error?: { message?: string };
    };
    if (!response.ok) throw new Error(result.error?.message || `AI request failed (${response.status}).`);
    return (result.content || [])
      .filter((item) => item.type === 'text')
      .map((item) => item.text || '')
      .join('\n')
      .trim();
  };
  const runAIWriter = async () => {
    setAiBusy(true);
    setAiResult('');
    try {
      const selectedEntry = state.profile.sections
        .flatMap((section) => section.entries)
        .find((entry) => entry.id === aiEntryId);
      const target =
        aiTask === 'summary'
          ? state.profile.summary
          : aiTask === 'letter'
            ? doc.coverLetter ||
              generateLetter(state.profile, doc.targetOrganization || '', doc.targetRole || '')
            : aiTask === 'sop'
              ? doc.statementOfPurpose ||
                generateSop(state.profile, doc.targetOrganization || '', doc.targetRole || '')
              : aiTask === 'bullet'
                ? selectedEntry?.bullets.join('\n') || aiText
                : aiText;
      setAiOriginal(target);
      const prompt = `You are a careful career-writing assistant. Improve the provided text for clarity, specificity, and professional tone. Do not invent qualifications, metrics, awards, dates, or facts. Keep placeholders where evidence is missing. Return only the revised draft.\n\nTask: ${aiTask}\nApplicant context: ${JSON.stringify(
        {
          headline: state.profile.basics.headline,
          summary: state.profile.summary,
          education: state.profile.sections
            .filter((section) => ['education', 'research', 'projects'].includes(section.type))
            .flatMap((section) => section.entries)
            .slice(0, 6)
            .map((entry) => ({
              title: entry.title,
              organisation: entry.org,
              description: entry.description,
              bullets: entry.bullets,
            })),
        },
      )}\n\nText to improve:\n${target}`;
      const result = await callAI(prompt);
      setAiResult(result);
      onNotice('AI draft is ready to review. It has not changed your CV yet.');
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'AI request failed.');
    } finally {
      setAiBusy(false);
    }
  };
  const acceptAI = () => {
    if (!aiResult.trim()) return;
    if (aiTask === 'summary') updateProfile((profile) => ({ ...profile, summary: aiResult }));
    else if (aiTask === 'letter') updateDoc({ coverLetter: aiResult });
    else if (aiTask === 'sop') updateDoc({ statementOfPurpose: aiResult });
    else if (aiTask === 'bullet') {
      const entry = state.profile.sections
        .flatMap((section) => section.entries)
        .find((item) => item.id === aiEntryId);
      if (!entry) {
        onNotice('Choose an entry before accepting this bullet rewrite.');
        return;
      }
      const override = doc.entryOverrides?.[entry.id] || {};
      updateDoc({
        entryOverrides: {
          ...(doc.entryOverrides || {}),
          [entry.id]: {
            ...override,
            bullets: aiResult
              .split('\n')
              .map((line) => line.replace(/^\s*[-*•]\s*/, '').trim())
              .filter(Boolean),
          },
        },
      });
    } else setAiText(aiResult);
    onNotice('Accepted the AI draft. Review it for accuracy before submitting.');
  };
  const analyzeImageWithAI = async () => {
    if (!referenceImage) {
      onNotice('Choose a reference CV image first.');
      return;
    }
    setAiBusy(true);
    try {
      const dataUrl = await fileToDataUrl(referenceImage);
      setReferenceImagePreview(dataUrl);
      const image = dataUrlParts(dataUrl);
      const prompt =
        'Analyze this sample CV design only. Do not transcribe or retain any person’s personal information. Return strict JSON with keys: primaryColor (hex), accentColor (hex), layout (one of "single-column", "sidebar", "header-band"), fontStyle (one of "sans", "serif"), and notes (short string). This is an approximate visual classification, not an exact reconstruction.';
      const result = await callAI(prompt, image);
      setAiResult(result);
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as {
          primaryColor?: string;
          accentColor?: string;
          layout?: string;
          fontStyle?: string;
        };
        const colorPattern = /^#[0-9a-f]{6}$/i;
        const primary =
          parsed.primaryColor && colorPattern.test(parsed.primaryColor)
            ? parsed.primaryColor
            : doc.theme.primary;
        const accent =
          parsed.accentColor && colorPattern.test(parsed.accentColor) ? parsed.accentColor : doc.theme.accent;
        const templateId =
          parsed.layout === 'sidebar'
            ? 'sidebar-dark'
            : parsed.layout === 'header-band'
              ? 'header-band'
              : 'modern-minimal';
        updateDoc({
          theme: { ...doc.theme, primary, accent, font: parsed.fontStyle === 'serif' ? 'Georgia' : 'Inter' },
          templateId,
        });
        onNotice(
          'AI suggested a style approximation and applied it. Original text and photo were not copied.',
        );
      }
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'AI image analysis failed.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Optional AI writing and design help</h2>
            <p>
              Bring your own Anthropic API key. The key is held in component memory and is not saved with your
              CV.
            </p>
          </div>
          <span className="offline-badge">Opt-in only</span>
        </div>
        <label className="form-field">
          <span>Anthropic API key</span>
          <input
            className="text-input"
            type="password"
            autoComplete="off"
            value={aiKey}
            onChange={(event) => setAiKey(event.target.value)}
            placeholder="sk-ant-…"
          />
        </label>
        <label className="form-field">
          <span>Model ID</span>
          <input
            className="text-input"
            value={aiModel}
            onChange={(event) => setAiModel(event.target.value)}
          />
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(event) => setAiConsent(event.target.checked)}
          />{' '}
          I understand that pressing an AI action sends the shown prompt and selected CV context to Anthropic
          under its API terms.
        </label>
        <p className="tool-warning">
          Never enter an API key on a shared or untrusted device. Direct browser API use exposes the key to
          the current browser session and may be restricted by provider policy. For a public production app, a
          secure, non-logging server proxy is safer.
        </p>
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Improve a draft</h2>
            <p>AI suggestions appear separately and are not accepted automatically.</p>
          </div>
        </div>
        <label className="select-field">
          <span>What should the assistant work on?</span>
          <select value={aiTask} onChange={(event) => setAiTask(event.target.value as typeof aiTask)}>
            <option value="rewrite">The text below</option>
            <option value="summary">Professional summary</option>
            <option value="letter">Cover letter</option>
            <option value="sop">Statement of purpose</option>
            <option value="bullet">Achievement bullet (CV-only override)</option>
          </select>
        </label>
        {aiTask === 'bullet' && (
          <label className="select-field">
            <span>CV entry to update</span>
            <select value={aiEntryId} onChange={(event) => setAiEntryId(event.target.value)}>
              {state.profile.sections
                .flatMap((section) => section.entries.map((entry) => ({ entry, section: section.title })))
                .map(({ entry, section }) => (
                  <option value={entry.id} key={entry.id}>
                    {section}: {entry.title || entry.org || 'Untitled entry'}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label className="form-field">
          <span>Text to improve (for “text below” or “achievement bullet”)</span>
          <textarea
            className="text-area tool-large-textarea"
            value={aiText}
            onChange={(event) => setAiText(event.target.value)}
            placeholder="Paste the draft or bullet you want to improve."
          />
        </label>
        <button className="button button-primary" disabled={aiBusy} onClick={() => void runAIWriter()}>
          {aiBusy ? 'Asking AI…' : 'Generate suggestion'}
        </button>
        {aiResult && (
          <div className="generated-copy">
            <div className="ai-diff-grid">
              <div>
                <strong>Original</strong>
                <pre>{aiOriginal || '(empty)'}</pre>
              </div>
              <div>
                <strong>Suggestion</strong>
                <pre>{aiResult}</pre>
              </div>
            </div>
            <label className="form-field">
              <span>Editable suggestion — review before accepting</span>
              <textarea
                className="text-area tool-large-textarea"
                value={aiResult}
                onChange={(event) => setAiResult(event.target.value)}
              />
            </label>
            <div className="tool-button-row">
              <button className="button button-primary" onClick={acceptAI}>
                Accept suggestion
              </button>
              <button className="button button-light" onClick={() => setAiResult('')}>
                Reject
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Analyze a reference design with AI vision</h2>
            <p>The image is sent only after you confirm consent above and press the action.</p>
          </div>
        </div>
        <button
          className="button button-primary"
          disabled={aiBusy || !referenceImage}
          onClick={() => void analyzeImageWithAI()}
        >
          {aiBusy ? 'Analyzing…' : 'Analyze selected reference image'}
        </button>
        <p className="muted-copy">
          Select an image in the OCR / use a look tab first. AI returns an approximate layout classification
          and palette; it does not create a pixel-perfect clone.
        </p>
      </div>
    </div>
  );
}
