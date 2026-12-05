import { fontFamilies } from '../fontCatalog';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { banglaFontFor } from '../fonts';
import type { PageSize } from '../types';
import type {
  CSSProperties,
  DragEvent as ReactDragEvent,
  WheelEvent as ReactWheelEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { SECTION_DEFS, createDesignElements, makeId } from '../data';
import type { CVTheme, CvDocument, DesignElement, DesignStyles, Profile, ShapeKind } from '../types';
import { resizeImageToDataUrl } from '../utils';
import {
  ElementContent,
  TableView,
  elementStyle,
  fieldText,
  isEditableField,
  isFillable,
  isTextLike,
} from './ElementView';
import type { EditableField } from './ElementView';
import {
  HANDLES,
  boundsOf,
  boxFromPoints,
  intersects,
  moveBox,
  resizeBox,
  resizeRotatedBox,
  rotationFromPointer,
  scaleBoxes,
  snapTargets,
  tidy,
} from './geometry';
import type { Box, Guides, Handle } from './geometry';
import { ElementProperties } from './StylePanel';
import { ShapeGlyph } from './ShapeGlyph';
import { PointEditor } from './PointEditor';
import { ShapeDrawer } from './ShapeDrawer';
import { CvStylePanel } from './CvStylePanel';
import {
  clearOwnStyle,
  defaultDesignStyles,
  hasOwnStyle,
  resolveElement,
  styleFromElement,
} from '../designStyles';
import './designer.css';

const PAGE_PX = {
  A4: { w: 794, h: 1123 },
  Letter: { w: 816, h: 1056 },
  Legal: { w: 816, h: 1344 },
  A5: { w: 559, h: 794 },
} as const;
const SNAP_PX = 6;
const ELEMENT_MIME = 'application/x-cv-element';
const COLOR_MIME = 'application/x-cv-color';
const PALETTE = [
  '#111827',
  '#374151',
  '#283c70',
  '#2563eb',
  '#0e7490',
  '#047857',
  '#65a30d',
  '#ca8a04',
  '#ea580c',
  '#dc2626',
  '#db2777',
  '#7c3aed',
  '#e5e7eb',
  '#ffffff',
];

/** What the tray creates. Each spec becomes one element with sensible defaults. */
type ElementSpec = {
  kind: DesignElement['kind'];
  binding?: string;
  shape?: ShapeKind;
  text?: string;
  preset?: 'heading';
  table?: 'basic' | 'results';
};

/** Starting rows for new tables. "results" is the exam table common on Bangladeshi CVs. */
const TABLE_STARTERS: Record<NonNullable<ElementSpec['table']>, string[][]> = {
  basic: [
    ['Heading', 'Heading', 'Heading'],
    ['', '', ''],
    ['', '', ''],
  ],
  results: [
    ['Examination', 'Institute / Board', 'Year', 'Result'],
    ['SSC', '', '', 'GPA'],
    ['HSC', '', '', 'GPA'],
    ['Bachelor', '', '', 'CGPA'],
  ],
};

type Draft = Record<string, Partial<DesignElement>>;
type Gesture =
  | { type: 'move'; ids: string[]; x: number; y: number; starts: Record<string, Box>; targets: Guides }
  | {
      type: 'resize';
      id: string;
      handle: Handle;
      x: number;
      y: number;
      start: Box;
      rotation: number;
      targets: Guides;
    }
  | {
      type: 'group-resize';
      ids: string[];
      handle: Handle;
      x: number;
      y: number;
      starts: Box[];
      bounds: Box;
      targets: Guides;
    }
  | { type: 'rotate'; id: string; cx: number; cy: number }
  | { type: 'marquee'; x: number; y: number; additive: boolean; base: string[] };

function createElement(
  spec: ElementSpec,
  profile: Profile,
  at?: { x: number; y: number },
  existing: DesignElement[] = [],
) {
  const sizes: Record<string, [number, number]> = {
    heading: [50, 5],
    text: [40, 4],
    'field:name': [60, 5],
    'field:headline': [60, 3],
    'field:contact': [70, 2.5],
    'field:email': [40, 2.5],
    'field:summary': [80, 8],
    section: [55, 18],
    shape: [20, 10],
    'shape:circle': [14, 10],
    'shape:pill': [24, 4],
    'shape:triangle': [14, 10],
    'shape:diamond': [14, 10],
    'shape:hexagon': [14, 10],
    'shape:star': [14, 10],
    'shape:pentagon': [14, 10],
    'shape:octagon': [14, 10],
    'shape:arrow': [18, 6],
    'shape:chevron': [16, 6],
    'shape:parallelogram': [20, 6],
    'shape:trapezoid': [18, 8],
    'shape:ribbon': [30, 5],
    divider: [70, 0.4],
    'image:photo': [18, 13],
    image: [25, 15],
    icon: [6, 4.3],
    skill: [50, 6],
    qr: [13, 9.2],
    'table:basic': [70, 10],
    'table:results': [84, 12],
  };
  const key = spec.preset
    ? spec.preset
    : sizes[`${spec.kind}:${spec.binding || spec.shape || spec.table}`]
      ? `${spec.kind}:${spec.binding || spec.shape || spec.table}`
      : spec.kind;
  const [w, h] = sizes[key] || [30, 6];
  const x = at ? Math.min(100 - w, Math.max(0, at.x - w / 2)) : (100 - w) / 2;
  // Tap-to-add puts the item in the first free spot down the page so new items do not pile up.
  const y = at ? Math.min(100 - h, Math.max(0, at.y - h / 2)) : freeSpot(x, w, h, existing);
  const heading = spec.preset === 'heading' || (spec.kind === 'field' && spec.binding === 'name');
  const element: DesignElement = {
    id: makeId(),
    kind: spec.kind,
    binding: spec.binding,
    shape: spec.shape,
    // Headings follow the Heading text style; other text picks its style from its kind.
    role: spec.preset === 'heading' ? 'heading' : undefined,
    text:
      spec.text ??
      (spec.kind === 'text'
        ? heading
          ? 'Heading'
          : 'Double-click to edit'
        : spec.kind === 'icon'
          ? '★'
          : spec.kind === 'qr'
            ? profile.basics.website || profile.basics.linkedin || ''
            : undefined),
    x: tidy(x),
    y: tidy(y),
    w,
    h,
    // Colours, sizes and borders are left unset so the item follows the CV style.
    fontSize: spec.kind === 'icon' ? 22 : undefined,
    table: spec.table
      ? {
          rows: TABLE_STARTERS[spec.table].map((row) => [...row]),
        }
      : undefined,
  };
  return element;
}

/** The highest top position (in %) where a w×h box at x overlaps nothing, or 40 if the page is full. */
function freeSpot(x: number, w: number, h: number, existing: DesignElement[]): number {
  for (let y = 4; y <= 100 - h; y += 1) {
    const box = { x, y, w, h };
    if (!existing.some((element) => intersects(box, element))) return y;
  }
  return 40;
}

/** Small preview drawn on each tray tile. */
function TrayPreview({ spec }: { spec: ElementSpec }) {
  if (spec.kind === 'shape' || spec.kind === 'divider')
    return <ShapeGlyph shape={spec.kind === 'divider' ? 'line' : spec.shape || 'rect'} />;
  const glyph: Record<string, string> = {
    text: spec.preset === 'heading' ? 'H' : 'T',
    field: spec.binding === 'name' ? 'Aa' : '≡',
    section: '☰',
    image: spec.binding === 'photo' ? '◉' : '▣',
    icon: '★',
    skill: '◦◦',
    qr: '▦',
    table: '⊞',
  };
  return (
    <span className="dz-tile-glyph" aria-hidden="true">
      {glyph[spec.kind] || '+'}
    </span>
  );
}

function TrayTile({
  spec,
  label,
  onAdd,
}: {
  spec: ElementSpec;
  label: string;
  onAdd: (spec: ElementSpec) => void;
}) {
  return (
    <button
      type="button"
      className="dz-tile"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(ELEMENT_MIME, JSON.stringify(spec));
        event.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => onAdd(spec)}
      title={`Drag onto the page, or click to add: ${label}`}
    >
      <TrayPreview spec={spec} />
      <span>{label}</span>
    </button>
  );
}

const TRAY: { title: string; items: [string, ElementSpec][] }[] = [
  {
    title: 'Text',
    items: [
      ['Heading', { kind: 'text', preset: 'heading' }],
      ['Text box', { kind: 'text' }],
      ['Your name', { kind: 'field', binding: 'name' }],
      ['Headline', { kind: 'field', binding: 'headline' }],
      ['Contact line', { kind: 'field', binding: 'contact' }],
      ['Summary', { kind: 'field', binding: 'summary' }],
    ],
  },
  {
    title: 'Shapes',
    items: [
      ['Square', { kind: 'shape', shape: 'rect' }],
      ['Rounded', { kind: 'shape', shape: 'rounded' }],
      ['Circle', { kind: 'shape', shape: 'circle' }],
      ['Pill', { kind: 'shape', shape: 'pill' }],
      ['Triangle', { kind: 'shape', shape: 'triangle' }],
      ['Diamond', { kind: 'shape', shape: 'diamond' }],
      ['Hexagon', { kind: 'shape', shape: 'hexagon' }],
      ['Star', { kind: 'shape', shape: 'star' }],
      ['Pentagon', { kind: 'shape', shape: 'pentagon' }],
      ['Octagon', { kind: 'shape', shape: 'octagon' }],
      ['Arrow', { kind: 'shape', shape: 'arrow' }],
      ['Chevron', { kind: 'shape', shape: 'chevron' }],
      ['Slanted', { kind: 'shape', shape: 'parallelogram' }],
      ['Trapezoid', { kind: 'shape', shape: 'trapezoid' }],
      ['Ribbon', { kind: 'shape', shape: 'ribbon' }],
      ['Draw your own', { kind: 'shape', shape: 'custom' }],
      ['Line', { kind: 'divider' }],
    ],
  },
  {
    title: 'Tables & pictures',
    items: [
      ['Table', { kind: 'table', table: 'basic' }],
      ['Exam results', { kind: 'table', table: 'results' }],
      ['Your photo', { kind: 'image', binding: 'photo' }],
      ['Picture', { kind: 'image' }],
    ],
  },
  {
    title: 'Extras',
    items: [
      ['Icon', { kind: 'icon' }],
      ['Skill chips', { kind: 'skill' }],
      ['QR code', { kind: 'qr' }],
    ],
  },
];

const CanvasElement = memo(function CanvasElement({
  element,
  index,
  theme,
  profile,
  selected,
  editing,
  onPointerDown,
  onDoubleClick,
  onColorDrop,
  onFinishEditing,
  onTableCell,
  styles,
  pageWidth,
}: {
  element: DesignElement;
  index: number;
  theme: CVTheme;
  styles: DesignStyles;
  pageWidth: number;
  profile: Profile;
  selected: boolean;
  editing: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>, id: string) => void;
  onDoubleClick: (id: string) => void;
  onColorDrop: (id: string, color: string) => void;
  onFinishEditing: (id: string, value: string | null) => void;
  onTableCell: (id: string, row: number, column: number, value: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => resolveElement(element, theme, styles), [element, theme, styles]);
  useLayoutEffect(() => {
    const node = editorRef.current;
    if (!editing || !node) return; // tables focus the cell that was double-clicked instead
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [editing]);
  const singleLine = element.kind === 'field' && element.binding !== 'summary';
  return (
    <div
      className={`custom-element custom-${element.kind} dz-element${selected ? ' is-selected' : ''}${element.locked ? ' is-locked' : ''}`}
      style={elementStyle(shown, theme, index + 1, styles)}
      data-element-id={element.id}
      onPointerDown={(event) => onPointerDown(event, element.id)}
      onDoubleClick={() => onDoubleClick(element.id)}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(COLOR_MIME)) event.preventDefault();
      }}
      onDrop={(event) => {
        const color = event.dataTransfer.getData(COLOR_MIME);
        if (!color) return;
        event.preventDefault();
        event.stopPropagation();
        onColorDrop(element.id, color);
      }}
    >
      {editing && element.kind === 'table' ? (
        <TableView
          element={shown}
          theme={theme}
          onCellChange={(row, column, value) => onTableCell(element.id, row, column, value)}
        />
      ) : editing ? (
        <div
          ref={editorRef}
          className="dz-inline-editor"
          contentEditable
          suppressContentEditableWarning
          spellCheck
          onPointerDown={(event) => event.stopPropagation()}
          onBlur={(event) => onFinishEditing(element.id, event.currentTarget.innerText.replace(/\n$/, ''))}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              onFinishEditing(element.id, null);
            } else if (event.key === 'Enter' && (singleLine || event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        >
          {element.kind === 'text' ? element.text : fieldText(profile, element.binding)}
        </div>
      ) : (
        <ElementContent element={shown} profile={profile} theme={theme} pageWidth={pageWidth} />
      )}
    </div>
  );
});

function ToolButton({
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`dz-tool${active ? ' is-active' : ''}`}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function Swatches({
  colors,
  onPick,
  current,
}: {
  colors: string[];
  onPick: (color: string) => void;
  current?: string;
}) {
  return (
    <div className="dz-swatches">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          className={`dz-swatch${current?.toLowerCase() === color.toLowerCase() ? ' is-current' : ''}`}
          style={{ background: color }}
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData(COLOR_MIME, color);
            event.dataTransfer.effectAllowed = 'copy';
          }}
          onClick={() => onPick(color)}
          aria-label={`Colour ${color}`}
          title={`${color} — click to apply, or drag onto an item`}
        />
      ))}
      <label className="dz-swatch dz-swatch-custom" title="Pick any colour">
        <input
          type="color"
          value={current && /^#[0-9a-f]{6}$/i.test(current) ? current : '#000000'}
          onChange={(event) => onPick(event.target.value)}
          aria-label="Custom colour"
        />
      </label>
    </div>
  );
}

export default function DesignerWorkspace({
  profile,
  doc,
  updateDoc,
  saveTemplate,
  onEditField,
}: {
  profile: Profile;
  doc: CvDocument;
  updateDoc: (patch: Partial<CvDocument>) => void;
  saveTemplate: () => void;
  onEditField: (field: EditableField, value: string) => void;
}) {
  const elements = doc.designElements;
  const theme = doc.theme;
  const styles = useMemo(() => doc.designStyles ?? defaultDesignStyles(), [doc.designStyles]);
  const page = PAGE_PX[doc.pageSize];
  const stageRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const frameRef = useRef(0);
  const clipboardRef = useRef<DesignElement[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [editingId, setEditingId] = useState('');
  /** Drawing a new shape corner by corner. */
  const [drawing, setDrawing] = useState(false);
  /** The shape whose corners and sides are being edited on the page. */
  const [pointsId, setPointsId] = useState('');
  const [draft, setDraftState] = useState<Draft | null>(null);
  const draftRef = useRef<Draft | null>(null);
  const setDraft = useCallback((next: Draft | null) => {
    draftRef.current = next;
    setDraftState(next);
  }, []);
  const [guides, setGuides] = useState<Guides>({ x: [], y: [] });
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [fitScale, setFitScale] = useState(0.7);
  const [showColors, setShowColors] = useState(false);
  const scale = zoom === 'fit' ? fitScale : zoom;

  // Elements as currently shown: saved values plus any in-progress drag.
  const view = useMemo(
    () =>
      draft
        ? elements.map((element) => (draft[element.id] ? { ...element, ...draft[element.id] } : element))
        : elements,
    [elements, draft],
  );
  const selectedElements = useMemo(
    () => view.filter((element) => selection.includes(element.id)),
    [view, selection],
  );
  const primary = selectedElements.length === 1 ? selectedElements[0] : null;
  const pointsElement = pointsId
    ? elements.find((element) => element.id === pointsId && element.kind === 'shape')
    : undefined;
  const selectionBox = selectedElements.length ? boundsOf(selectedElements) : null;

  // Drop selection entries for elements that no longer exist (deleted, undone, reset).
  useEffect(() => {
    setSelection((current) => current.filter((id) => elements.some((element) => element.id === id)));
  }, [elements]);

  // Section boxes cut off what does not fit, and the cut part is missing from the PDF too.
  // Mark those boxes so nothing disappears without the user knowing.
  const [clippedCount, setClippedCount] = useState(0);
  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    let count = 0;
    root.querySelectorAll<HTMLElement>('.dz-element.custom-section').forEach((box) => {
      const cut = box.scrollHeight > box.clientHeight + 2;
      box.classList.toggle('is-clipped', cut);
      if (cut) count += 1;
    });
    setClippedCount(count);
  });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => setFitScale(Math.max(0.25, Math.min(1.25, (stage.clientWidth - 48) / page.w)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [page.w]);

  const commit = useCallback(
    (next: DesignElement[]) => updateDoc({ templateId: 'custom', designElements: next }),
    [updateDoc],
  );
  const patchElements = useCallback(
    (ids: string[], patch: Partial<DesignElement> | ((element: DesignElement) => Partial<DesignElement>)) =>
      commit(
        elements.map((element) =>
          ids.includes(element.id)
            ? { ...element, ...(typeof patch === 'function' ? patch(element) : patch) }
            : element,
        ),
      ),
    [commit, elements],
  );

  const addElement = useCallback(
    (spec: ElementSpec, at?: { x: number; y: number }) => {
      if (spec.kind === 'shape' && spec.shape === 'custom') {
        // "Draw your own": the user places the corners on the page.
        setSelection([]);
        setPointsId('');
        setDrawing(true);
        return;
      }
      const element = createElement(spec, profile, at, elements);
      commit([...elements, element]);
      setSelection([element.id]);
    },
    [commit, elements, profile, theme],
  );

  const toPagePercent = useCallback((clientX: number, clientY: number) => {
    const rect = pageRef.current!.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
      threshold: (SNAP_PX / rect.width) * 100,
    };
  }, []);

  // ---- pointer gestures -------------------------------------------------------------
  const runGesture = useCallback(
    (event: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || !pageRef.current) return;
      const point = toPagePercent(event.clientX, event.clientY);
      const snapping = !event.altKey;
      if (gesture.type === 'move') {
        const starts = gesture.ids.map((id) => gesture.starts[id]);
        const bounds = boundsOf(starts);
        const { box, guides: nextGuides } = moveBox(
          bounds,
          point.x - gesture.x,
          point.y - gesture.y,
          snapping ? gesture.targets : null,
          point.threshold,
        );
        const dx = box.x - bounds.x;
        const dy = box.y - bounds.y;
        const next: Draft = {};
        for (const id of gesture.ids)
          next[id] = { x: tidy(gesture.starts[id].x + dx), y: tidy(gesture.starts[id].y + dy) };
        setDraft(next);
        setGuides(nextGuides);
      } else if (gesture.type === 'resize' && gesture.rotation % 360 !== 0) {
        // Rotated items resize along their own axes; snapping to page lines does not apply.
        const rect = pageRef.current.getBoundingClientRect();
        const box = resizeRotatedBox(
          gesture.start,
          gesture.rotation,
          gesture.handle,
          point.x - gesture.x,
          point.y - gesture.y,
          rect.width,
          rect.height,
          event.shiftKey,
        );
        setDraft({ [gesture.id]: { x: tidy(box.x), y: tidy(box.y), w: tidy(box.w), h: tidy(box.h) } });
        setGuides({ x: [], y: [] });
      } else if (gesture.type === 'group-resize') {
        // Stretch the selection box, then fit every selected item into it.
        const { box: bounds, guides: nextGuides } = resizeBox(
          gesture.bounds,
          gesture.handle,
          point.x - gesture.x,
          point.y - gesture.y,
          {
            keepRatio: event.shiftKey,
            targets: snapping ? gesture.targets : null,
            threshold: point.threshold,
          },
        );
        const scaled = scaleBoxes(gesture.starts, gesture.bounds, bounds);
        setDraft(
          Object.fromEntries(
            gesture.ids.map((id, index) => [
              id,
              {
                x: tidy(scaled[index].x),
                y: tidy(scaled[index].y),
                w: tidy(scaled[index].w),
                h: tidy(scaled[index].h),
              },
            ]),
          ),
        );
        setGuides(nextGuides);
      } else if (gesture.type === 'resize') {
        const { box, guides: nextGuides } = resizeBox(
          gesture.start,
          gesture.handle,
          point.x - gesture.x,
          point.y - gesture.y,
          {
            keepRatio: event.shiftKey,
            targets: snapping ? gesture.targets : null,
            threshold: point.threshold,
          },
        );
        setDraft({ [gesture.id]: { x: tidy(box.x), y: tidy(box.y), w: tidy(box.w), h: tidy(box.h) } });
        setGuides(nextGuides);
      } else if (gesture.type === 'rotate') {
        setDraft({
          [gesture.id]: {
            rotate: rotationFromPointer(gesture.cx, gesture.cy, event.clientX, event.clientY, event.shiftKey),
          },
        });
      } else {
        const box = boxFromPoints(gesture.x, gesture.y, point.x, point.y);
        setMarquee(box);
        const hits = elements
          .filter((element) => !element.locked && intersects(box, element))
          .map((e) => e.id);
        setSelection(gesture.additive ? [...new Set([...gesture.base, ...hits])] : hits);
      }
    },
    [elements, setDraft, toPagePercent],
  );

  const onWindowPointerMove = useCallback(
    (event: PointerEvent) => {
      // Process at most once per animation frame so dragging stays smooth on slow phones.
      cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(() => runGesture(event));
    },
    [runGesture],
  );

  const endGesture = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    window.removeEventListener('pointermove', onWindowPointerMove);
    gestureRef.current = null;
    setGuides({ x: [], y: [] });
    setMarquee(null);
    // Save once per gesture: one autosave and one undo step, however long the drag was.
    const finished = draftRef.current;
    setDraft(null);
    if (finished && Object.keys(finished).length)
      commit(
        elements.map((element) => (finished[element.id] ? { ...element, ...finished[element.id] } : element)),
      );
  }, [commit, elements, onWindowPointerMove, setDraft]);

  const beginGesture = useCallback(
    (gesture: Gesture) => {
      gestureRef.current = gesture;
      window.addEventListener('pointermove', onWindowPointerMove);
      window.addEventListener('pointerup', endGesture, { once: true });
      window.addEventListener('pointercancel', endGesture, { once: true });
    },
    [endGesture, onWindowPointerMove],
  );

  const onElementPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
      if (event.button !== 0 || editingId === id) return;
      event.stopPropagation();
      event.preventDefault();
      if (editingId) setEditingId('');
      const additive = event.shiftKey || event.ctrlKey || event.metaKey;
      if (additive) {
        setSelection((current) =>
          current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
        return;
      }
      const ids = selection.includes(id) ? selection : [id];
      if (!selection.includes(id)) setSelection([id]);
      const movable = elements.filter((element) => ids.includes(element.id) && !element.locked);
      if (!movable.length) return;
      const point = toPagePercent(event.clientX, event.clientY);
      beginGesture({
        type: 'move',
        ids: movable.map((element) => element.id),
        x: point.x,
        y: point.y,
        starts: Object.fromEntries(movable.map((element) => [element.id, element])),
        targets: snapTargets(elements.filter((element) => !ids.includes(element.id))),
      });
    },
    [beginGesture, editingId, elements, selection, toPagePercent],
  );

  const onPagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (editingId) setEditingId('');
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    const point = toPagePercent(event.clientX, event.clientY);
    if (!additive) setSelection([]);
    beginGesture({ type: 'marquee', x: point.x, y: point.y, additive, base: additive ? selection : [] });
  };

  const onHandlePointerDown = (event: ReactPointerEvent<HTMLElement>, handle: Handle) => {
    event.stopPropagation();
    event.preventDefault();
    const point = toPagePercent(event.clientX, event.clientY);
    if (primary) {
      if (primary.locked) return;
      beginGesture({
        type: 'resize',
        id: primary.id,
        handle,
        x: point.x,
        y: point.y,
        start: primary,
        rotation: primary.rotate || 0,
        targets: snapTargets(elements.filter((element) => element.id !== primary.id)),
      });
      return;
    }
    // Several items: locked ones stay as they are.
    const movable = selectedElements.filter((element) => !element.locked);
    if (movable.length < 2) return;
    beginGesture({
      type: 'group-resize',
      ids: movable.map((element) => element.id),
      handle,
      x: point.x,
      y: point.y,
      starts: movable.map(({ x, y, w, h }) => ({ x, y, w, h })),
      bounds: boundsOf(movable),
      targets: snapTargets(elements.filter((element) => !selection.includes(element.id))),
    });
  };

  const onRotatePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!primary || primary.locked || !pageRef.current) return;
    event.stopPropagation();
    event.preventDefault();
    const rect = pageRef.current.getBoundingClientRect();
    beginGesture({
      type: 'rotate',
      id: primary.id,
      cx: rect.left + ((primary.x + primary.w / 2) / 100) * rect.width,
      cy: rect.top + ((primary.y + primary.h / 2) / 100) * rect.height,
    });
  };

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener('pointermove', onWindowPointerMove);
    },
    [onWindowPointerMove],
  );

  // ---- editing text in place ------------------------------------------------------------
  const onDoubleClick = useCallback(
    (id: string) => {
      const element = elements.find((item) => item.id === id);
      if (!element || element.locked) return;
      if (
        element.kind === 'text' ||
        element.kind === 'table' ||
        (element.kind === 'field' && isEditableField(element.binding))
      ) {
        setSelection([id]);
        setEditingId(id);
      } else if (element.kind === 'image' && element.binding !== 'photo') {
        setSelection([id]);
        imageInputRef.current?.click();
      }
    },
    [elements],
  );

  const onFinishEditing = useCallback(
    (id: string, value: string | null) => {
      setEditingId('');
      const element = elements.find((item) => item.id === id);
      if (!element || value === null) return;
      if (element.kind === 'text') {
        if (value !== element.text) patchElements([id], { text: value });
      } else if (isEditableField(element.binding) && value !== fieldText(profile, element.binding)) {
        onEditField(element.binding, value);
      }
    },
    [elements, onEditField, patchElements, profile],
  );

  const onTableCell = useCallback(
    (id: string, row: number, column: number, value: string) =>
      patchElements([id], (element) =>
        element.table
          ? {
              table: {
                ...element.table,
                rows: element.table.rows.map((cells, r) =>
                  r === row ? cells.map((cell, c) => (c === column ? value : cell)) : cells,
                ),
              },
            }
          : {},
      ),
    [patchElements],
  );

  // ---- actions ----------------------------------------------------------------------------
  const applyColor = useCallback(
    (ids: string[], color: string) =>
      patchElements(ids, (element) => (isFillable(element) ? { fill: color } : { color })),
    [patchElements],
  );
  const onColorDrop = useCallback((id: string, color: string) => applyColor([id], color), [applyColor]);

  const deleteSelection = () => {
    commit(elements.filter((element) => !selection.includes(element.id) || element.locked));
    setSelection([]);
  };
  const duplicate = (source: DesignElement[]) => {
    const copies = source.map((element) => ({
      ...element,
      id: makeId(),
      x: tidy(Math.min(100 - element.w, element.x + 2)),
      y: tidy(Math.min(100 - element.h, element.y + 2)),
      locked: false,
    }));
    commit([...elements, ...copies]);
    setSelection(copies.map((element) => element.id));
  };
  const reorder = (direction: 'forward' | 'backward' | 'front' | 'back') => {
    if (!selection.length) return;
    const chosen = elements.filter((element) => selection.includes(element.id));
    const rest = elements.filter((element) => !selection.includes(element.id));
    if (direction === 'front') return commit([...rest, ...chosen]);
    if (direction === 'back') return commit([...chosen, ...rest]);
    const next = [...elements];
    const indices = selection
      .map((id) => next.findIndex((element) => element.id === id))
      .sort((a, b) => a - b);
    if (direction === 'forward') indices.reverse();
    for (const index of indices) {
      const target = index + (direction === 'forward' ? 1 : -1);
      if (target < 0 || target >= next.length || selection.includes(next[target].id)) continue;
      [next[index], next[target]] = [next[target], next[index]];
    }
    commit(next);
  };
  const align = (edge: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!selectionBox) return;
    // One item aligns to the page; several align to each other.
    const frame = selectedElements.length > 1 ? selectionBox : { x: 0, y: 0, w: 100, h: 100 };
    patchElements(selection, (element) => {
      switch (edge) {
        case 'left':
          return { x: tidy(frame.x) };
        case 'center':
          return { x: tidy(frame.x + (frame.w - element.w) / 2) };
        case 'right':
          return { x: tidy(frame.x + frame.w - element.w) };
        case 'top':
          return { y: tidy(frame.y) };
        case 'middle':
          return { y: tidy(frame.y + (frame.h - element.h) / 2) };
        default:
          return { y: tidy(frame.y + frame.h - element.h) };
      }
    });
  };
  const distribute = () => {
    if (selectedElements.length < 3 || !selectionBox) return;
    const sorted = [...selectedElements].sort((a, b) => a.y - b.y);
    const gap = (selectionBox.h - sorted.reduce((sum, element) => sum + element.h, 0)) / (sorted.length - 1);
    let cursor = selectionBox.y;
    const positions: Record<string, number> = {};
    for (const element of sorted) {
      positions[element.id] = tidy(cursor);
      cursor += element.h + gap;
    }
    patchElements(selection, (element) => ({ y: positions[element.id] }));
  };

  // ---- keyboard ---------------------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Drawing and point editing handle their own keys.
      if (drawing || pointsId) return;
      const target = event.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable))
        return;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === 'a') {
        event.preventDefault();
        setSelection(elements.filter((element) => !element.locked).map((element) => element.id));
        return;
      }
      if (mod && key === 'v' && clipboardRef.current.length) {
        event.preventDefault();
        duplicate(clipboardRef.current);
        return;
      }
      if (!selection.length) return;
      if (event.key === 'Escape') setSelection([]);
      else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        deleteSelection();
      } else if (mod && key === 'd') {
        event.preventDefault();
        duplicate(selectedElements);
      } else if (mod && key === 'c') {
        clipboardRef.current = selectedElements;
      } else if (event.key === ']') reorder(mod ? 'front' : 'forward');
      else if (event.key === '[') reorder(mod ? 'back' : 'backward');
      else if (event.key === 'Enter' && primary) onDoubleClick(primary.id);
      else if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        const step = event.shiftKey ? 2 : 0.5;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        patchElements(
          selectedElements.filter((element) => !element.locked).map((element) => element.id),
          (element) => ({
            x: tidy(Math.min(100 - element.w, Math.max(0, element.x + dx))),
            y: tidy(Math.min(100 - element.h, Math.max(0, element.y + dy))),
          }),
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // ---- drag and drop from the tray --------------------------------------------------------
  const onPageDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes(ELEMENT_MIME) || event.dataTransfer.types.includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
  };
  const onPageDrop = async (event: ReactDragEvent<HTMLDivElement>) => {
    const point = toPagePercent(event.clientX, event.clientY);
    const raw = event.dataTransfer.getData(ELEMENT_MIME);
    if (raw) {
      event.preventDefault();
      addElement(JSON.parse(raw) as ElementSpec, point);
      return;
    }
    // A picture file dragged in from the computer becomes a picture on the page.
    const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith('image/'));
    if (!file) return;
    event.preventDefault();
    const element = {
      ...createElement({ kind: 'image' }, profile, point),
      imageDataUrl: await resizeImageToDataUrl(file, 1200),
    };
    commit([...elements, element]);
    setSelection([element.id]);
  };

  const onStageWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    setZoom(Math.max(0.25, Math.min(3, scale * (event.deltaY < 0 ? 1.1 : 0.9))));
  };

  const themeColors = [...new Set([theme.primary, theme.accent, theme.text, theme.muted])];
  const textSelected = selectedElements.some(isTextLike);
  // The selected item as drawn, so the toolbar shows the size and colour that are visible.
  const shownPrimary = primary ? resolveElement(primary, theme, styles) : null;
  const currentColor = shownPrimary
    ? isFillable(shownPrimary)
      ? shownPrimary.fill || theme.accent
      : shownPrimary.color || theme.text
    : undefined;
  const customisedCount = elements.filter(hasOwnStyle).length;

  return (
    <div className="dz-layout no-print">
      <aside className="dz-tray" aria-label="Elements">
        <div className="dz-panel-heading">
          <h2>Add to page</h2>
          <p>Drag onto the page or tap to add.</p>
        </div>
        {TRAY.map((group) => (
          <section className="dz-tray-group" key={group.title}>
            <h3>{group.title}</h3>
            <div className="dz-tiles">
              {group.items.map(([label, spec]) => (
                <TrayTile key={label} label={label} spec={spec} onAdd={addElement} />
              ))}
            </div>
          </section>
        ))}
        <section className="dz-tray-group">
          <h3>CV sections</h3>
          <div className="dz-tiles dz-tiles-list">
            <TrayTile label="Profile" spec={{ kind: 'section', binding: 'summary' }} onAdd={addElement} />
            {SECTION_DEFS.slice(0, 12).map((section) => (
              <TrayTile
                key={section.type}
                label={section.title}
                spec={{ kind: 'section', binding: section.type }}
                onAdd={addElement}
              />
            ))}
          </div>
        </section>
        <section className="dz-tray-group">
          <h3>Colours</h3>
          <p className="dz-hint">Tap to colour the selection, or drag a colour onto any item.</p>
          <Swatches
            colors={[...themeColors, ...PALETTE.filter((color) => !themeColors.includes(color))]}
            onPick={(color) => selection.length && applyColor(selection, color)}
            current={currentColor}
          />
        </section>
      </aside>

      <div className="dz-main">
        <div className="dz-topbar">
          <div className="dz-zoom" role="group" aria-label="Zoom">
            <ToolButton label="Zoom out" onClick={() => setZoom(Math.max(0.25, scale / 1.2))}>
              −
            </ToolButton>
            <button
              type="button"
              className="dz-zoom-value"
              onClick={() => setZoom('fit')}
              title="Fit page to screen"
            >
              {Math.round(scale * 100)}%
            </button>
            <ToolButton label="Zoom in" onClick={() => setZoom(Math.min(3, scale * 1.2))}>
              +
            </ToolButton>
          </div>
          <select
            aria-label="Paper size"
            value={doc.pageSize}
            onChange={(event) => updateDoc({ pageSize: event.target.value as PageSize })}
          >
            <option value="A4">A4</option>
            <option value="Letter">US Letter</option>
            <option value="Legal">US Legal</option>
            <option value="A5">A5 (small)</option>
          </select>
          <span className="dz-topbar-spacer" />
          <button
            type="button"
            className="button button-small button-light"
            onClick={() => {
              if (!elements.length || window.confirm('Replace this page with the starter layout?'))
                commit(createDesignElements());
            }}
          >
            Starter layout
          </button>
          <button
            type="button"
            className="button button-small button-light"
            onClick={() => {
              if (window.confirm('Remove everything from this page? You can undo this.')) commit([]);
            }}
          >
            Clear page
          </button>
          <button
            type="button"
            data-tour="save-template"
            className="button button-small button-primary"
            onClick={saveTemplate}
          >
            Save as my template
          </button>
        </div>

        {clippedCount > 0 && (
          <p className="tool-warning dz-clip-warning" role="status">
            {clippedCount === 1 ? 'One box has' : `${clippedCount} boxes have`} more text than fits (red
            outline). The hidden part is left out of the PDF: drag the box's corner to make it taller, or make
            its text smaller.
          </p>
        )}
        <div className="dz-stage" ref={stageRef} onWheel={onStageWheel}>
          <div className="dz-page-frame" style={{ width: page.w * scale, height: page.h * scale }}>
            <div
              ref={pageRef}
              className={`cv-paper custom-paper dz-page paper-${doc.pageSize.toLowerCase()}`}
              style={
                {
                  width: page.w,
                  height: page.h,
                  minHeight: page.h,
                  transform: `scale(${scale})`,
                  '--cv-primary': theme.primary,
                  '--cv-accent': theme.accent,
                  '--cv-text': theme.text,
                  '--cv-muted': theme.muted,
                  '--cv-bg': theme.background,
                  '--cv-font': fontFamilies(theme.font),
                  '--cv-bangla': banglaFontFor(theme.font),
                } as CSSProperties
              }
              onPointerDown={onPagePointerDown}
              onDragOver={onPageDragOver}
              onDrop={onPageDrop}
            >
              {view.map((element, index) => (
                <CanvasElement
                  key={element.id}
                  element={element}
                  index={index}
                  theme={theme}
                  profile={profile}
                  selected={selection.includes(element.id)}
                  editing={editingId === element.id}
                  onPointerDown={onElementPointerDown}
                  onDoubleClick={onDoubleClick}
                  onColorDrop={onColorDrop}
                  onFinishEditing={onFinishEditing}
                  onTableCell={onTableCell}
                  styles={styles}
                  pageWidth={page.w}
                />
              ))}
              {!view.length && (
                <div className="dz-empty">
                  <strong>Your blank page</strong>
                  <span>Drag text, shapes or CV sections here from the left.</span>
                </div>
              )}
            </div>

            <div className="dz-overlay" aria-hidden={!selectionBox}>
              {guides.x.map((x) => (
                <span key={`gx${x}`} className="dz-guide dz-guide-v" style={{ left: `${x}%` }} />
              ))}
              {guides.y.map((y) => (
                <span key={`gy${y}`} className="dz-guide dz-guide-h" style={{ top: `${y}%` }} />
              ))}
              {marquee && (
                <span
                  className="dz-marquee"
                  style={{
                    left: `${marquee.x}%`,
                    top: `${marquee.y}%`,
                    width: `${marquee.w}%`,
                    height: `${marquee.h}%`,
                  }}
                />
              )}
              {drawing && (
                <ShapeDrawer
                  pageAspect={page.w / page.h}
                  onCancel={() => setDrawing(false)}
                  onFinish={(box, points) => {
                    const base = createElement(
                      { kind: 'shape', shape: 'rect' },
                      profile,
                      undefined,
                      elements,
                    );
                    const shape: DesignElement = { ...base, ...box, shape: 'custom', points };
                    commit([...elements, shape]);
                    setDrawing(false);
                    setSelection([shape.id]);
                    // Straight away offer to bend the sides.
                    setPointsId(shape.id);
                  }}
                />
              )}
              {pointsElement && (
                <PointEditor
                  element={pointsElement}
                  pageAspect={page.w / page.h}
                  onChange={(patch) =>
                    commit(
                      elements.map((element) =>
                        element.id === pointsElement.id ? { ...element, ...patch } : element,
                      ),
                    )
                  }
                  onDone={() => setPointsId('')}
                />
              )}
              {selectionBox && !editingId && !pointsElement && !drawing && (
                <div
                  className={`dz-selection${primary?.locked ? ' is-locked' : ''}`}
                  style={{
                    left: `${selectionBox.x}%`,
                    top: `${selectionBox.y}%`,
                    width: `${selectionBox.w}%`,
                    height: `${selectionBox.h}%`,
                    transform: primary?.rotate ? `rotate(${primary.rotate}deg)` : undefined,
                  }}
                >
                  {((primary && !primary.locked) ||
                    (!primary && selectedElements.filter((element) => !element.locked).length > 1)) && (
                    <>
                      {HANDLES.map((handle) => (
                        <span
                          key={handle}
                          className={`dz-handle dz-handle-${handle}`}
                          onPointerDown={(event) => onHandlePointerDown(event, handle)}
                        />
                      ))}
                      {primary && (
                        <span
                          className="dz-rotate"
                          onPointerDown={onRotatePointerDown}
                          title="Drag to rotate (Shift snaps)"
                        />
                      )}
                    </>
                  )}
                </div>
              )}
              {selectionBox && !draft && !marquee && !pointsElement && !drawing && (
                <div
                  className={`dz-toolbar${selectionBox.y < 9 ? ' is-below' : ''}`}
                  style={{
                    left: `${Math.min(Math.max(selectionBox.x + selectionBox.w / 2, 18), 82)}%`,
                    top: selectionBox.y < 9 ? `${selectionBox.y + selectionBox.h}%` : `${selectionBox.y}%`,
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                >
                  <ToolButton
                    label="Colour"
                    onClick={() => setShowColors((value) => !value)}
                    active={showColors}
                  >
                    <span className="dz-color-dot" style={{ background: currentColor || theme.accent }} />
                  </ToolButton>
                  {textSelected && (
                    <>
                      <ToolButton
                        label="Smaller text"
                        onClick={() =>
                          patchElements(selection, (element) => ({
                            fontSize: Math.max(
                              6,
                              (resolveElement(element, theme, styles).fontSize || 10) - 1,
                            ),
                          }))
                        }
                      >
                        A−
                      </ToolButton>
                      <span className="dz-font-size">{shownPrimary?.fontSize || 10}</span>
                      <ToolButton
                        label="Larger text"
                        onClick={() =>
                          patchElements(selection, (element) => ({
                            fontSize: Math.min(
                              96,
                              (resolveElement(element, theme, styles).fontSize || 10) + 1,
                            ),
                          }))
                        }
                      >
                        A+
                      </ToolButton>
                      <ToolButton
                        label="Bold"
                        active={Boolean(shownPrimary?.bold)}
                        onClick={() => patchElements(selection, { bold: !shownPrimary?.bold })}
                      >
                        <b>B</b>
                      </ToolButton>
                      <ToolButton
                        label="Italic"
                        active={Boolean(shownPrimary?.italic)}
                        onClick={() => patchElements(selection, { italic: !shownPrimary?.italic })}
                      >
                        <i>I</i>
                      </ToolButton>
                      <ToolButton
                        label={`Text alignment: ${primary?.align || 'left'}`}
                        onClick={() => {
                          const order = ['left', 'center', 'right'] as const;
                          const next = order[(order.indexOf(primary?.align || 'left') + 1) % order.length];
                          patchElements(selection, { align: next });
                        }}
                      >
                        {primary?.align === 'center' ? '≡' : primary?.align === 'right' ? '⫶' : '☰'}
                      </ToolButton>
                    </>
                  )}
                  {primary && (primary.kind === 'text' || isEditableField(primary.binding)) && (
                    <ToolButton label="Edit text" onClick={() => onDoubleClick(primary.id)}>
                      ✎
                    </ToolButton>
                  )}
                  <span className="dz-toolbar-sep" />
                  <ToolButton label="Bring forward" onClick={() => reorder('forward')}>
                    ⬆
                  </ToolButton>
                  <ToolButton label="Send backward" onClick={() => reorder('backward')}>
                    ⬇
                  </ToolButton>
                  <ToolButton label="Duplicate (Ctrl+D)" onClick={() => duplicate(selectedElements)}>
                    ⧉
                  </ToolButton>
                  <ToolButton
                    label={primary?.locked ? 'Unlock' : 'Lock'}
                    active={Boolean(primary?.locked)}
                    onClick={() => patchElements(selection, { locked: !primary?.locked })}
                  >
                    {primary?.locked ? '🔒' : '🔓'}
                  </ToolButton>
                  <ToolButton label="Delete (Del)" onClick={deleteSelection}>
                    🗑
                  </ToolButton>
                  {showColors && (
                    <div className="dz-toolbar-popover">
                      <Swatches
                        colors={[...themeColors, ...PALETTE.filter((color) => !themeColors.includes(color))]}
                        onPick={(color) => applyColor(selection, color)}
                        current={currentColor}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <p className="dz-shortcuts">
          Drag to move · handles to resize (Shift keeps shape) · top handle rotates · double-click text to
          edit · Shift-click or drag a box to select several · arrows nudge · Del deletes · Ctrl+D duplicates
          · Alt turns off snapping
        </p>
      </div>

      <aside className="dz-properties" aria-label="Properties">
        {primary ? (
          <ElementProperties
            element={shownPrimary!}
            own={primary}
            onEditPoints={
              primary.kind === 'shape' && !primary.locked
                ? () => {
                    setEditingId('');
                    setPointsId(primary.id);
                  }
                : undefined
            }
            onReset={() =>
              // Replace rather than merge: merging would keep the settings being cleared.
              commit(
                elements.map((element) => (element.id === primary.id ? clearOwnStyle(element) : element)),
              )
            }
            onUseForWholeCv={() => {
              updateDoc({
                templateId: 'custom',
                designStyles: styleFromElement(styles, primary, theme),
                designElements: elements.map((element) =>
                  element.id === primary.id ? clearOwnStyle(element) : element,
                ),
              });
            }}
            theme={theme}
            pageRatio={page.w / page.h}
            onChange={(patch) => patchElements([primary.id], patch)}
            onUploadImage={() => imageInputRef.current?.click()}
          />
        ) : selectedElements.length > 1 ? (
          <div className="dz-panel">
            <div className="dz-panel-heading">
              <h2>{selectedElements.length} items selected</h2>
              <p>Move them together, or line them up.</p>
            </div>
            <AlignButtons onAlign={align} />
            <button
              type="button"
              className="button button-small button-light button-block"
              onClick={distribute}
              disabled={selectedElements.length < 3}
            >
              Space evenly (top to bottom)
            </button>
          </div>
        ) : (
          <CvStylePanel
            theme={theme}
            styles={styles}
            customisedCount={customisedCount}
            onTheme={(next) => updateDoc({ theme: next })}
            onStyles={(next) => updateDoc({ designStyles: next })}
            onResetAll={() => {
              if (
                window.confirm(
                  'Make every item use the CV style? Their own colours and sizes are removed. You can undo this.',
                )
              )
                commit(elements.map(clearOwnStyle));
            }}
          />
        )}
        {selection.length > 0 && primary && <AlignButtons onAlign={align} />}
        <LayersPanel
          elements={view}
          profile={profile}
          selection={selection}
          onSelect={(id, additive) =>
            setSelection((current) =>
              additive
                ? current.includes(id)
                  ? current.filter((item) => item !== id)
                  : [...current, id]
                : [id],
            )
          }
          onToggleLock={(id) => patchElements([id], (element) => ({ locked: !element.locked }))}
        />
      </aside>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="visually-hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file || !primary) return;
          patchElements([primary.id], { imageDataUrl: await resizeImageToDataUrl(file, 900) });
        }}
      />
    </div>
  );
}

function AlignButtons({
  onAlign,
}: {
  onAlign: (edge: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
}) {
  const items = [
    ['left', '⇤', 'Align left'],
    ['center', '↔', 'Centre horizontally'],
    ['right', '⇥', 'Align right'],
    ['top', '⤒', 'Align top'],
    ['middle', '↕', 'Centre vertically'],
    ['bottom', '⤓', 'Align bottom'],
  ] as const;
  return (
    <div className="dz-align" role="group" aria-label="Align">
      {items.map(([edge, symbol, label]) => (
        <ToolButton key={edge} label={label} onClick={() => onAlign(edge)}>
          {symbol}
        </ToolButton>
      ))}
    </div>
  );
}

function LayersPanel({
  elements,
  profile,
  selection,
  onSelect,
  onToggleLock,
}: {
  elements: DesignElement[];
  profile: Profile;
  selection: string[];
  onSelect: (id: string, additive: boolean) => void;
  onToggleLock: (id: string) => void;
}) {
  const label = (element: DesignElement) => {
    if (element.kind === 'text') return element.text?.split('\n')[0] || 'Text';
    if (element.kind === 'field') return fieldText(profile, element.binding).slice(0, 28);
    if (element.kind === 'section')
      return element.binding === 'summary'
        ? 'Profile'
        : SECTION_DEFS.find((def) => def.type === element.binding)?.title || 'Section';
    if (element.kind === 'shape') return `${element.shape || 'rect'} shape`;
    if (element.kind === 'divider') return 'Line';
    if (element.kind === 'image') return element.binding === 'photo' ? 'Photo' : 'Image';
    return element.kind;
  };
  if (!elements.length) return null;
  return (
    <div className="dz-panel dz-layers">
      <div className="dz-panel-heading">
        <h2>Layers</h2>
        <p>Top of the list is in front.</p>
      </div>
      <ol>
        {[...elements].reverse().map((element) => (
          <li key={element.id} className={selection.includes(element.id) ? 'is-selected' : ''}>
            <button
              type="button"
              className="dz-layer-name"
              onClick={(event) => onSelect(element.id, event.shiftKey || event.ctrlKey || event.metaKey)}
            >
              {label(element)}
            </button>
            <button
              type="button"
              className="dz-layer-lock"
              onClick={() => onToggleLock(element.id)}
              aria-label={element.locked ? 'Unlock layer' : 'Lock layer'}
              title={element.locked ? 'Unlock' : 'Lock'}
            >
              {element.locked ? '🔒' : '🔓'}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
