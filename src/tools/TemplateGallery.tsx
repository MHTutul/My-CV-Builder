import { useState } from 'react';
import type { CvDocument } from '../types';
import { TEMPLATES, makeId } from '../data';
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
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [publicTemplates, setPublicTemplates] = useState<
    { id: string; description: string; url: string; filename: string }[]
  >([]);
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
        name: templateName.trim() || 'CV Studio template',
        templateId: doc.templateId,
        theme: doc.theme,
        designElements: doc.designElements,
      },
      `${slugify(templateName)}.cvtemplate.json`,
    );
  };

  const importTemplate = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as {
        name?: string;
        templateId?: string;
        theme?: CvDocument['theme'];
        designElements?: CvDocument['designElements'];
      };
      if (!parsed.theme || !Array.isArray(parsed.designElements))
        throw new Error('The file does not look like a CV Studio template.');
      const item = {
        id: makeId(),
        name: parsed.name || file.name.replace(/\.cvtemplate\.json$/i, ''),
        templateId: parsed.templateId || 'custom',
        theme: parsed.theme,
        designElements: parsed.designElements,
      };
      setState((previous) => ({ ...previous, savedTemplates: [...(previous.savedTemplates || []), item] }));
      onNotice('Template imported. It is saved locally and can be applied to any CV.');
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Template import failed.');
    }
  };

  const browsePublic = async () => {
    setGalleryLoading(true);
    try {
      const response = await fetch('https://api.github.com/gists/public?per_page=100', {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) throw new Error(`GitHub template gallery request failed (${response.status}).`);
      const gists = (await response.json()) as {
        id: string;
        description?: string;
        html_url: string;
        files: Record<string, { filename?: string }>;
      }[];
      setPublicTemplates(
        gists
          .flatMap((gist) =>
            Object.keys(gist.files || {})
              .filter((name) => name.endsWith('.cvtemplate.json'))
              .map((filename) => ({
                id: gist.id,
                description: gist.description || 'Community template',
                url: gist.html_url,
                filename,
              })),
          )
          .slice(0, 12),
      );
      if (
        !gists.some((gist) => Object.keys(gist.files || {}).some((name) => name.endsWith('.cvtemplate.json')))
      )
        onNotice(
          'No public CV Studio templates were found in the latest public Gist page. You can import a template file or publish one.',
        );
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not browse public templates.');
    } finally {
      setGalleryLoading(false);
    }
  };

  const loadPublic = async (gistId: string, filename: string) => {
    try {
      const response = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) throw new Error('Could not load this public template.');
      const gist = (await response.json()) as { files: Record<string, { content?: string }> };
      const content = gist.files?.[filename]?.content;
      if (!content) throw new Error('This template file has no readable content.');
      const parsed = JSON.parse(content) as {
        name?: string;
        templateId?: string;
        theme?: CvDocument['theme'];
        designElements?: CvDocument['designElements'];
      };
      if (!parsed.theme || !Array.isArray(parsed.designElements))
        throw new Error('The public file is not a valid CV Studio template.');
      const item = {
        id: makeId(),
        name: parsed.name || filename,
        templateId: parsed.templateId || 'custom',
        theme: parsed.theme,
        designElements: parsed.designElements,
      };
      setState((previous) => ({ ...previous, savedTemplates: [...(previous.savedTemplates || []), item] }));
      onNotice(`Imported “${item.name}” from a public Gist. Review its content before using it.`);
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not import the public template.');
    }
  };

  const publishCurrent = async () => {
    if (!publicToken.trim()) {
      onNotice('Enter a GitHub token with gist permission to publish a template.');
      return;
    }
    try {
      const body = {
        description: `CV Studio template: ${templateName.trim() || doc.templateId}`,
        public: true,
        files: {
          [`${slugify(templateName) || 'cv-studio-template'}.cvtemplate.json`]: {
            content: JSON.stringify(
              {
                schemaVersion: 1,
                name: templateName.trim() || doc.templateId,
                templateId: doc.templateId,
                theme: doc.theme,
                designElements: doc.designElements,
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
          <button
            className="button button-light"
            onClick={() => void browsePublic()}
            disabled={galleryLoading}
          >
            {galleryLoading ? 'Loading public gallery…' : 'Browse recent public templates'}
          </button>
        </div>
        <p className="tool-warning">
          Public Gists are not moderated by CV Studio and may be visible to anyone. Inspect a template before
          applying it. The app itself does not host a central gallery.
        </p>
        {publicTemplates.length > 0 && (
          <div className="saved-template-list">
            {publicTemplates.map((item) => (
              <div className="saved-template-row" key={`${item.id}-${item.filename}`}>
                <div>
                  <strong>{item.filename}</strong>
                  <small>{item.description}</small>
                </div>
                <button
                  className="button button-small button-light"
                  onClick={() => void loadPublic(item.id, item.filename)}
                >
                  Import
                </button>
                <a href={item.url} target="_blank" rel="noreferrer">
                  View
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
