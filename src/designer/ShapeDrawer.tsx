import { useEffect, useRef, useState } from 'react';
import type { ShapePoint } from '../types';

/**
 * Draws a new shape: click to place corners, then click the first corner, double-click or press
 * Enter to finish. Hold Shift for straight lines at 45° steps. Escape cancels, Backspace removes
 * the last corner. Coordinates are percent of the page (the designer overlay's own coordinates).
 */
export function ShapeDrawer({
  pageAspect,
  onFinish,
  onCancel,
}: {
  pageAspect: number;
  onFinish: (box: { x: number; y: number; w: number; h: number }, points: ShapePoint[]) => void;
  onCancel: () => void;
}) {
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const live = useRef(points);
  live.current = points;

  const locate = (event: { clientX: number; clientY: number; shiftKey: boolean }) => {
    const rect = area.current!.getBoundingClientRect();
    let x = ((event.clientX - rect.left) / rect.width) * 100;
    let y = ((event.clientY - rect.top) / rect.height) * 100;
    const last = live.current.at(-1);
    if (event.shiftKey && last) {
      // Snap the new side to the nearest 45° direction (measured in real page proportions).
      const dx = (x - last.x) * pageAspect;
      const dy = y - last.y;
      const length = Math.hypot(dx, dy);
      const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      x = last.x + (Math.cos(angle) * length) / pageAspect;
      y = last.y + Math.sin(angle) * length;
    }
    return { x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) };
  };

  /** Close enough to the first corner (about 10 screen pixels) to close the shape. */
  const nearFirst = (point: { x: number; y: number }) => {
    const first = live.current[0];
    if (!first || !area.current) return false;
    const rect = area.current.getBoundingClientRect();
    return (
      Math.hypot(((point.x - first.x) / 100) * rect.width, ((point.y - first.y) / 100) * rect.height) < 10
    );
  };

  const finish = (corners = live.current) => {
    if (corners.length < 3) return;
    const minX = Math.min(...corners.map((point) => point.x));
    const maxX = Math.max(...corners.map((point) => point.x));
    const minY = Math.min(...corners.map((point) => point.y));
    const maxY = Math.max(...corners.map((point) => point.y));
    const w = Math.max(maxX - minX, 0.5);
    const h = Math.max(maxY - minY, 0.5);
    const tidy = (value: number) => Math.round(value * 100) / 100;
    onFinish(
      { x: tidy(minX), y: tidy(minY), w: tidy(w), h: tidy(h) },
      corners.map((point) => ({
        x: tidy(((point.x - minX) / w) * 100),
        y: tidy(((point.y - minY) / h) * 100),
      })),
    );
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        finish();
      } else if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        setPoints((current) => current.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const preview = cursor && points.length ? [...points, cursor] : points;
  return (
    <>
      <div
        ref={area}
        className="dz-draw-area"
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const point = locate(event);
          if (points.length >= 3 && nearFirst(point)) {
            finish();
            return;
          }
          // A double-click adds the same corner twice; the second click finishes instead.
          const last = points.at(-1);
          if (event.detail >= 2 && last && points.length >= 3) {
            finish();
            return;
          }
          if (last && Math.abs(last.x - point.x) < 0.2 && Math.abs(last.y - point.y) < 0.2) return;
          setPoints([...points, point]);
        }}
        onPointerMove={(event) => setCursor(locate(event))}
        onPointerLeave={() => setCursor(null)}
      >
        <svg className="dz-draw-preview" viewBox="0 0 100 100" preserveAspectRatio="none">
          {preview.length >= 2 && (
            <polyline
              points={preview.map((point) => `${point.x},${point.y}`).join(' ')}
              vectorEffect="non-scaling-stroke"
            />
          )}
          {points.length >= 3 && cursor && nearFirst(cursor) && (
            <polygon
              points={points.map((point) => `${point.x},${point.y}`).join(' ')}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {points.map((point, index) => (
          <span
            key={index}
            className={`dz-draw-corner${index === 0 && points.length >= 3 ? ' is-first' : ''}`}
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          />
        ))}
      </div>
      <div className="dz-draw-bar" onPointerDown={(event) => event.stopPropagation()}>
        <span>
          {points.length === 0
            ? 'Click on the page to place the first corner.'
            : points.length < 3
              ? 'Keep clicking to place corners (at least three).'
              : 'Click the first corner, double-click or press Enter to finish. Shift: straight 45° lines.'}
        </span>
        <button type="button" disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>
          Undo corner
        </button>
        <button type="button" className="is-primary" disabled={points.length < 3} onClick={() => finish()}>
          Finish shape
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  );
}
