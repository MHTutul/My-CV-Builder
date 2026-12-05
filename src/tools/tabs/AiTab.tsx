import { plainText } from '../../lib/richText';
import { useState } from 'react';
import { dataUrlParts } from '../../lib/files';
import { resizeImageToDataUrl } from '../../utils';
import { generateLetter, generateSop } from '../../lib/writing';
import type { ToolTabProps } from '../toolTypes';

/** Current Claude models; the first is the default. */
const AI_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (best quality)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (faster, lower cost)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (fastest, lowest cost)' },
] as const;
type AiModel = (typeof AI_MODELS)[number]['id'];
/** Models that accept server-side fallbacks, so a safety decline is retried on another model. */
const FALLBACK_MODELS: readonly AiModel[] = ['claude-opus-5-5', 'claude-sonnet-5-5'];

export function AiTab({ profile, doc, updateDoc, updateProfile, onNotice, shared }: ToolTabProps) {
  const { aiTask, setAiTask, referenceImage, setReferenceImagePreview } = shared;
  const [aiKey, setAiKey] = useState('');
  const [aiModel, setAiModel] = useState<AiModel>(AI_MODELS[0].id);
  const [aiConsent, setAiConsent] = useState(false);
  const [aiText, setAiText] = useState(doc.coverLetter || '');
  const [aiResult, setAiResult] = useState('');
  const [aiOriginal, setAiOriginal] = useState('');
  const [aiEntryId, setAiEntryId] = useState(
    profile.sections.flatMap((section) => section.entries)[0]?.id || '',
  );
  const [aiBusy, setAiBusy] = useState(false);
  const callAI = async (prompt: string, image?: { mediaType: string; data: string }) => {
    if (!aiKey.trim())
      throw new Error('Enter your Anthropic API key first. It is held in memory for this session only.');
    if (!aiConsent)
      throw new Error('Confirm that you want to send the displayed content to Anthropic before continuing.');
    // Loaded on first use so people who never use AI do not download the SDK.
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    // The key belongs to the person using this browser and is never stored; see the warning in the UI.
    const client = new Anthropic({ apiKey: aiKey.trim(), dangerouslyAllowBrowser: true });
    const content: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg'; data: string } }
    > = [];
    if (image)
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image.data } });
    content.push({ type: 'text', text: prompt });
    try {
      const useFallbacks = FALLBACK_MODELS.includes(aiModel);
      const response = await client.beta.messages.create({
        model: aiModel,
        max_tokens: 16000,
        messages: [{ role: 'user', content }],
        ...(useFallbacks
          ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
          : {}),
      });
      if (response.stop_reason === 'refusal')
        throw new Error(
          'The AI declined this request. Try rewording the text or asking for something smaller.',
        );
      const text = response.content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join('\n')
        .trim();
      if (!text) throw new Error('The AI returned no text. Please try again.');
      if (response.stop_reason === 'max_tokens')
        onNotice('The AI reply was cut short because it was very long. Review the end of the draft.');
      return text;
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError)
        throw new Error('The API key was not accepted. Check that it was copied completely.');
      if (error instanceof Anthropic.PermissionDeniedError)
        throw new Error('This API key is not allowed to use the selected model.');
      if (error instanceof Anthropic.RateLimitError)
        throw new Error('Too many AI requests right now. Wait a minute and try again.');
      if (error instanceof Anthropic.APIConnectionError)
        throw new Error('Could not reach the AI service. Check your internet connection.');
      if (error instanceof Anthropic.APIError) throw new Error(`AI request failed: ${error.message}`);
      throw error;
    }
  };
  const runAIWriter = async () => {
    setAiBusy(true);
    setAiResult('');
    try {
      const selectedEntry = profile.sections
        .flatMap((section) => section.entries)
        .find((entry) => entry.id === aiEntryId);
      const target =
        aiTask === 'summary'
          ? plainText(profile.summary)
          : aiTask === 'letter'
            ? doc.coverLetter || generateLetter(profile, doc.targetOrganization || '', doc.targetRole || '')
            : aiTask === 'sop'
              ? doc.statementOfPurpose ||
                generateSop(profile, doc.targetOrganization || '', doc.targetRole || '')
              : aiTask === 'bullet'
                ? plainText(selectedEntry?.bullets.join('\n')) || aiText
                : aiText;
      setAiOriginal(target);
      const prompt = `You are a careful career-writing assistant. Improve the provided text for clarity, specificity, and professional tone. Do not invent qualifications, metrics, awards, dates, or facts. Keep placeholders where evidence is missing. Return only the revised draft.\n\nTask: ${aiTask}\nApplicant context: ${JSON.stringify(
        {
          headline: profile.basics.headline,
          summary: plainText(profile.summary),
          education: profile.sections
            .filter((section) => ['education', 'research', 'projects'].includes(section.type))
            .flatMap((section) => section.entries)
            .slice(0, 6)
            .map((entry) => ({
              title: entry.title,
              organisation: entry.org,
              description: plainText(entry.description),
              bullets: entry.bullets.map(plainText),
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
      const entry = profile.sections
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
      // Re-encoded as a JPEG no larger than the model needs: BMP/TIFF scans are not accepted by the
      // API, and phone photos are often several MB.
      const dataUrl = await resizeImageToDataUrl(referenceImage, 1568, 0.9);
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
          <span>Model</span>
          <select value={aiModel} onChange={(event) => setAiModel(event.target.value as AiModel)}>
            {AI_MODELS.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label}
              </option>
            ))}
          </select>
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
              {profile.sections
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
