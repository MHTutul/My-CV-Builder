import { describe, expect, it } from 'vitest';
import {
  boundsOf,
  boxFromPoints,
  intersects,
  moveBox,
  resizeBox,
  resizeRotatedBox,
  rotationFromPointer,
  scaleBoxes,
  snapTargets,
} from './geometry';

const box = { x: 10, y: 10, w: 20, h: 10 };

describe('moveBox', () => {
  it('moves and keeps the box on the page', () => {
    expect(moveBox(box, 5, 5, null, 0).box).toEqual({ x: 15, y: 15, w: 20, h: 10 });
    expect(moveBox(box, 200, -50, null, 0).box).toEqual({ x: 80, y: 0, w: 20, h: 10 });
  });

  it('snaps the centre to the page centre and reports the guide', () => {
    // centre would be at 49.5; page centre is 50
    const { box: moved, guides } = moveBox(box, 29.5, 0, snapTargets([]), 1);
    expect(moved.x).toBeCloseTo(40);
    expect(guides.x).toContain(50);
  });

  it('snaps an edge to another element', () => {
    const other = { x: 60, y: 40, w: 10, h: 10 };
    const { box: moved, guides } = moveBox(box, 0, 29.6, snapTargets([other]), 1);
    expect(moved.y).toBeCloseTo(40);
    expect(guides.y).toContain(40);
  });

  it('does not snap beyond the threshold', () => {
    // edges at 32, 42 and 52 are all more than 1 away from 0, 50 and 100
    const { box: moved, guides } = moveBox(box, 22, 0, snapTargets([]), 1);
    expect(moved.x).toBe(32);
    expect(guides.x).toEqual([]);
  });
});

describe('resizeBox', () => {
  it('resizes from each side', () => {
    expect(resizeBox(box, 'e', 5, 0).box).toEqual({ x: 10, y: 10, w: 25, h: 10 });
    expect(resizeBox(box, 'w', 5, 0).box).toEqual({ x: 15, y: 10, w: 15, h: 10 });
    expect(resizeBox(box, 'n', 0, -5).box).toEqual({ x: 10, y: 5, w: 20, h: 15 });
    expect(resizeBox(box, 's', 0, 5).box).toEqual({ x: 10, y: 10, w: 20, h: 15 });
  });

  it('never collapses below the minimum size or leaves the page', () => {
    const shrunk = resizeBox(box, 'e', -100, 0).box;
    expect(shrunk.w).toBeGreaterThanOrEqual(1);
    expect(resizeBox(box, 'se', 500, 500).box).toEqual({ x: 10, y: 10, w: 90, h: 90 });
  });

  it('keeps the ratio on corner handles when asked', () => {
    const { box: resized } = resizeBox(box, 'se', 20, 0, { keepRatio: true });
    expect(resized.w / resized.h).toBeCloseTo(2);
    expect(resized.w).toBeCloseTo(40);
  });
});

describe('rotationFromPointer', () => {
  it('measures clockwise from straight up', () => {
    expect(rotationFromPointer(50, 50, 50, 0, false)).toBe(0);
    expect(rotationFromPointer(50, 50, 100, 50, false)).toBe(90);
    expect(rotationFromPointer(50, 50, 0, 50, false)).toBe(270);
  });

  it('snaps to 15 degree steps', () => {
    expect(rotationFromPointer(50, 50, 60, 0, true) % 15).toBe(0);
  });
});

describe('selection helpers', () => {
  it('combines boxes and detects overlap', () => {
    expect(boundsOf([box, { x: 50, y: 0, w: 5, h: 5 }])).toEqual({ x: 10, y: 0, w: 45, h: 20 });
    expect(intersects(box, { x: 25, y: 15, w: 10, h: 10 })).toBe(true);
    expect(intersects(box, { x: 40, y: 40, w: 1, h: 1 })).toBe(false);
  });

  it('builds a box from points dragged in any direction', () => {
    expect(boxFromPoints(30, 40, 10, 20)).toEqual({ x: 10, y: 20, w: 20, h: 20 });
  });
});

describe('resizeRotatedBox', () => {
  const page = { w: 800, h: 800 }; // square page so percentages equal pixels / 8

  it('matches the plain resize when not rotated', () => {
    const rotated = resizeRotatedBox(box, 0, 'se', 5, 4, page.w, page.h);
    const plain = resizeBox(box, 'se', 5, 4).box;
    expect(rotated.x).toBeCloseTo(plain.x);
    expect(rotated.y).toBeCloseTo(plain.y);
    expect(rotated.w).toBeCloseTo(plain.w);
    expect(rotated.h).toBeCloseTo(plain.h);
  });

  it('grows along the rotated axis and keeps the opposite edge in place', () => {
    // Rotated 90°: the box's own "east" points down the page.
    const start = { x: 40, y: 40, w: 20, h: 10 };
    const resized = resizeRotatedBox(start, 90, 'e', 0, 10, page.w, page.h);
    expect(resized.w).toBeCloseTo(30);
    expect(resized.h).toBeCloseTo(10);
    // The west edge's midpoint (on screen, the top of the rotated box) has not moved.
    const westBefore = { x: 50, y: 45 - 10 };
    const westAfter = { x: resized.x + resized.w / 2, y: resized.y + resized.h / 2 - resized.w / 2 };
    expect(westAfter.x).toBeCloseTo(westBefore.x);
    expect(westAfter.y).toBeCloseTo(westBefore.y);
  });

  it('keeps proportions on corners when asked', () => {
    const resized = resizeRotatedBox(box, 30, 'se', 10, 0, page.w, page.h, true);
    expect(resized.w / resized.h).toBeCloseTo(box.w / box.h);
  });
});

describe('scaleBoxes', () => {
  it('stretches every box with its group', () => {
    const boxes = [
      { x: 10, y: 10, w: 10, h: 10 },
      { x: 30, y: 20, w: 10, h: 10 },
    ];
    const from = boundsOf(boxes);
    const to = { x: 10, y: 10, w: 60, h: 40 };
    const scaled = scaleBoxes(boxes, from, to);
    expect(scaled[0]).toEqual({ x: 10, y: 10, w: 20, h: 20 });
    expect(scaled[1]).toEqual({ x: 50, y: 30, w: 20, h: 20 });
    expect(boundsOf(scaled)).toEqual(to);
  });
});
