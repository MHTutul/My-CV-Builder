import type { ShapeKind, ShapePoint } from '../types';
import { POLYGONS, outlineOf, pathFor } from './shapePath';

/** A small picture of a shape for buttons and tiles, drawn from the same outline as the page. */
export function ShapeGlyph({ shape, points }: { shape: ShapeKind | 'line'; points?: ShapePoint[] }) {
  if (shape === 'custom' || POLYGONS[shape as ShapeKind])
    return (
      <svg className="dz-tile-polygon" viewBox="-2 -2 104 104" aria-hidden="true">
        <path
          d={pathFor(
            shape === 'custom' && points
              ? points
              : shape === 'custom'
                ? [
                    { x: 0, y: 60 },
                    { x: 40, y: 0, cx: 0, cy: 0 },
                    { x: 100, y: 30 },
                    { x: 70, y: 100, cx: 100, cy: 100 },
                  ]
                : outlineOf({ id: '', kind: 'shape', shape: shape as ShapeKind, x: 0, y: 0, w: 1, h: 1 }),
          )}
        />
      </svg>
    );
  return <span className={`dz-tile-shape shape-${shape}`} aria-hidden="true" />;
}
