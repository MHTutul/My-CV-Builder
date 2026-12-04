import { explain } from '../../lib/errors';
import { useState } from 'react';
import { recognizeImageText } from '../../utils';
import { fileToDataUrl } from '../../lib/files';
import type { ToolTabProps } from '../toolTypes';

export function OcrTab({ doc, updateDoc, onNotice, shared }: ToolTabProps) {
  const {
    setTab,
    setAiTask,
    setPasteText,
    referenceImage,
    setReferenceImage,
    referenceImagePreview,
    setReferenceImagePreview,
  } = shared;
  const [ocrImage, setOcrImage] = useState<File | null>(null);
  const [ocrMode, setOcrMode] = useState<'job' | 'cv'>('job');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrResult, setOcrResult] = useState('');
  const runOCR = async () => {
    if (!ocrImage) {
      onNotice('Choose an image or screenshot first.');
      return;
    }
    setOcrBusy(true);
    setOcrResult('');
    try {
      const text = await recognizeImageText(ocrImage, 'eng+ben');
      setOcrResult(text);
      if (!text) {
        onNotice('No text was recognised. Try a sharper image with better contrast.');
        return;
      }
      if (ocrMode === 'job') {
        updateDoc({ targetPost: text });
        onNotice('OCR text was added to the job-match field. Check the result before using it.');
      } else {
        setPasteText(text);
        onNotice('OCR text is ready in the text-splitting tool. Review it before replacing your profile.');
      }
    } catch (error) {
      onNotice(
        explain(
          error,
          'The text in this picture could not be read',
          'Use a clear, straight photo or scan with dark text on a light background, or paste the text instead.',
        ),
      );
    } finally {
      setOcrBusy(false);
    }
  };
  const useImagePalette = async () => {
    if (!referenceImage) {
      onNotice('Choose a sample CV image first.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(referenceImage);
      setReferenceImagePreview(dataUrl);
      const image = new Image();
      image.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Could not open the selected image.'));
      });
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 48;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Image analysis is not supported in this browser.');
      context.drawImage(image, 0, 0, 48, 48);
      const pixels = context.getImageData(0, 0, 48, 48).data;
      const counts = new Map<string, number>();
      for (let index = 0; index < pixels.length; index += 4 * 3) {
        if (pixels[index + 3] < 100) continue;
        const r = Math.round(pixels[index] / 32) * 32;
        const g = Math.round(pixels[index + 1] / 32) * 32;
        const b = Math.round(pixels[index + 2] / 32) * 32;
        if (r > 224 && g > 224 && b > 224) continue;
        if (r < 25 && g < 25 && b < 25) continue;
        const color = `#${[r, g, b].map((value) => Math.max(0, Math.min(255, value)).toString(16).padStart(2, '0')).join('')}`;
        counts.set(color, (counts.get(color) || 0) + 1);
      }
      const colors = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([color]) => color);
      const primary = colors[0] || '#283c70';
      const accent = colors.find((color) => color !== primary) || '#4f78e8';
      updateDoc({
        theme: { ...doc.theme, primary, accent },
        templateId: image.width < image.height * 0.8 ? 'sidebar-dark' : 'header-band',
      });
      onNotice(
        'Approximate look applied from the image’s dominant colours and proportions. Original text and photo were not copied.',
      );
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not analyse the reference image.');
    }
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Read text from a screenshot or scanned CV</h2>
            <p>
              OCR runs in your browser. On first use, the OCR library and language data may download from a
              CDN.
            </p>
          </div>
          <span className="offline-badge">Local processing</span>
        </div>
        <label className="form-field">
          <span>Image or screenshot</span>
          <input
            className="text-input"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/bmp"
            onChange={(event) => {
              setOcrImage(event.target.files?.[0] || null);
              event.target.value = '';
            }}
          />
        </label>
        <label className="select-field">
          <span>Use extracted text for</span>
          <select value={ocrMode} onChange={(event) => setOcrMode(event.target.value as 'job' | 'cv')}>
            <option value="job">Job or scholarship match</option>
            <option value="cv">Old CV / profile parsing</option>
          </select>
        </label>
        <button className="button button-primary" disabled={ocrBusy} onClick={() => void runOCR()}>
          {ocrBusy ? 'Reading image…' : 'Run OCR'}
        </button>
        {ocrResult && (
          <label className="form-field top-gap">
            <span>Recognised text (review it)</span>
            <textarea
              className="text-area tool-large-textarea"
              value={ocrResult}
              onChange={(event) => setOcrResult(event.target.value)}
            />
          </label>
        )}
        {ocrMode === 'cv' && ocrResult && (
          <button className="button button-light" onClick={() => setTab('bulk')}>
            Review parsed fields in Bulk / paste tool
          </button>
        )}
        <p className="tool-warning">
          OCR accuracy depends on image quality, language data and handwriting. No image is uploaded to an OCR
          service by this app; the first language-model download does use a CDN.
        </p>
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Use this look from an image</h2>
            <p>Approximate the colour palette and general layout from a sample CV or blank template image.</p>
          </div>
        </div>
        <label className="form-field">
          <span>Reference image</span>
          <input
            className="text-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              setReferenceImage(file);
              setReferenceImagePreview('');
              event.target.value = '';
            }}
          />
        </label>
        {referenceImagePreview && (
          <div className="reference-image-preview">
            <img src={referenceImagePreview} alt="Selected reference CV" />
          </div>
        )}
        <div className="tool-button-row">
          <button className="button button-primary" onClick={() => void useImagePalette()}>
            Approximate look locally
          </button>
          <button
            className="button button-light"
            onClick={() => {
              setTab('ai');
              setAiTask('rewrite');
            }}
          >
            Use optional AI vision
          </button>
        </div>
        <p className="tool-warning">
          This applies a similar palette and broad layout only. It does not reproduce a proprietary template
          exactly, and the original person's text and photo are not copied into your profile.
        </p>
      </div>
    </div>
  );
}
