import type {
  CVTheme,
  DesignElement,
  DesignStyles,
  DesignTable,
  LineStyle,
  ShadowStyle,
  TextRole,
  TextStyle,
} from './types';

// The CV-wide design style and how each item combines it with its own settings.
// An item's own value always wins; anything it leaves unset comes from the CV style,
// and a style colour left unset comes from the theme.

export const TEXT_ROLES: { role: TextRole; label: string }[] = [
  { role: 'title', label: 'Title' },
  { role: 'heading', label: 'Heading' },
  { role: 'subheading', label: 'Subheading' },
  { role: 'body', label: 'Body text' },
  { role: 'small', label: 'Small text' },
];

export function defaultDesignStyles(): DesignStyles {
  return {
    text: {
      // px on a 794 px wide A4 page (12 px prints at 9 pt).
      title: { size: 30, bold: true },
      heading: { size: 14.5, bold: true, uppercase: true, letterSpacing: 0.5 },
      subheading: { size: 13.5 },
      body: { size: 12 },
      small: { size: 10.5 },
    },
    shape: { radius: 0, strokeWidth: 2, strokeStyle: 'solid', shadow: 'none' },
    line: { width: 2, style: 'solid' },
    picture: { shape: 'rounded', strokeWidth: 2, shadow: 'none', grayscale: false },
    table: { header: true, striped: false, borders: 'all' },
  };
}

/** The theme colour a text style uses when it has no colour of its own. */
export function roleColor(role: TextRole, theme: CVTheme): string {
  if (role === 'title' || role === 'heading') return theme.primary;
  if (role === 'subheading' || role === 'small') return theme.muted;
  return theme.text;
}

/** The text style an item follows when it has not been given one. */
export function defaultRole(element: DesignElement): TextRole {
  if (element.kind === 'field')
    return element.binding === 'name'
      ? 'title'
      : element.binding === 'headline'
        ? 'subheading'
        : element.binding === 'contact' || element.binding === 'email'
          ? 'small'
          : 'body';
  if (element.kind === 'table' || element.kind === 'skill') return 'small';
  return 'body';
}

const usesTextStyle = (element: DesignElement) =>
  !['shape', 'divider', 'image', 'icon', 'qr'].includes(element.kind);

/** Every per-item setting that can override the CV style. Clearing them restores the CV style. */
export const STYLE_KEYS = [
  'role',
  'fontSize',
  'color',
  'color2',
  'bold',
  'italic',
  'underline',
  'uppercase',
  'letterSpacing',
  'lineHeight',
  'font',
  'highlight',
  'fill',
  'fill2',
  'gradientAngle',
  'fillType',
  'fill3',
  'shine',
  'radius',
  'stroke',
  'strokeWidth',
  'strokeStyle',
  'shadow',
  'shape',
  'grayscale',
  'imageFit',
  'align',
] as const satisfies readonly (keyof DesignElement)[];

const TABLE_STYLE_KEYS = [
  'header',
  'striped',
  'borders',
  'borderColor',
  'headerFill',
  'headerColor',
  'stripeFill',
] as const;

/** True when the item has any setting of its own instead of following the CV style. */
export function hasOwnStyle(element: DesignElement): boolean {
  return (
    STYLE_KEYS.some(
      // A shape's outline (circle, triangle…) is what it is, not a style choice.
      (key) => key !== 'role' && !(key === 'shape' && element.kind === 'shape') && element[key] !== undefined,
    ) || TABLE_STYLE_KEYS.some((key) => element.table?.[key] !== undefined)
  );
}

/** Removes the item's own style settings so it follows the CV style again. */
export function clearOwnStyle(element: DesignElement): DesignElement {
  const next: DesignElement = { ...element };
  for (const key of STYLE_KEYS) {
    // Keep the outline of a shape and the text style the user picked for the item.
    if (key === 'role' || (key === 'shape' && element.kind === 'shape')) continue;
    delete next[key];
  }
  if (next.table) {
    const table: DesignTable = { rows: next.table.rows };
    next.table = table;
  }
  return next;
}

/**
 * The item as it should be drawn: its own settings, with everything else filled in from
 * the CV style and theme. 'none' values (no border, no shadow, solid fill) are kept so the
 * renderer can tell "switched off" from "not set".
 */
export function resolveElement(
  element: DesignElement,
  theme: CVTheme,
  styles: DesignStyles = defaultDesignStyles(),
): DesignElement {
  const out: DesignElement = { ...element };
  if (usesTextStyle(element)) {
    const role = element.role ?? defaultRole(element);
    const text: TextStyle = styles.text[role];
    out.fontSize ??= text.size;
    out.color ??= text.color ?? roleColor(role, theme);
    out.bold ??= text.bold;
    out.italic ??= text.italic;
    out.uppercase ??= text.uppercase;
    out.letterSpacing ??= text.letterSpacing;
    out.lineHeight ??= text.lineHeight;
    out.font ??= text.font;
  }
  if (element.kind === 'shape') {
    const shape = styles.shape;
    if (element.fill === undefined) {
      out.fill = shape.fill ?? theme.accent;
      out.fill2 ??= shape.fill2;
      out.gradientAngle ??= shape.gradientAngle;
    }
    out.radius ??= shape.radius || undefined;
    out.stroke ??= shape.stroke;
    out.strokeWidth ??= shape.strokeWidth;
    out.strokeStyle ??= shape.strokeStyle;
    out.shadow ??= shape.shadow;
  }
  if (element.kind === 'divider') {
    out.fill ??= styles.line.color ?? theme.accent;
    out.strokeWidth ??= styles.line.width;
    out.strokeStyle ??= styles.line.style;
  }
  if (element.kind === 'image') {
    const picture = styles.picture;
    out.shape ??= picture.shape;
    out.stroke ??= picture.stroke;
    out.strokeWidth ??= picture.strokeWidth;
    out.shadow ??= picture.shadow;
    out.grayscale ??= picture.grayscale;
  }
  if (element.kind === 'table' && element.table) {
    const table = styles.table;
    out.table = {
      ...element.table,
      header: element.table.header ?? table.header,
      striped: element.table.striped ?? table.striped,
      borders: element.table.borders ?? table.borders,
      borderColor: element.table.borderColor ?? table.borderColor ?? theme.muted,
      headerFill: element.table.headerFill ?? table.headerFill ?? theme.primary,
      headerColor: element.table.headerColor ?? table.headerColor ?? '#ffffff',
      stripeFill: element.table.stripeFill ?? table.stripeFill ?? '#f1f4fa',
    };
  }
  if (out.fill2 === 'none') out.fill2 = undefined;
  if (out.stroke === 'none') out.stroke = undefined;
  if (out.shadow === 'none') out.shadow = undefined;
  return out;
}

// ---- reading saved styles ---------------------------------------------------------------------

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === 'object' && value !== null;
const color = (value: unknown) =>
  typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value) ? value : undefined;
const number = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;
const LINE_STYLES: readonly LineStyle[] = ['solid', 'dashed', 'dotted', 'double'];
const SHADOWS: readonly ShadowStyle[] = ['none', 'soft', 'strong'];
const FONTS = ['Inter', 'Georgia', 'Arial', 'Trebuchet MS'] as const;

/** Repairs a saved CV style, filling anything missing or invalid with the defaults. */
export function normalizeDesignStyles(raw: unknown): DesignStyles | undefined {
  if (!isObject(raw)) return undefined;
  const base = defaultDesignStyles();
  const text = isObject(raw.text) ? raw.text : {};
  const shape = isObject(raw.shape) ? raw.shape : {};
  const line = isObject(raw.line) ? raw.line : {};
  const picture = isObject(raw.picture) ? raw.picture : {};
  const table = isObject(raw.table) ? raw.table : {};
  const textStyles = {} as DesignStyles['text'];
  for (const { role } of TEXT_ROLES) {
    const style = isObject(text[role]) ? (text[role] as Loose) : {};
    textStyles[role] = {
      size: number(style.size, base.text[role].size, 5, 96),
      color: color(style.color),
      bold: typeof style.bold === 'boolean' ? style.bold : base.text[role].bold,
      italic: typeof style.italic === 'boolean' ? style.italic : undefined,
      uppercase: typeof style.uppercase === 'boolean' ? style.uppercase : undefined,
      letterSpacing: typeof style.letterSpacing === 'number' ? style.letterSpacing : undefined,
      lineHeight: typeof style.lineHeight === 'number' ? style.lineHeight : undefined,
      font: style.font === undefined ? undefined : pick(style.font, FONTS, 'Inter'),
    };
  }
  return {
    text: textStyles,
    shape: {
      fill: color(shape.fill),
      fill2: color(shape.fill2),
      gradientAngle: typeof shape.gradientAngle === 'number' ? shape.gradientAngle : undefined,
      radius: number(shape.radius, base.shape.radius, 0, 200),
      stroke: color(shape.stroke),
      strokeWidth: number(shape.strokeWidth, base.shape.strokeWidth, 1, 20),
      strokeStyle: pick(shape.strokeStyle, LINE_STYLES, 'solid'),
      shadow: pick(shape.shadow, SHADOWS, 'none'),
    },
    line: {
      color: color(line.color),
      width: number(line.width, base.line.width, 1, 20),
      style: pick(line.style, LINE_STYLES, 'solid'),
    },
    picture: {
      shape: pick(picture.shape, ['rect', 'rounded', 'circle'] as const, base.picture.shape),
      stroke: color(picture.stroke),
      strokeWidth: number(picture.strokeWidth, base.picture.strokeWidth, 1, 20),
      shadow: pick(picture.shadow, SHADOWS, 'none'),
      grayscale: picture.grayscale === true,
    },
    table: {
      header: table.header !== false,
      striped: table.striped === true,
      borders: pick(table.borders, ['all', 'rows', 'outer', 'none'] as const, 'all'),
      borderColor: color(table.borderColor),
      headerFill: color(table.headerFill),
      headerColor: color(table.headerColor),
      stripeFill: color(table.stripeFill),
    },
  };
}

/**
 * A copy of the CV style where the style this item follows (its text style, or the style for
 * its kind of object) now matches the item's current look, so other items can share it.
 */
export function styleFromElement(styles: DesignStyles, element: DesignElement, theme: CVTheme): DesignStyles {
  const shown = resolveElement(element, theme, styles);
  const next: DesignStyles = structuredClone(styles);
  if (usesTextStyle(element)) {
    const role = element.role ?? defaultRole(element);
    next.text[role] = {
      size: shown.fontSize ?? styles.text[role].size,
      color: shown.color,
      bold: shown.bold,
      italic: shown.italic,
      uppercase: shown.uppercase,
      letterSpacing: shown.letterSpacing,
      lineHeight: shown.lineHeight,
      font: shown.font,
    };
  }
  if (element.kind === 'shape')
    next.shape = {
      fill: shown.fill === 'transparent' ? styles.shape.fill : shown.fill,
      fill2: shown.fill2,
      gradientAngle: shown.gradientAngle,
      radius: shown.radius ?? 0,
      stroke: shown.stroke,
      strokeWidth: shown.strokeWidth ?? styles.shape.strokeWidth,
      strokeStyle: shown.strokeStyle ?? 'solid',
      shadow: shown.shadow ?? 'none',
    };
  if (element.kind === 'divider')
    next.line = { color: shown.fill, width: shown.strokeWidth ?? 2, style: shown.strokeStyle ?? 'solid' };
  if (element.kind === 'image')
    next.picture = {
      shape: shown.shape === 'circle' || shown.shape === 'rect' ? shown.shape : 'rounded',
      stroke: shown.stroke,
      strokeWidth: shown.strokeWidth ?? 2,
      shadow: shown.shadow ?? 'none',
      grayscale: Boolean(shown.grayscale),
    };
  if (element.kind === 'table' && shown.table) {
    const { header, striped, borders, borderColor, headerFill, headerColor, stripeFill } = shown.table;
    next.table = {
      header: header ?? true,
      striped: striped ?? false,
      borders: borders ?? 'all',
      borderColor,
      headerFill,
      headerColor,
      stripeFill,
    };
  }
  return next;
}

/** A table's look with unset settings taken from the CV's table style and theme. */
export function resolveTable(table: DesignTable, theme: CVTheme, styles?: DesignStyles): DesignTable {
  return resolveElement({ id: 'table', kind: 'table', x: 0, y: 0, w: 100, h: 0, table }, theme, styles)
    .table!;
}

/** The table without completely empty rows, for finished CV output (editors keep them). */
export function withoutEmptyRows(table: DesignTable): DesignTable {
  return { ...table, rows: table.rows.filter((row) => row.some((cell) => cell.trim())) };
}
