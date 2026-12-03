import { resizeImageToDataUrl } from '../../utils';
import { REGION_PRESETS } from '../toolData';
import type { ToolTabProps } from '../toolTypes';

export function RegionsTab({ profile, state, setState, doc, updateDoc }: ToolTabProps) {
  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Region presets</h2>
            <p>Presets change paper size and photo defaults. Always follow the employer’s instructions.</p>
          </div>
        </div>
        <div className="region-preset-grid">
          {REGION_PRESETS.map((region) => (
            <button
              key={region.id}
              className={`region-preset ${doc.region === region.id ? 'selected' : ''}`}
              onClick={() => {
                updateDoc({ region: region.id, pageSize: region.paper, showPhoto: region.photo });
                setState((previous) => ({
                  ...previous,
                  preferences: { ...previous.preferences, region: region.id },
                }));
              }}
            >
              <strong>{region.name}</strong>
              <span>{region.description}</span>
              <small>
                {region.paper} · photo {region.photo ? 'optional / common' : 'off by default'}
              </small>
            </button>
          ))}
        </div>
        {doc.region && (
          <p className="tool-warning">{REGION_PRESETS.find((region) => region.id === doc.region)?.note}</p>
        )}
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={doc.showPhoto ?? Boolean(profile.basics.photoDataUrl)}
            onChange={(event) => updateDoc({ showPhoto: event.target.checked })}
          />{' '}
          Show profile photo in this CV
        </label>
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Institution / organisation branding</h2>
            <p>Optional logo and name line for campus clubs, counsellors and institutional templates.</p>
          </div>
        </div>
        <label className="form-field">
          <span>Institution name</span>
          <input
            className="text-input"
            value={doc.institutionBranding?.name || ''}
            onChange={(event) =>
              updateDoc({ institutionBranding: { ...doc.institutionBranding, name: event.target.value } })
            }
            placeholder="e.g. Career Services · Example University"
          />
        </label>
        <label className="form-field">
          <span>Logo image</span>
          <input
            className="text-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file)
                updateDoc({
                  institutionBranding: {
                    ...doc.institutionBranding,
                    name: doc.institutionBranding?.name || '',
                    logoDataUrl: await resizeImageToDataUrl(file, 400),
                  },
                });
            }}
          />
        </label>
        {doc.institutionBranding?.logoDataUrl && (
          <div className="brand-logo-preview">
            <img src={doc.institutionBranding.logoDataUrl} alt="Institution logo preview" />
            <button
              className="text-button"
              onClick={() =>
                updateDoc({
                  institutionBranding: {
                    name: doc.institutionBranding?.name || '',
                    logoDataUrl: undefined,
                  },
                })
              }
            >
              Remove logo
            </button>
          </div>
        )}
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={Boolean(state.preferences?.rtl)}
            onChange={(event) =>
              setState((previous) => ({
                ...previous,
                preferences: { ...previous.preferences, rtl: event.target.checked },
              }))
            }
          />{' '}
          Right-to-left interface mode (experimental; content layout may need manual adjustment)
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={Boolean(state.preferences?.easyRead)}
            onChange={(event) =>
              setState((previous) => ({
                ...previous,
                preferences: { ...previous.preferences, easyRead: event.target.checked },
              }))
            }
          />{' '}
          Easy-read font spacing
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={Boolean(state.preferences?.highContrast)}
            onChange={(event) =>
              setState((previous) => ({
                ...previous,
                preferences: { ...previous.preferences, highContrast: event.target.checked },
              }))
            }
          />{' '}
          High contrast interface
        </label>
        <label className="select-field">
          <span>Text size</span>
          <select
            value={state.preferences?.textScale || 'normal'}
            onChange={(event) =>
              setState((previous) => ({
                ...previous,
                preferences: {
                  ...previous.preferences,
                  textScale: event.target.value as 'normal' | 'large' | 'largest',
                },
              }))
            }
          >
            <option value="normal">Normal</option>
            <option value="large">Large</option>
            <option value="largest">Largest</option>
          </select>
        </label>
      </div>
      <div className="panel-card">
        <h2>Privacy and region reminders</h2>
        <ul className="tool-list">
          <li>Passport and national ID numbers remain off unless you add them yourself.</li>
          <li>A photo is not appropriate for every country or employer.</li>
          <li>These presets are guidance, not legal or immigration advice.</li>
        </ul>
      </div>
    </div>
  );
}
