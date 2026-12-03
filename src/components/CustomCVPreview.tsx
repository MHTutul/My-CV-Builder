import type { CSSProperties } from 'react';
import { defaultDesignStyles, resolveElement } from '../designStyles';
import { ElementContent, elementStyle } from '../designer/ElementView';
import type { CvDocument, Profile } from '../types';
import { resolveProfileForCv } from '../utils';

export function CustomCVPreview({
  profile,
  doc,
  style,
}: {
  profile: Profile;
  doc: CvDocument;
  style: CSSProperties;
}) {
  const styles = doc.designStyles ?? defaultDesignStyles();
  // What this CV shows: hidden entries and a turned-off photo must not appear in the design.
  const shown = resolveProfileForCv(profile, doc);
  const pageWidth = { A4: 794, Letter: 816, Legal: 816, A5: 559 }[doc.pageSize];
  return (
    <div className={`cv-paper custom-paper paper-${doc.pageSize.toLowerCase()}`} style={style}>
      {doc.institutionBranding?.name && (
        <div className="cv-institution-brand">
          {doc.institutionBranding.logoDataUrl && <img src={doc.institutionBranding.logoDataUrl} alt="" />}
          <span>{doc.institutionBranding.name}</span>
        </div>
      )}
      {doc.designElements.map((raw, index) => {
        const element = resolveElement(raw, doc.theme, styles);
        return (
          <div
            key={element.id}
            className={`custom-element custom-${element.kind}`}
            style={elementStyle(element, doc.theme, index + 1, styles)}
          >
            <ElementContent element={element} profile={shown} theme={doc.theme} pageWidth={pageWidth} />
          </div>
        );
      })}
      {doc.designElements.length === 0 && (
        <div className="custom-empty-state">
          <strong>Your blank canvas</strong>
          <span>Open Designer to add text, fields, shapes and sections.</span>
        </div>
      )}
    </div>
  );
}
