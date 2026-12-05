import { useState } from 'react';
import { TEMPLATES, makeId } from '../data';
import { normalizeTemplate } from '../state';
import { downloadJSON, slugify } from '../utils';
import type { AdvancedToolsProps } from './toolTypes';
import { clone } from '../lib/files';

export function TemplateGallery({
  state,
  setState,
  doc,
  updateDoc,
  onNotice,
}: Pick<AdvancedToolsProps, 'state' | 'setState' | 'doc' | 'updateDoc' | 'onNotice'>) {
  const [templateName, setTemplateName] = useState('My reusable template');
  const [publicToken, setPublicToken] = useState('');
  const [gistLink, setGistLink] = useState('');
  const [gistLoading, setGistLoading] = useState(false);
  const saved = state.savedTemplates || [];

  const saveCurrent = () => {
    const item = {
      id: makeId(),
      name: templateName.trim() || 'My template',
      templateId: doc.templateId,
      theme: clone(doc.theme),
      designElements: clone(doc.designElements),
    };
    setState((previous) => ({ ...previous, savedTemplates: [...(previous.savedTemplates || []), item] }));
    onNotice('Saved this design to your local template gallery.');
  };

  const exportCurrent = () => {
    downloadJSON(
      {
        schemaVersion: 1,
        name: templateName.trim() || 'CV Builder template',
        templateId: doc.templateId,
        theme: doc.theme,
        designElements: doc.designElements,
      },
      `${slugify(templateName)}.cvtemplate.json`,
    );
  };

  const importTemplate = async (file: File) => {
    try {
      // Validated like any other imported data, so a broken file cannot break the designer.
      const template = normalizeTemplate(JSON.parse(await file.text()));
      if (!template) throw new Error('The file does not look like a CV Builder template.');
      const item = {
        ...template,
        name:
          template.name === 'Imported template'
            ? file.name.replace(/\.cvtemplate\.json$/i, '')
            : template.name,
      };
      setState((previous) => ({ ...previous, savedTemplates: [...(previous.savedTemplates || []), item] }));
      onNotice('Template imported. It is saved locally and can be applied to any CV.');
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Template import failed.');
    }
  };

  // GitHub has no search for public Gists by file type, so templates are shared by link.
  const importFromGist = async () => {
    const gistId = gistLink.trim().match(/([0-9a-f]{20,})\/?(?:#.*)?$/i)?.[1];
    if (!gistId) {
      onNotice('Paste a Gist link such as https://gist.github.com/name/1a2b3c… or just its ID.');
      return;
    }
    setGistLoading(true);
    try {
      const response = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) throw new Error(`Could not load this Gist (${response.status}).`);
      const gist = (await response.json()) as { files?: Record<string, { content?: string }> };
      const [filename, file] =
        Object.entries(gist.files || {}).find(([name]) => name.endsWith('.cvtemplate.json')) || [];
      if (!filename || !file?.content) throw new Error('This Gist has no .cvtemplate.json file.');
      const template = normalizeTemplate(JSON.parse(file.content));
      if (!template) throw new Error('The Gist file is not a valid CV Builder template.');
      const item = { ...template, name: template.name === 'Imported template' ? filename : template.name };
      setState((previous) => ({ ...previous, savedTemplates: [...(previous.savedTemplates || []), item] }));
      setGistLink('');
      onNotice(`Imported “${item.name}” from a public Gist. Review it before using it.`);
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not import the public template.');
    } finally {
      setGistLoading(false);
    }
  };

  const publishCurrent = async () => {
    if (!publicToken.trim()) {
      onNotice('Enter a GitHub token with gist permission to publish a template.');
      return;
    }
    const hasText = doc.designElements.some((element) => element.kind === 'text' && element.text?.trim());
    if (
      !window.confirm(
        `Publish this design publicly? Anyone can see it.${hasText ? ' Free text you typed on the canvas is included, so remove anything personal first.' : ''} Photos and pictures are removed before publishing; fields like your name are not included.`,
      )
    )
      return;
    // A template is a look, not a person: never publish pictures (often the user's own photo).
    const designElements = doc.designElements.map(({ imageDataUrl: _image, ...element }) => element);
    try {
      const body = {
        description: `CV Builder template: ${templateName.trim() || doc.templateId}`,
        public: true,
        files: {
          [`${slugify(templateName) || 'cv-studio-template'}.cvtemplate.json`]: {
            content: JSON.stringify(
              {
                schemaVersion: 1,
                name: templateName.trim() || doc.templateId,
                templateId: doc.templateId,
                theme: doc.theme,
                designElements,
              },
              null,
              2,
            ),
          },
        },
      };
      const response = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${publicToken.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!response.ok)
        throw new Error(`Publish failed (${response.status}). Check the token's gist permission.`);
      const gist = (await response.json()) as { html_url: string };
      onNotice(
        `Template published publicly: ${gist.html_url}. Anyone with the link can view its design JSON.`,
      );
      setPublicToken('');
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not publish this template.');
    }
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>20 built-in templates</h2>
            <p>Choose a design, then adjust its theme in the Designer.</p>
          </div>
          <span className="offline-badge">Editable</span>
        </div>
        <div className="tool-template-grid">
          {TEMPLATES.map((template) => (
            <button
              className={`tool-template-card ${doc.templateId === template.id ? 'selected' : ''}`}
              key={template.id}
              onClick={() => updateDoc({ templateId: template.id })}
            >
              <div className={`template-mini-art art-${template.id}`}>
                <span />
                <i />
                <i />
                <i />
                <b />
              </div>
              <strong>{template.name}</strong>
              <span>
                {template.category} · ATS {template.ats}
              </span>
              <small>{template.description}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Your template gallery</h2>
            <p>Templates are data-only JSON files, never executable code.</p>
          </div>
        </div>
        <div className="tool-form-grid">
          <label className="form-field">
            <span>Template name</span>
            <input
              className="text-input"
              value={templateName}
              onChange={(event) => setTemplateName(event.target.value)}
            />
          </label>
          <div className="tool-button-row">
            <button className="button button-primary" onClick={saveCurrent}>
              Save current look
            </button>
            <button className="button button-light" onClick={exportCurrent}>
              Export .cvtemplate.json
            </button>
            <label className="button button-light file-button">
              Import template
              <input
                type="file"
                accept=".json,.cvtemplate.json,application/json"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void importTemplate(file);
                }}
              />
            </label>
          </div>
        </div>
        {saved.length > 0 && (
          <div className="saved-template-list">
            {saved.map((item) => (
              <div className="saved-template-row" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.templateId} · saved on this device</small>
                </div>
                <button
                  className="button button-small button-light"
                  onClick={() =>
                    updateDoc({
                      templateId: item.templateId,
                      theme: clone(item.theme),
                      designElements: clone(item.designElements),
                    })
                  }
                >
                  Apply
                </button>
                <button
                  className="text-button"
                  onClick={() =>
                    downloadJSON(
                      {
                        schemaVersion: 1,
                        name: item.name,
                        templateId: item.templateId,
                        theme: item.theme,
                        designElements: item.designElements,
                      },
                      `${slugify(item.name)}.cvtemplate.json`,
                    )
                  }
                >
                  Export
                </button>
                <button
                  className="text-button"
                  onClick={() =>
                    setState((previous) => ({
                      ...previous,
                      savedTemplates: (previous.savedTemplates || []).filter(
                        (template) => template.id !== item.id,
                      ),
                    }))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Community exchange via public GitHub Gists</h2>
            <p>Optional public sharing. Only publish designs you have permission to share.</p>
          </div>
        </div>
        <label className="form-field">
          <span>GitHub token (used only for this action)</span>
          <input
            className="text-input"
            type="password"
            autoComplete="off"
            value={publicToken}
            onChange={(event) => setPublicToken(event.target.value)}
            placeholder="Token with gist permission"
          />
        </label>
        <div className="tool-button-row">
          <button className="button button-primary" onClick={() => void publishCurrent()}>
            Publish current template publicly
          </button>
        </div>
        <p className="tool-warning">
          Public Gists are not moderated by CV Builder and may be visible to anyone. Inspect a template before
          applying it. The app itself does not host a central gallery.
        </p>
        <label className="form-field top-gap">
          <span>Import a template someone shared with you (Gist link or ID)</span>
          <input
            className="text-input"
            value={gistLink}
            onChange={(event) => setGistLink(event.target.value)}
            placeholder="https://gist.github.com/…"
          />
        </label>
        <button
          className="button button-light"
          onClick={() => void importFromGist()}
          disabled={gistLoading || !gistLink.trim()}
        >
          {gistLoading ? 'Importing…' : 'Import from Gist'}
        </button>
      </div>
    </div>
  );
}
