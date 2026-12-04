import { useCallback, useEffect, useRef, useState } from 'react';
import type { DesignElement, ShapePoint } from '../types';
import {
  bendSide,
  fitOutline,
  outlineOf,
  pathFor,
  removeCorner,
  sideMiddle,
  splitSide,
  straightenSide,
} from './shapePath';

type Picked = { type: 'corner' | 'side'; index: number } | null;

/**
 * Edits a shape's outline on the page: drag a square to move a corner, drag a circle to bend a
 * side, and use the buttons to add or remove corners. Lives in the designer's overlay, which uses
 * the same percent coordinates as the page.
 */
export function PointEditor({
  element,
  pageAspect,
  onChange,
  onDone,
}: {
  element: DesignElement;
  /** Page width ÷ height, to turn the box's percentages into its real shape. */
  pageAspect: number;
  onChange: (patch: Partial<DesignElement>) => void;
  onDone: () => void;
}) {
  const aspect = (element.w / Math.max(element.h, 0.01)) * pageAspect;
  const [points, setPoints] = useState<ShapePoint[]>(() => outlineOf(element, aspect));
  const [picked, setPicked] = useState<Picked>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef(points);
  live.current = points;

  // The element is re-fitted to its outline after each change; start again from what is stored.
  useEffect(() => {
    setPoints(outlineOf(element, aspect));
    // Only the stored outline and box matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.points, element.shape, element.x, element.y, element.w, element.h]);

  const save = useCallback(
    (next: ShapePoint[]) => {
      setPoints(next);
      onChange(fitOutline(element, next));
    },
    [element, onChange],
  );

  /** Screen position → percent of the shape's own (unrotated) box. */
  const toLocal = (clientX: number, clientY: number) => {
    const node = box.current!;
    const rect = node.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const angle = (-(element.rotate || 0) * Math.PI) / 180;
    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const x = dx * Math.cos(angle) - dy * Math.sin(angle);
    const y = dx * Math.sin(angle) + dy * Math.cos(angle);
    return {
      x: Math.round(((x + node.offsetWidth / 2) / node.offsetWidth) * 1000) / 10,
      y: Math.round(((y + node.offsetHeight / 2) / node.offsetHeight) * 1000) / 10,
    };
  };

  const startDrag = (event: React.PointerEvent, target: NonNullable<Picked>) => {
    event.preventDefault();
    event.stopPropagation();
    setPicked(target);
    let moved = false;
    const move = (pointer: PointerEvent) => {
      moved = true;
      const at = toLocal(pointer.clientX, pointer.clientY);
      setPoints((current) =>
        target.type === 'corner'
          ? current.map((point, index) => {
              if (index !== target.index) return point;
              // A curved side keeps its bend when its end corner moves.
              const shiftX = at.x - point.x;
              const shiftY = at.y - point.y;
              return point.cx !== undefined && point.cy !== undefined
                ? { ...point, x: at.x, y: at.y, cx: point.cx + shiftX / 2, cy: point.cy + shiftY / 2 }
                : { ...point, x: at.x, y: at.y };
            })
          : bendSide(current, target.index, at.x, at.y),
      );
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      if (moved) save(live.current);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        onDone();
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && picked?.type === 'corner') {
        event.preventDefault();
        if (live.current.length > 3) {
          save(removeCorner(live.current, picked.index));
          setPicked(null);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onDone, picked, save]);

  const side = picked?.type === 'side' ? points[picked.index] : undefined;
  const curved = side ? side.cx !== undefined : false;

  return (
    <>
      {/* Clicking anywhere else on the page finishes editing. */}
      <div className="dz-points-catcher" onPointerDown={onDone} />
      <div
        ref={box}
        className="dz-points-box"
        style={{
          left: `${element.x}%`,
          top: `${element.y}%`,
          width: `${element.w}%`,
          height: `${element.h}%`,
          transform: element.rotate ? `rotate(${element.rotate}deg)` : undefined,
        }}
      >
        <svg className="dz-points-outline" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={pathFor(points)} vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map((_, index) => {
          const middle = sideMiddle(points, index);
          return (
            <span
              key={`side${index}`}
              className={`dz-point-side${picked?.type === 'side' && picked.index === index ? ' is-picked' : ''}`}
              style={{ left: `${middle.x}%`, top: `${middle.y}%` }}
              title="Drag to bend this side. Click to pick it."
              onPointerDown={(event) => startDrag(event, { type: 'side', index })}
            />
          );
        })}
        {points.map((point, index) => (
          <span
            key={`corner${index}`}
            className={`dz-point-corner${picked?.type === 'corner' && picked.index === index ? ' is-picked' : ''}`}
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            title="Drag to move this corner. Click to pick it."
            onPointerDown={(event) => startDrag(event, { type: 'corner', index })}
          />
        ))}
      </div>
      <div
        className="dz-points-bar"
        style={{ left: `${Math.min(Math.max(element.x + element.w / 2, 20), 80)}%`, top: `${element.y}%` }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <span className="dz-points-hint">
          {picked?.type === 'corner'
            ? 'Corner picked.'
            : picked?.type === 'side'
              ? 'Side picked.'
              : 'Drag squares to move corners, circles to bend sides.'}
        </span>
        {picked?.type === 'corner' && (
          <button
            type="button"
            disabled={points.length <= 3}
            title={points.length <= 3 ? 'A shape needs at least three corners.' : undefined}
            onClick={() => {
              save(removeCorner(points, picked.index));
              setPicked(null);
            }}
          >
            Delete corner
          </button>
        )}
        {picked?.type === 'side' && (
          <>
            <button
              type="button"
              onClick={() => {
                save(splitSide(points, picked.index));
                setPicked({ type: 'corner', index: picked.index });
              }}
            >
              Add corner here
            </button>
            {curved ? (
              <button type="button" onClick={() => save(straightenSide(points, picked.index))}>
                Make straight
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  // Bend outwards from the shape's middle by a fifth of the side's length.
                  const from = points[(picked.index - 1 + points.length) % points.length];
                  const to = points[picked.index];
                  const midX = (from.x + to.x) / 2;
                  const midY = (from.y + to.y) / 2;
                  let nx = -(to.y - from.y);
                  let ny = to.x - from.x;
                  if (nx * (midX - 50) + ny * (midY - 50) < 0) {
                    nx = -nx;
                    ny = -ny;
                  }
                  save(bendSide(points, picked.index, midX + nx * 0.2, midY + ny * 0.2));
                }}
              >
                Make curved
              </button>
            )}
          </>
        )}
        <button type="button" className="is-primary" onClick={onDone}>
          Done
        </button>
      </div>
    </>
  );
}
