// Pure geometry for the designer. All boxes use page percentages (0–100 on each axis),
// the same units stored on DesignElement, so results can be saved without conversion.

export type Box = { x: number; y: number; w: number; h: number };
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export type Guides = { x: number[]; y: number[] };

export const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
export const MIN_SIZE = 1;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The smallest box containing all boxes. */
export function boundsOf(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.w));
  const bottom = Math.max(...boxes.map((b) => b.y + b.h));
  return { x, y, w: right - x, h: bottom - y };
}

/** True when two boxes overlap at all (used for drag-to-select). */
export function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Normalises a drag rectangle that may have been drawn in any direction. */
export function boxFromPoints(ax: number, ay: number, bx: number, by: number): Box {
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
}

/** Lines other things can snap to: page edges and centre, and each other box's edges and centre. */
export function snapTargets(others: Box[]): Guides {
  const x = [0, 50, 100];
  const y = [0, 50, 100];
  for (const b of others) {
    x.push(b.x, b.x + b.w / 2, b.x + b.w);
    y.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { x, y };
}

/**
 * Finds the smallest shift (within threshold) that lines up any of `edges` with any target line.
 * Returns the shift to apply and the target lines that now match.
 */
function snapAxis(edges: number[], targets: number[], threshold: number): { delta: number; lines: number[] } {
  let best: number | null = null;
  for (const edge of edges)
    for (const target of targets) {
      const delta = target - edge;
      if (Math.abs(delta) <= threshold && (best === null || Math.abs(delta) < Math.abs(best))) best = delta;
    }
  if (best === null) return { delta: 0, lines: [] };
  const lines = new Set<number>();
  for (const edge of edges)
    for (const target of targets) if (Math.abs(edge + best - target) < 0.01) lines.add(target);
  return { delta: best, lines: [...lines] };
}

/** Moves a box by (dx, dy), keeps it on the page and snaps its edges or centre to nearby lines. */
export function moveBox(
  start: Box,
  dx: number,
  dy: number,
  targets: Guides | null,
  threshold: number,
): { box: Box; guides: Guides } {
  let x = clamp(start.x + dx, 0, 100 - start.w);
  let y = clamp(start.y + dy, 0, 100 - start.h);
  const guides: Guides = { x: [], y: [] };
  if (targets) {
    const sx = snapAxis([x, x + start.w / 2, x + start.w], targets.x, threshold);
    const sy = snapAxis([y, y + start.h / 2, y + start.h], targets.y, threshold);
    x = clamp(x + sx.delta, 0, 100 - start.w);
    y = clamp(y + sy.delta, 0, 100 - start.h);
    guides.x = sx.lines;
    guides.y = sy.lines;
  }
  return { box: { ...start, x, y }, guides };
}

/**
 * Resizes a box by dragging one of its 8 handles. Edges that move can snap to nearby lines.
 * With keepRatio, corner handles keep the starting width-to-height ratio.
 */
export function resizeBox(
  start: Box,
  handle: Handle,
  dx: number,
  dy: number,
  options: { keepRatio?: boolean; targets?: Guides | null; threshold?: number } = {},
): { box: Box; guides: Guides } {
  const { keepRatio = false, targets = null, threshold = 0 } = options;
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;
  const guides: Guides = { x: [], y: [] };
  const movesW = handle.includes('w');
  const movesE = handle.includes('e');
  const movesN = handle.includes('n');
  const movesS = handle.includes('s');
  if (movesW) left = clamp(left + dx, 0, right - MIN_SIZE);
  if (movesE) right = clamp(right + dx, left + MIN_SIZE, 100);
  if (movesN) top = clamp(top + dy, 0, bottom - MIN_SIZE);
  if (movesS) bottom = clamp(bottom + dy, top + MIN_SIZE, 100);

  if (targets && !keepRatio) {
    if (movesW || movesE) {
      const s = snapAxis([movesW ? left : right], targets.x, threshold);
      if (movesW) left = clamp(left + s.delta, 0, right - MIN_SIZE);
      else right = clamp(right + s.delta, left + MIN_SIZE, 100);
      guides.x = s.lines;
    }
    if (movesN || movesS) {
      const s = snapAxis([movesN ? top : bottom], targets.y, threshold);
      if (movesN) top = clamp(top + s.delta, 0, bottom - MIN_SIZE);
      else bottom = clamp(bottom + s.delta, top + MIN_SIZE, 100);
      guides.y = s.lines;
    }
  }

  if (keepRatio && (movesW || movesE) && (movesN || movesS) && start.h > 0) {
    const ratio = start.w / start.h;
    const w = right - left;
    const h = bottom - top;
    // Follow whichever side the pointer moved further, then fit the other side to the ratio.
    if (w / ratio > h) {
      const nh = w / ratio;
      if (movesN) top = bottom - nh;
      else bottom = top + nh;
    } else {
      const nw = h * ratio;
      if (movesW) left = right - nw;
      else right = left + nw;
    }
    if (left < 0 || top < 0 || right > 100 || bottom > 100) return { box: start, guides: { x: [], y: [] } };
  }
  return { box: { x: left, y: top, w: right - left, h: bottom - top }, guides };
}

/**
 * Rotation in degrees for a pointer at (px, py) around centre (cx, cy), with 0° meaning
 * the handle is straight above the centre. Snaps to multiples of 15° when `snap` is set.
 */
export function rotationFromPointer(cx: number, cy: number, px: number, py: number, snap: boolean): number {
  let degrees = (Math.atan2(px - cx, -(py - cy)) * 180) / Math.PI;
  if (snap) degrees = Math.round(degrees / 15) * 15;
  degrees = ((degrees % 360) + 360) % 360;
  return Math.round(degrees * 10) / 10;
}

/** Rounds a percentage to 0.1 so saved designs stay tidy. */
export const tidy = (value: number) => Math.round(value * 10) / 10;

/**
 * Resizes a rotated box by one of its handles. Pointer movement is measured along the box's
 * own (rotated) axes and the opposite handle stays where it is on the page.
 * Boxes and movement are in page percentages; pageW and pageH are the page size in pixels,
 * because the rotation has to be worked out in real (square) pixels.
 */
export function resizeRotatedBox(
  start: Box,
  rotation: number,
  handle: Handle,
  dx: number,
  dy: number,
  pageW: number,
  pageH: number,
  keepRatio = false,
): Box {
  const angle = (rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hx = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0;
  const hy = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0;
  // Work in pixels.
  const w = (start.w / 100) * pageW;
  const h = (start.h / 100) * pageH;
  const cx = ((start.x + start.w / 2) / 100) * pageW;
  const cy = ((start.y + start.h / 2) / 100) * pageH;
  const mx = (dx / 100) * pageW;
  const my = (dy / 100) * pageH;
  // Pointer movement in the box's own axes.
  const localX = mx * cos + my * sin;
  const localY = -mx * sin + my * cos;
  const minW = (MIN_SIZE / 100) * pageW;
  const minH = (MIN_SIZE / 100) * pageH;
  let nw = hx ? Math.max(minW, w + hx * localX) : w;
  let nh = hy ? Math.max(minH, h + hy * localY) : h;
  if (keepRatio && hx && hy && h > 0) {
    const ratio = w / h;
    if (nw / ratio > nh) nh = nw / ratio;
    else nw = nh * ratio;
  }
  // The opposite handle, in page pixels, stays fixed.
  const anchorX = cx + (-hx * w * cos) / 2 - (-hy * h * sin) / 2;
  const anchorY = cy + (-hx * w * sin) / 2 + (-hy * h * cos) / 2;
  const ncx = anchorX + (hx * nw * cos) / 2 - (hy * nh * sin) / 2;
  const ncy = anchorY + (hx * nw * sin) / 2 + (hy * nh * cos) / 2;
  return {
    x: ((ncx - nw / 2) / pageW) * 100,
    y: ((ncy - nh / 2) / pageH) * 100,
    w: (nw / pageW) * 100,
    h: (nh / pageH) * 100,
  };
}

/** Moves and stretches boxes so the group that filled `from` now fills `to`. */
export function scaleBoxes(boxes: Box[], from: Box, to: Box): Box[] {
  const sx = from.w ? to.w / from.w : 1;
  const sy = from.h ? to.h / from.h : 1;
  return boxes.map((box) => ({
    x: to.x + (box.x - from.x) * sx,
    y: to.y + (box.y - from.y) * sy,
    w: Math.max(MIN_SIZE, box.w * sx),
    h: Math.max(MIN_SIZE, box.h * sy),
  }));
}
