import { createRoot } from 'react-dom/client';
import { CVPreview } from '../components/CVPreview';
import { PAGE_HEIGHT_PX } from '../components/PageBreaks';
import type { CvDocument, Profile } from '../types';
import { downloadBlob, slugify } from '../utils';

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Saves the CV as PNG images of exactly what the preview shows: the real design, fonts and
 * pictures, one image per page (several pages come as one ZIP file). Screen-only hints such as
 * "Your Name" are left out. An image is not readable by hiring software; send the PDF for
 * applications.
 */
export async function exportCvImages(profile: Profile, doc: CvDocument, baseName: string): Promise<number> {
  const { toCanvas } = await import('html-to-image');
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;pointer-events:none;';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    root.render(
      <CVPreview
        profile={profile}
        doc={doc}
        onSelectSection={() => undefined}
        onUpdateBasics={() => undefined}
        onUpdateSummary={() => undefined}
      />,
    );
    await nextFrame();
    await nextFrame();
    await document.fonts?.ready;
    const paper = host.querySelector<HTMLElement>('.cv-paper');
    if (!paper) throw new Error('The CV could not be turned into a picture. Try again, or use Download PDF.');
    await Promise.all(
      [...paper.querySelectorAll('img')].map((image) =>
        image.complete ? undefined : image.decode().catch(() => undefined),
      ),
    );
    const ratio = 2;
    const canvas = await toCanvas(paper, {
      pixelRatio: ratio,
      backgroundColor: '#ffffff',
      // Screen-only parts are not part of the CV.
      filter: (node) =>
        !(node instanceof HTMLElement) ||
        !(
          node.classList.contains('cv-placeholder') ||
          node.classList.contains('custom-placeholder') ||
          node.classList.contains('cv-page-footer') ||
          node.classList.contains('no-print')
        ),
    });
    const pageHeight = PAGE_HEIGHT_PX[doc.pageSize] * ratio;
    const pages = Math.max(1, Math.ceil((canvas.height - 2 * ratio) / pageHeight));
    const blobs: Blob[] = [];
    for (let index = 0; index < pages; index += 1) {
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = pageHeight;
      const context = slice.getContext('2d')!;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, slice.width, slice.height);
      context.drawImage(canvas, 0, -index * pageHeight);
      blobs.push(
        await new Promise<Blob>((resolve, reject) =>
          slice.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed.'))),
            'image/png',
          ),
        ),
      );
    }
    const name = slugify(baseName);
    if (blobs.length === 1) downloadBlob(blobs[0], `${name}.png`);
    else {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      blobs.forEach((blob, index) => zip.file(`${name}-page-${index + 1}.png`, blob));
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `${name}-pages.zip`);
    }
    return blobs.length;
  } finally {
    root.unmount();
    host.remove();
  }
}
