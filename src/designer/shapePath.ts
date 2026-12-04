import type { DesignElement, ShapeKind, ShapePoint } from '../types';

/** Preset outlines drawn as polygons. Points are 0–100 in the shape's box. */
export const POLYGONS: Partial<Record<ShapeKind, string>> = {
  triangle: '50,0 100,100 0,100',
  diamond: '50,0 100,50 50,100 0,50',
  hexagon: '25,0 75,0 100,50 75,100 25,100 0,50',
  star: '50,0 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35',
  pentagon: '50,0 100,38 81,100 19,100 0,38',
  octagon: '30,0 70,0 100,30 100,70 70,100 30,100 0,70 0,30',
  arrow: '0,30 60,30 60,0 100,50 60,100 60,70 0,70',
  chevron: '0,0 70,0 100,50 70,100 0,100 30,50',
  parallelogram: '25,0 100,0 75,100 0,100',
  trapezoid: '20,0 80,0 100,100 0,100',
  ribbon: '0,0 100,0 85,50 100,100 0,100 15,50',
};

export const hasCustomOutline = (element: DesignElement) =>
  element.kind === 'shape' && element.shape === 'custom' && (element.points?.length ?? 0) >= 3;

/** Shapes drawn as SVG outlines (presets with corners, and the user's own shapes). */
export const isOutlineShape = (element: DesignElement) =>
  element.kind === 'shape' &&
  (hasCustomOutline(element) || Boolean(element.shape && POLYGONS[element.shape]));

const round = (value: number) => Math.round(value * 100) / 100;

/** SVG path for an outline: straight sides, or curves where a corner has a control point. */
export function pathFor(points: ShapePoint[]): string {
  if (points.length < 2) return '';
  const parts = [`M ${round(points[0].x)} ${round(points[0].y)}`];
  for (let index = 1; index <= points.length; index += 1) {
    const point = points[index % points.length];
    parts.push(
      point.cx !== undefined && point.cy !== undefined
        ? `Q ${round(point.cx)} ${round(point.cy)} ${round(point.x)} ${round(point.y)}`
        : `L ${round(point.x)} ${round(point.y)}`,
    );
  }
  return `${parts.join(' ')} Z`;
}

/** The outline of any shape element as editable points. `aspect` is the box's width ÷ height. */
export function outlineOf(element: DesignElement, aspect = 1): ShapePoint[] {
  if (hasCustomOutline(element)) return element.points!.map((point) => ({ ...point }));
  const shape = element.shape || 'rect';
  const polygon = POLYGONS[shape];
  if (polygon)
    return polygon.split(' ').map((pair) => {
      const [x, y] = pair.split(',').map(Number);
      return { x, y };
    });
  if (shape === 'circle') return ellipse();
  if (shape === 'pill') {
    // Round ends: a radius of half the shorter side.
    const rx = aspect >= 1 ? 50 / aspect : 50;
    const ry = aspect >= 1 ? 50 : 50 * aspect;
    return roundedBox(rx, ry);
  }
  if (shape === 'rounded') return roundedBox(Math.min(12, 12 / aspect), Math.min(12, 12 * aspect));
  return [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
}

/** An ellipse filling the box, from eight curved sides. */
function ellipse(): ShapePoint[] {
  const k = 1 / Math.cos(Math.PI / 8);
  return Array.from({ length: 8 }, (_, index) => {
    const angle = (index * Math.PI) / 4 - Math.PI / 2;
    const middle = angle - Math.PI / 8;
    return {
      x: round(50 + 50 * Math.cos(angle)),
      y: round(50 + 50 * Math.sin(angle)),
      cx: round(50 + 50 * k * Math.cos(middle)),
      cy: round(50 + 50 * k * Math.sin(middle)),
    };
  });
}

/** A box with rounded corners (rx, ry in percent of the width and height). */
function roundedBox(rx: number, ry: number): ShapePoint[] {
  return [
    { x: rx, y: 0, cx: 0, cy: 0 },
    { x: 100 - rx, y: 0 },
    { x: 100, y: ry, cx: 100, cy: 0 },
    { x: 100, y: 100 - ry },
    { x: 100 - rx, y: 100, cx: 100, cy: 100 },
    { x: rx, y: 100 },
    { x: 0, y: 100 - ry, cx: 0, cy: 100 },
    { x: 0, y: ry },
  ].map((point) => ({ ...point, x: round(point.x), y: round(point.y) }));
}

/** Where a side (ending at corner `index`) passes halfway: the handle that bends it. */
export function sideMiddle(points: ShapePoint[], index: number): { x: number; y: number } {
  const from = points[(index - 1 + points.length) % points.length];
  const to = points[index];
  if (to.cx === undefined || to.cy === undefined) return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  return { x: 0.25 * from.x + 0.5 * to.cx + 0.25 * to.x, y: 0.25 * from.y + 0.5 * to.cy + 0.25 * to.y };
}

/** Bends the side ending at `index` so that its middle passes through (x, y). */
export function bendSide(points: ShapePoint[], index: number, x: number, y: number): ShapePoint[] {
  const from = points[(index - 1 + points.length) % points.length];
  const to = points[index];
  const cx = 2 * x - (from.x + to.x) / 2;
  const cy = 2 * y - (from.y + to.y) / 2;
  return points.map((point, at) => (at === index ? { ...point, cx: round(cx), cy: round(cy) } : point));
}

export function straightenSide(points: ShapePoint[], index: number): ShapePoint[] {
  return points.map((point, at) => (at === index ? { x: point.x, y: point.y } : point));
}

/** Adds a corner in the middle of the side ending at `index`, keeping its curve. */
export function splitSide(points: ShapePoint[], index: number): ShapePoint[] {
  const from = points[(index - 1 + points.length) % points.length];
  const to = points[index];
  if (to.cx === undefined || to.cy === undefined) {
    const middle = { x: round((from.x + to.x) / 2), y: round((from.y + to.y) / 2) };
    return [...points.slice(0, index), middle, ...points.slice(index)];
  }
  // De Casteljau split of the quadratic curve at its middle.
  const a = { x: (from.x + to.cx) / 2, y: (from.y + to.cy) / 2 };
  const b = { x: (to.cx + to.x) / 2, y: (to.cy + to.y) / 2 };
  const middle = { x: round((a.x + b.x) / 2), y: round((a.y + b.y) / 2), cx: round(a.x), cy: round(a.y) };
  const end = { x: to.x, y: to.y, cx: round(b.x), cy: round(b.y) };
  return [...points.slice(0, index), middle, end, ...points.slice(index + 1)];
}

export function removeCorner(points: ShapePoint[], index: number): ShapePoint[] {
  if (points.length <= 3) return points;
  return points.filter((_, at) => at !== index);
}

/** Box around the drawn outline (curves sampled, not their control points). */
export function outlineBounds(points: ShapePoint[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const take = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  points.forEach((to, index) => {
    const from = points[(index - 1 + points.length) % points.length];
    take(to.x, to.y);
    if (to.cx !== undefined && to.cy !== undefined)
      for (let step = 1; step < 10; step += 1) {
        const t = step / 10;
        const u = 1 - t;
        take(
          u * u * from.x + 2 * u * t * to.cx + t * t * to.x,
          u * u * from.y + 2 * u * t * to.cy + t * t * to.y,
        );
      }
  });
  return { minX, minY, maxX, maxY };
}

/**
 * Makes the element's box fit its outline again after corners moved outside it (or away from
 * its edges), so the selection frame and resizing match what is drawn. Rotated shapes keep their
 * box, because moving it would also move the centre they turn around.
 */
export function fitOutline(element: DesignElement, points: ShapePoint[]): Partial<DesignElement> {
  if (element.rotate) return { shape: 'custom', points };
  const { minX, minY, maxX, maxY } = outlineBounds(points);
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  if (spanX < 0.5 || spanY < 0.5) return { shape: 'custom', points };
  const scale = (value: number, min: number, span: number) => round(((value - min) / span) * 100);
  return {
    shape: 'custom',
    x: round(element.x + (minX / 100) * element.w),
    y: round(element.y + (minY / 100) * element.h),
    w: round((spanX / 100) * element.w),
    h: round((spanY / 100) * element.h),
    points: points.map((point) => ({
      x: scale(point.x, minX, spanX),
      y: scale(point.y, minY, spanY),
      ...(point.cx !== undefined && point.cy !== undefined
        ? { cx: scale(point.cx, minX, spanX), cy: scale(point.cy, minY, spanY) }
        : {}),
    })),
  };
}
