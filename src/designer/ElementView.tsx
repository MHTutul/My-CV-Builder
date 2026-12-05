import { Rich } from '../components/RichText';
import { plainText } from '../lib/richText';
import { fontFamilies } from '../fontCatalog';
import { useId, useMemo, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import { QrCodeBlock } from '../components/QrCodeBlock';
import { defaultDesignStyles, roleColor } from '../designStyles';
import { banglaFontFor } from '../fonts';
import type { CVTheme, DesignElement, DesignStyles, ImageFilters, Profile, ShapeShine } from '../types';
import { POLYGONS, isOutlineShape, outlineOf, pathFor } from './shapePath';

// Shared by the designer canvas and the printed custom CV so both always look the same.
// Elements passed in here are already resolved against the CV style (see designStyles.ts).

/** Shapes drawn as SVG outlines so they can have real borders and shadows. */
export { POLYGONS };
export const isPolygon = isOutlineShape;

const TEXT_KINDS: DesignElement['kind'][] = ['text', 'field', 'section', 'icon', 'table'];
export const isTextLike = (element: DesignElement) => TEXT_KINDS.includes(element.kind);
export const isFillable = (element: DesignElement) => element.kind === 'shape' || element.kind === 'divider';
/** Items that can have a border drawn around their box (a line's thickness is its own setting). */
export const canHaveBorder = (element: DesignElement) => element.kind !== 'divider';

const BOX_SHADOWS = { soft: '0 2px 8px rgba(17, 24, 39, 0.16)', strong: '0 8px 22px rgba(17, 24, 39, 0.3)' };
const DROP_SHADOWS = {
  soft: 'drop-shadow(0 2px 4px rgba(17, 24, 39, 0.22))',
  strong: 'drop-shadow(0 6px 10px rgba(17, 24, 39, 0.35))',
};
const SVG_DASHES: Record<string, string | undefined> = { dashed: '6 4', dotted: '1.5 3' };

function shapeRadius(element: DesignElement): string | undefined {
  switch (element.shape) {
    case 'circle':
      return '50%';
    case 'pill':
      return '999px';
    case 'rounded':
      return '12px';
    default:
      return element.radius ? `${element.radius}px` : undefined;
  }
}

/** A solid colour, or a linear gradient when a second colour is set. */
export function paint(first: string, second?: string, angle = 135): string {
  return second ? `linear-gradient(${angle}deg, ${first}, ${second})` : first;
}

/** Shading laid over a shape's colour (CSS layers, light and dark only, so any colour works). */
const SHINE_CSS: Record<ShapeShine, string> = {
  gloss:
    'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.12) 50%, rgba(255,255,255,0) 51%)',
  soft: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.5), rgba(255,255,255,0) 60%)',
  shade: 'linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.38))',
  edges: 'radial-gradient(circle, rgba(0,0,0,0) 50%, rgba(0,0,0,0.32))',
};

/** A shape's fill: one colour, or a gradient (two or three colours, straight or from the centre), with shading. */
export function shapePaint(element: DesignElement, fill: string): string {
  if (fill === 'transparent') return 'transparent';
  const stops = [fill, element.fill3, element.fill2].filter(Boolean).join(', ');
  const base = element.fill2
    ? element.fillType === 'radial'
      ? `radial-gradient(circle at 50% 50%, ${stops})`
      : `linear-gradient(${element.gradientAngle ?? 135}deg, ${stops})`
    : fill;
  return element.shine ? `${SHINE_CSS[element.shine]}, ${base}` : base;
}

/** CSS font-family list for an element, with the matching bundled Bangla font. */
function fontFamily(font: CVTheme['font']): string {
  return `${fontFamilies(font)}, ${banglaFontFor(font)}, sans-serif`;
}

/** CSS filter text for picture colour grading. */
export function filterCss(filters?: ImageFilters): string {
  if (!filters) return '';
  return [
    filters.brightness !== undefined ? `brightness(${filters.brightness})` : '',
    filters.contrast !== undefined ? `contrast(${filters.contrast})` : '',
    filters.saturate !== undefined ? `saturate(${filters.saturate})` : '',
    filters.sepia ? `sepia(${filters.sepia})` : '',
    filters.hue ? `hue-rotate(${filters.hue}deg)` : '',
    filters.blur ? `blur(${filters.blur}px)` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function elementStyle(
  element: DesignElement,
  theme: CVTheme,
  zIndex: number,
  styles: DesignStyles = defaultDesignStyles(),
): CSSProperties {
  const fill = element.fill || theme.accent;
  const polygon = isPolygon(element);
  const shadow = element.shadow && element.shadow !== 'none' ? element.shadow : undefined;
  const background =
    element.kind === 'shape' && !polygon
      ? shapePaint(element, fill)
      : element.highlight
        ? paint(element.highlight, element.fill2, element.gradientAngle)
        : undefined;
  const filters = [
    // Polygons are drawn in SVG, so their shadow follows the outline rather than the box.
    polygon && shadow ? DROP_SHADOWS[shadow] : '',
    element.grayscale ? 'grayscale(1)' : '',
    filterCss(element.filters),
  ]
    .filter(Boolean)
    .join(' ');
  const heading = styles.text.heading;
  const sectionVars =
    element.kind === 'section'
      ? {
          '--sec-head-size': `${heading.size}px`,
          '--sec-head-color': heading.color ?? roleColor('heading', theme),
          '--sec-head-weight': heading.bold === false ? 400 : 700,
          '--sec-head-transform': heading.uppercase ? 'uppercase' : 'none',
          '--sec-head-spacing': heading.letterSpacing ? `${heading.letterSpacing}px` : 'normal',
        }
      : {};
  return {
    ...sectionVars,
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
    zIndex,
    color: element.color || theme.text,
    background,
    borderTop:
      element.kind === 'divider'
        ? `${element.strokeWidth || 2}px ${element.strokeStyle || 'solid'} ${fill}`
        : undefined,
    border:
      canHaveBorder(element) && !polygon && element.stroke
        ? `${element.strokeWidth || 1}px ${element.strokeStyle || 'solid'} ${element.stroke}`
        : undefined,
    borderRadius: shapeRadius(element),
    boxShadow: shadow && !polygon ? BOX_SHADOWS[shadow] : undefined,
    fontFamily: element.font ? fontFamily(element.font) : undefined,
    fontSize: `${element.fontSize || 10}px`,
    fontWeight: element.bold ? 700 : 400,
    fontStyle: element.italic ? 'italic' : undefined,
    textDecoration: element.underline ? 'underline' : undefined,
    textTransform: element.uppercase ? 'uppercase' : undefined,
    lineHeight: element.lineHeight,
    letterSpacing: element.letterSpacing ? `${element.letterSpacing}px` : undefined,
    textAlign: element.align,
    padding: element.highlight && element.kind !== 'table' ? '0.25em 0.5em' : undefined,
    filter: filters || undefined,
    opacity: element.opacity ?? 1,
    transform: element.rotate ? `rotate(${element.rotate}deg)` : undefined,
  } as CSSProperties;
}

/** Linear gradient running at a CSS-style angle (0° up, 90° right), for SVG fills. */
function SvgGradient({ id, stops, angle = 90 }: { id: string; stops: string[]; angle?: number }) {
  const radians = ((angle - 90) * Math.PI) / 180;
  const dx = Math.cos(radians) / 2;
  const dy = Math.sin(radians) / 2;
  return (
    <linearGradient id={id} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>
      {stops.map((color, index) => (
        <stop key={index} offset={index / Math.max(1, stops.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  );
}

/** The light and dark overlays of the shading effects, as SVG gradients. */
function ShineGradient({ id, shine }: { id: string; shine: ShapeShine }) {
  if (shine === 'gloss')
    return (
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0.12" />
        <stop offset="0.51" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    );
  if (shine === 'shade')
    return (
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.35" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.38" />
      </linearGradient>
    );
  if (shine === 'edges')
    return (
      <radialGradient id={id} cx="0.5" cy="0.5" r="0.7">
        <stop offset="0.5" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.32" />
      </radialGradient>
    );
  return (
    <radialGradient id={id} cx="0.3" cy="0.25" r="0.6">
      <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
      <stop offset="1" stopColor="#fff" stopOpacity="0" />
    </radialGradient>
  );
}

/** Shapes with corners, and the user's own drawn shapes, with fill, gradient, shading and border. */
function PolygonShape({ element, theme }: { element: DesignElement; theme: CVTheme }) {
  const baseId = useId();
  const gradientId = `${baseId}-fill`;
  const shineId = `${baseId}-shine`;
  const fill = element.fill || theme.accent;
  const filled = fill !== 'transparent';
  const gradient = filled && Boolean(element.fill2);
  const d = pathFor(outlineOf(element));
  const stops = [fill, element.fill3, element.fill2].filter((value): value is string => Boolean(value));
  return (
    <svg className="custom-polygon" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        {gradient &&
          (element.fillType === 'radial' ? (
            <radialGradient id={gradientId} cx="0.5" cy="0.5" r="0.6">
              {stops.map((color, index) => (
                <stop key={index} offset={index / (stops.length - 1)} stopColor={color} />
              ))}
            </radialGradient>
          ) : (
            <SvgGradient id={gradientId} stops={stops} angle={element.gradientAngle ?? 135} />
          ))}
        {filled && element.shine && <ShineGradient id={shineId} shine={element.shine} />}
      </defs>
      <path
        d={d}
        fill={!filled ? 'none' : gradient ? `url(#${CSS.escape(gradientId)})` : fill}
        stroke={element.stroke || 'none'}
        strokeWidth={element.stroke ? element.strokeWidth || 1 : 0}
        strokeDasharray={element.strokeStyle ? SVG_DASHES[element.strokeStyle] : undefined}
        strokeLinejoin="round"
        // Keeps the border width in pixels however the shape is stretched.
        vectorEffect="non-scaling-stroke"
      />
      {filled && element.shine && <path d={d} fill={`url(#${CSS.escape(shineId)})`} stroke="none" />}
    </svg>
  );
}

/** A table that fills its box. With `onCellChange`, each cell can be edited in place. */
export function TableView({
  element,
  theme,
  onCellChange,
}: {
  element: DesignElement;
  theme: CVTheme;
  onCellChange?: (row: number, column: number, value: string) => void;
}) {
  const table = element.table;
  if (!table) return null;
  const style = {
    '--tb-border': table.borderColor || theme.muted,
    '--tb-head-bg': table.headerFill || theme.primary,
    '--tb-head-fg': table.headerColor || '#ffffff',
    '--tb-stripe': table.stripeFill || '#f1f4fa',
  } as CSSProperties;
  return (
    <table
      className={`custom-table borders-${table.borders || 'all'}${table.striped ? ' is-striped' : ''}`}
      style={style}
    >
      <tbody>
        {table.rows.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((cell, columnIndex) => {
              const Cell = table.header && rowIndex === 0 ? 'th' : 'td';
              return (
                <Cell
                  key={columnIndex}
                  contentEditable={Boolean(onCellChange)}
                  suppressContentEditableWarning
                  onPointerDown={onCellChange ? (event) => event.stopPropagation() : undefined}
                  onBlur={
                    onCellChange
                      ? (event) => {
                          const value = event.currentTarget.innerText.replace(/\n$/, '');
                          if (value !== cell) onCellChange(rowIndex, columnIndex, value);
                        }
                      : undefined
                  }
                >
                  {cell}
                </Cell>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** True when a data-bound field has no value yet, so its text is only a screen hint. */
export function fieldIsEmpty(profile: Profile, binding?: string): boolean {
  switch (binding) {
    case 'name':
    case 'headline':
    case 'email':
    case 'phone':
    case 'location':
    case 'linkedin':
    case 'website':
      return !profile.basics[binding].trim();
    case 'contact':
      return ![profile.basics.email, profile.basics.phone, profile.basics.location].some((value) =>
        value.trim(),
      );
    case 'summary':
      return !profile.summary.trim();
    default:
      return false;
  }
}

/** Text shown for a data-bound field such as the name or contact line. */
export function fieldText(profile: Profile, binding?: string): string {
  switch (binding) {
    case 'name':
      return profile.basics.name || 'Your Name';
    case 'headline':
      return profile.basics.headline || 'Professional headline';
    case 'email':
      return profile.basics.email || 'Email address';
    case 'contact':
      return (
        [profile.basics.email, profile.basics.phone, profile.basics.location].filter(Boolean).join(' | ') ||
        'Contact details'
      );
    case 'summary':
      return plainText(profile.summary) || 'Your summary';
    default:
      return binding || '';
  }
}

/** Fields whose text can be edited directly on the canvas, and the profile value they change. */
export const EDITABLE_FIELDS = ['name', 'headline', 'email', 'summary'] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];
export const isEditableField = (binding?: string): binding is EditableField =>
  EDITABLE_FIELDS.includes(binding as EditableField);

function SectionContent({ profile, binding }: { profile: Profile; binding?: string }) {
  if (binding === 'summary')
    return (
      <>
        <strong>Profile</strong>
        {profile.summary ? (
          <p>
            <Rich text={profile.summary} />
          </p>
        ) : (
          <p className="custom-placeholder">Your summary will appear here.</p>
        )}
      </>
    );
  const section = profile.sections.find(
    (item) => item.type === binding || item.title.toLowerCase() === binding?.toLowerCase(),
  );
  return (
    <>
      <strong>{section?.title || binding}</strong>
      {section && section.entries.length ? (
        section.entries.map((entry) => (
          <div className="custom-entry" key={entry.id}>
            <div className="custom-entry-top">
              <b>{entry.title || entry.org}</b>
              <span>{[entry.start, entry.end].filter(Boolean).join(' - ')}</span>
            </div>
            {entry.org && entry.title && <em>{entry.org}</em>}
            {entry.description && (
              <p>
                <Rich text={entry.description} />
              </p>
            )}
            {entry.bullets.filter(Boolean).length > 0 && (
              <ul>
                {entry.bullets.filter(Boolean).map((bullet, index) => (
                  <li key={index}>
                    <Rich text={bullet} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))
      ) : (
        <p className="custom-placeholder">Add entries in Form view.</p>
      )}
    </>
  );
}

function ImageContent({ element, profile }: { element: DesignElement; profile: Profile }) {
  const src = element.imageDataUrl || (element.binding === 'photo' ? profile.basics.photoDataUrl : undefined);
  return src ? (
    <img
      src={src}
      alt={element.binding === 'photo' ? 'Profile' : ''}
      draggable={false}
      style={{ objectFit: element.imageFit || 'cover' }}
    />
  ) : (
    <span className="custom-placeholder">{element.binding === 'photo' ? 'Photo' : 'Image'}</span>
  );
}

// ---- gradient text ----------------------------------------------------------------------------

// Re-measure wrapped text when web fonts (such as the Bangla font) finish loading.
let fontsVersion = 0;
function subscribeToFonts(onChange: () => void) {
  if (typeof document === 'undefined' || !document.fonts) return () => {};
  const handle = () => {
    fontsVersion += 1;
    onChange();
  };
  document.fonts.addEventListener('loadingdone', handle);
  return () => document.fonts.removeEventListener('loadingdone', handle);
}
const useFontsVersion = () =>
  useSyncExternalStore(
    subscribeToFonts,
    () => fontsVersion,
    () => 0,
  );

let measureContext: CanvasRenderingContext2D | null = null;

/** Splits text into lines no wider than maxWidth, measured with the given CSS font. */
export function wrapText(text: string, font: string, maxWidth: number, letterSpacing = 0): string[] {
  measureContext ??= document.createElement('canvas').getContext('2d');
  const context = measureContext;
  if (!context || maxWidth <= 0) return text.split('\n');
  context.font = font;
  const width = (value: string) =>
    context.measureText(value).width + letterSpacing * Array.from(value).length;
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (width(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      // A single word wider than the box is broken between characters.
      line = '';
      for (const char of Array.from(word)) {
        if (line && width(line + char) > maxWidth) {
          lines.push(line);
          line = char;
        } else line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Text, drawn with a two-colour gradient when the element has a second text colour.
 * Gradient text is SVG because CSS background-clip text leaves hairline box edges in Chrome's
 * PDFs. SVG text stays selectable; it is wrapped here by measuring words with the same font.
 */
function TextContent({
  element,
  theme,
  pageWidth,
  children,
}: {
  element: DesignElement;
  theme: CVTheme;
  pageWidth: number;
  children: string;
}) {
  const gradientId = useId();
  const fontsReady = useFontsVersion();
  const fontSize = element.fontSize || 10;
  const text = element.uppercase ? children.toUpperCase() : children;
  const padding = element.highlight ? fontSize : 2;
  const font = `${element.italic ? 'italic ' : ''}${element.bold ? 700 : 400} ${fontSize}px ${fontFamily(element.font ?? theme.font)}`;
  const boxWidth = (element.w / 100) * pageWidth - padding;
  const lines = useMemo(
    () => (element.color2 ? wrapText(text, font, boxWidth, element.letterSpacing || 0) : []),
    // fontsReady re-runs the measurement after web fonts load.
    [element.color2, text, font, boxWidth, element.letterSpacing, fontsReady],
  );
  if (!element.color2) return <>{children}</>;
  const lineHeight = element.lineHeight || 1.35;
  const anchor = element.align === 'center' ? 'middle' : element.align === 'right' ? 'end' : 'start';
  const x = anchor === 'middle' ? '50%' : anchor === 'end' ? '100%' : '0';
  return (
    <svg
      className="custom-gradient-text"
      width="100%"
      height={`${lines.length * lineHeight}em`}
      overflow="visible"
    >
      <defs>
        <linearGradient id={gradientId}>
          <stop offset="0" stopColor={element.color || 'currentColor'} />
          <stop offset="1" stopColor={element.color2} />
        </linearGradient>
      </defs>
      <text fill={`url(#${CSS.escape(gradientId)})`} textAnchor={anchor}>
        {lines.map((line, index) => (
          <tspan key={index} x={x} dy={index === 0 ? '1em' : `${lineHeight}em`}>
            {line}
          </tspan>
        ))}
      </text>
    </svg>
  );
}

export function ElementContent({
  element,
  profile,
  theme,
  pageWidth = 794,
}: {
  element: DesignElement;
  profile: Profile;
  theme: CVTheme;
  /** Page width in CSS pixels (A4 794, Letter 816), used to wrap gradient text. */
  pageWidth?: number;
}) {
  switch (element.kind) {
    case 'table':
      return <TableView element={element} theme={theme} />;
    case 'shape':
      return isPolygon(element) ? <PolygonShape element={element} theme={theme} /> : null;
    case 'text':
      return (
        <TextContent element={element} theme={theme} pageWidth={pageWidth}>
          {element.text || ''}
        </TextContent>
      );
    case 'field':
      return element.binding === 'photo' ? (
        <ImageContent element={element} profile={profile} />
      ) : (
        // An empty field shows a hint on screen that is never printed.
        <span
          className={fieldIsEmpty(profile, element.binding) ? 'cv-placeholder' : undefined}
          style={{ display: 'contents' }}
        >
          <TextContent element={element} theme={theme} pageWidth={pageWidth}>
            {fieldText(profile, element.binding)}
          </TextContent>
        </span>
      );
    case 'section':
      return <SectionContent profile={profile} binding={element.binding} />;
    case 'image':
      return <ImageContent element={element} profile={profile} />;
    case 'icon':
      return <>{element.text || '✦'}</>;
    case 'skill': {
      const skills = profile.sections.find((section) => section.type === 'skills')?.entries.slice(0, 8) || [];
      return (
        <div className="custom-skill-chips">
          {skills.length ? (
            skills.map((entry) => <span key={entry.id}>{entry.title || entry.org}</span>)
          ) : (
            <span className="custom-placeholder">Skills</span>
          )}
        </div>
      );
    }
    case 'qr': {
      const value = element.text || profile.basics.website || profile.basics.linkedin || profile.basics.email;
      // Never encode a made-up address: a QR code that opens someone else's site looks like a mistake.
      return value ? (
        <QrCodeBlock value={value} />
      ) : (
        <span className="custom-placeholder">QR code: add a website, LinkedIn or email</span>
      );
    }
    default:
      return null;
  }
}
