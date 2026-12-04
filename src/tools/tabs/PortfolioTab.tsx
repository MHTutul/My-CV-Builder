import { explain } from '../../lib/errors';
import { useState } from 'react';
import {
  downloadJSON,
  exportMarkdownCV,
  exportStandalonePortfolio,
  slugify,
  toJSONResume,
} from '../../utils';
import type { ToolTabProps } from '../toolTypes';
import { exportCvImages } from '../../lib/imageExport';

export function PortfolioTab({ profile, doc, onNotice }: ToolTabProps) {
  const [portfolioTitle, setPortfolioTitle] = useState(`${profile.basics.name || 'My'} portfolio`);
  const downloadShareFile = () => {
    const snapshot = {
      schemaVersion: 1,
      profile: profile,
      documents: [doc],
      activeDocId: doc.id,
      applications: [],
      savedTemplates: [],
    };
    downloadJSON(snapshot, `${slugify(doc.name)}.cvstudio.json`);
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Export a personal portfolio website</h2>
            <p>Creates a self-contained HTML page you can host on GitHub Pages or send as a file.</p>
          </div>
          <span className="offline-badge">No server required</span>
        </div>
        <label className="form-field">
          <span>Portfolio title</span>
          <input
            className="text-input"
            value={portfolioTitle}
            onChange={(event) => setPortfolioTitle(event.target.value)}
          />
        </label>
        <div className="tool-button-row">
          <button
            className="button button-primary"
            onClick={() =>
              exportStandalonePortfolio(profile, doc.purposeId, `${slugify(portfolioTitle)}.html`, doc)
            }
          >
            Download portfolio HTML
          </button>
          <button
            className="button button-light"
            onClick={() =>
              exportCvImages(profile, doc, `${profile.basics.name || doc.name}-cv`)
                .then((pages) =>
                  onNotice(
                    pages > 1
                      ? `Saved ${pages} page images in one ZIP file. For applications, send the PDF: images cannot be read by hiring software.`
                      : 'CV image saved. For applications, send the PDF: images cannot be read by hiring software.',
                  ),
                )
                .catch((error) =>
                  onNotice(
                    explain(
                      error,
                      'The picture of the CV could not be made',
                      'Try again, or use Download PDF.',
                    ),
                  ),
                )
            }
          >
            Download CV as PNG
          </button>
          <button
            className="button button-light"
            onClick={() => exportMarkdownCV(profile, doc.purposeId, `${slugify(doc.name)}.md`, doc)}
          >
            Download Markdown
          </button>
          <button
            className="button button-light"
            onClick={() =>
              downloadJSON(
                toJSONResume(profile, doc.purposeId, doc),
                `${slugify(profile.basics.name || 'resume')}-json-resume.json`,
              )
            }
          >
            JSON Resume
          </button>
        </div>
        <p className="tool-warning">
          The PNG exporter produces a clean, text-rendered image layout; it may not exactly match every custom
          designer element. HTML is a static portfolio file and is not automatically hosted.
        </p>
      </div>
      <div className="panel-card">
        <h2>Share by file</h2>
        <p className="muted-copy">
          A project file is the most reliable way to move a long or photo-heavy CV between devices.
        </p>
        <button className="button button-primary" onClick={downloadShareFile}>
          Download this CV as a project file
        </button>
      </div>
    </div>
  );
}
