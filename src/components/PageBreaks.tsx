import { useEffect, useState, type RefObject } from 'react';
import type { PageSize } from '../types';

/** Page heights in CSS pixels at 96 dpi, matching the printed page. */
export const PAGE_HEIGHT_PX: Record<PageSize, number> = { A4: 1123, Letter: 1056, Legal: 1344, A5: 794 };
const PAGE_WIDTH_PX: Record<PageSize, number> = { A4: 794, Letter: 816, Legal: 816, A5: 559 };

/**
 * Measures the rendered CV and marks where each printed page will start. The count is measured
 * from the real layout (fonts, tables, pictures included), not estimated from word counts.
 * The markers are for the screen only and never print.
 */
export function PageBreaks({
  container,
  pageSize,
  watch,
  onPages,
}: {
  container: RefObject<HTMLElement | null>;
  pageSize: PageSize;
  /** Anything that changes the CV's content or look, so the measurement is redone. */
  watch: unknown;
  onPages: (pages: number) => void;
}) {
  const [marks, setMarks] = useState<number[]>([]);
  useEffect(() => {
    const host = container.current;
    const paper = host?.querySelector<HTMLElement>('.cv-paper');
    if (!host || !paper) return;
    const measure = () => {
      // The preview may be shown smaller than the real page; scale the page height to match.
      const scale = paper.offsetWidth / PAGE_WIDTH_PX[pageSize] || 1;
      const pageHeight = PAGE_HEIGHT_PX[pageSize] * scale;
      const pages = Math.max(1, Math.ceil((paper.scrollHeight - 2) / pageHeight));
      setMarks(Array.from({ length: pages - 1 }, (_, index) => paper.offsetTop + pageHeight * (index + 1)));
      onPages(pages);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paper);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [container, pageSize, watch, onPages]);
  return (
    <>
      {marks.map((top, index) => (
        <div key={index} className="page-break-marker no-print" style={{ top }} aria-hidden="true">
          <span>Page {index + 2} starts here</span>
        </div>
      ))}
    </>
  );
}
