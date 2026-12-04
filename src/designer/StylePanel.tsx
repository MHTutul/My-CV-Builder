import { ShapeGlyph } from './ShapeGlyph';
import type { ReactNode } from 'react';
import { SECTION_DEFS } from '../data';
import type { CVTheme, DesignElement, DesignTable, ImageFilters, ShapeKind } from '../types';
import { TEXT_ROLES, hasOwnStyle, roleColor } from '../designStyles';
import { canHaveBorder, isTextLike, paint } from './ElementView';
import { tidy } from './geometry';
import { TableGridEditor } from '../components/TableGridEditor';

type Patch = Partial<DesignElement>;

/** Mixes a #rrggbb colour with white; amount 0 keeps the colour, 1 gives white. */
export function tint(hex: string, amount: number): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const value = parseInt(match[1], 16);
  const channel = (shift: number) => {
    const c = (value >> shift) & 255;
    return Math.round(c + (255 - c) * amount)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/** A value an <input type="color"> accepts. */
const colorValue = (value: string | undefined, fallback: string) =>
  value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

type Preset = {
  name: string;
  patch: Patch;
  preview: { background: string; color?: string; border?: string };
};

const CLEAR_TEXT: Patch = {
  fontSize: undefined,
  color: undefined,
  color2: undefined,
  bold: undefined,
  italic: undefined,
  underline: undefined,
  uppercase: undefined,
  letterSpacing: undefined,
  lineHeight: undefined,
  font: undefined,
  highlight: undefined,
};

/** Ready-made two-colour gradients for shapes. */
const GRADIENTS: [string, string, string, number][] = [
  ['Forest', '#134e4a', '#22c55e', 135],
  ['Royal', '#1e1b4b', '#7c3aed', 135],
  ['Peach', '#fb923c', '#fde68a', 120],
  ['Berry', '#9d174d', '#f472b6', 135],
  ['Steel', '#1f2937', '#94a3b8', 160],
  ['Mint', '#99f6e4', '#e0f2fe', 120],
  ['Gold', '#92400e', '#fbbf24', 135],
  ['Night', '#020617', '#1e3a8a', 180],
];

/** One-click looks for photos, then fine sliders. Values are CSS filter amounts. */
const PICTURE_LOOKS: [string, ImageFilters | undefined][] = [
  ['Natural', undefined],
  ['Bright', { brightness: 1.12, contrast: 1.05 }],
  ['Vivid', { contrast: 1.15, saturate: 1.35 }],
  ['Warm', { sepia: 0.22, saturate: 1.15, hue: -6 }],
  ['Cool', { hue: 12, saturate: 0.9, brightness: 1.03 }],
  ['Soft', { contrast: 0.9, brightness: 1.08, saturate: 0.85 }],
  ['Dramatic', { contrast: 1.35, brightness: 0.95, saturate: 1.1 }],
  ['Faded', { contrast: 0.85, saturate: 0.7, brightness: 1.1 }],
  ['Sepia', { sepia: 0.75 }],
];

function PictureGrading({
  filters,
  onChange,
}: {
  filters?: ImageFilters;
  onChange: (filters: ImageFilters | undefined) => void;
}) {
  const current = filters ?? {};
  const slider = (
    key: keyof ImageFilters,
    label: string,
    min: number,
    max: number,
    step: number,
    base: number,
    unit = '',
  ) => {
    const value = current[key] ?? base;
    return (
      <label className="dz-field dz-slider" key={key}>
        <span>
          {label} <b>{unit === '%' ? `${Math.round(value * 100)}%` : `${value}${unit}`}</b>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            const next = { ...current, [key]: Number(event.target.value) };
            if (next[key] === base) delete next[key];
            onChange(Object.keys(next).length ? next : undefined);
          }}
        />
      </label>
    );
  };
  return (
    <div className="dz-grading">
      <span className="dz-grading-title">Colour grading</span>
      <div className="dz-grading-looks">
        {PICTURE_LOOKS.map(([name, look]) => (
          <button
            key={name}
            type="button"
            className={`chip-button ${JSON.stringify(look ?? {}) === JSON.stringify(current) ? 'selected' : ''}`}
            onClick={() => onChange(look && { ...look })}
          >
            {name}
          </button>
        ))}
      </div>
      {slider('brightness', 'Brightness', 0.5, 1.5, 0.01, 1, '%')}
      {slider('contrast', 'Contrast', 0.5, 1.5, 0.01, 1, '%')}
      {slider('saturate', 'Saturation', 0, 2, 0.01, 1, '%')}
      {slider('sepia', 'Warmth', 0, 1, 0.01, 0, '%')}
      {slider('hue', 'Colour shift', -90, 90, 1, 0, '°')}
      {slider('blur', 'Blur', 0, 6, 0.5, 0, 'px')}
    </div>
  );
}

export { PICTURE_LOOKS };

function presetsFor(element: DesignElement, own: DesignElement, theme: CVTheme, pageRatio: number): Preset[] {
  // Percent height that makes a box square for its current width.
  const squareHeight = tidy(element.w * pageRatio);
  const { primary, accent, muted } = theme;
  const clearFill: Patch = {
    fill2: undefined,
    gradientAngle: undefined,
    stroke: undefined,
    strokeStyle: undefined,
  };
  if (element.kind === 'shape')
    return [
      {
        name: 'Solid',
        patch: { ...clearFill, fill: accent, shadow: undefined },
        preview: { background: accent },
      },
      {
        name: 'Soft',
        patch: { ...clearFill, fill: tint(accent, 0.82), shadow: undefined },
        preview: { background: tint(accent, 0.82) },
      },
      {
        name: 'Outline',
        patch: { ...clearFill, fill: 'transparent', stroke: accent, strokeWidth: 2, shadow: undefined },
        preview: { background: '#fff', border: `2px solid ${accent}` },
      },
      {
        name: 'Dashed',
        patch: { ...clearFill, fill: 'transparent', stroke: accent, strokeWidth: 2, strokeStyle: 'dashed' },
        preview: { background: '#fff', border: `2px dashed ${accent}` },
      },
      {
        name: 'Gradient',
        patch: { ...clearFill, fill: primary, fill2: accent, gradientAngle: 135 },
        preview: { background: paint(primary, accent) },
      },
      {
        name: 'Sunset',
        patch: { ...clearFill, fill: '#f97316', fill2: '#db2777', gradientAngle: 135 },
        preview: { background: paint('#f97316', '#db2777') },
      },
      {
        name: 'Ocean',
        patch: { ...clearFill, fill: '#0ea5e9', fill2: '#6366f1', gradientAngle: 135 },
        preview: { background: paint('#0ea5e9', '#6366f1') },
      },
      ...GRADIENTS.map(([name, from, to, angle]) => ({
        name,
        patch: { ...clearFill, fill: from, fill2: to, gradientAngle: angle },
        preview: { background: paint(from, to, angle) },
      })),
      {
        name: 'Card',
        patch: {
          ...clearFill,
          fill: '#ffffff',
          stroke: '#e5e7eb',
          strokeWidth: 1,
          shadow: 'soft',
          radius: 10,
        },
        preview: { background: '#fff', border: '1px solid #e5e7eb' },
      },
    ];
  if (element.kind === 'image')
    return [
      {
        name: 'Plain',
        patch: {
          shape: 'rect',
          stroke: undefined,
          shadow: undefined,
          grayscale: undefined,
          filters: undefined,
        },
        preview: { background: muted },
      },
      { name: 'Rounded', patch: { shape: 'rounded' }, preview: { background: muted } },
      { name: 'Circle', patch: { shape: 'circle', h: squareHeight }, preview: { background: muted } },
      {
        name: 'Framed',
        patch: { stroke: primary, strokeWidth: 3, strokeStyle: 'solid' },
        preview: { background: muted, border: `3px solid ${primary}` },
      },
      { name: 'Shadow', patch: { shadow: 'strong', shape: 'rounded' }, preview: { background: muted } },
      { name: 'Black & white', patch: { grayscale: true }, preview: { background: '#9ca3af' } },
    ];
  if (element.kind === 'table') {
    const table = (patch: Partial<DesignTable>): Patch => ({ table: { ...own.table!, ...patch } });
    return [
      {
        name: 'Classic',
        patch: table({
          header: true,
          striped: false,
          borders: 'all',
          headerFill: primary,
          headerColor: '#ffffff',
        }),
        preview: { background: primary, color: '#fff' },
      },
      {
        name: 'Striped',
        patch: table({
          header: true,
          striped: true,
          borders: 'rows',
          headerFill: accent,
          headerColor: '#ffffff',
        }),
        preview: { background: accent, color: '#fff' },
      },
      {
        name: 'Minimal',
        patch: table({
          header: true,
          striped: false,
          borders: 'rows',
          headerFill: '#ffffff',
          headerColor: primary,
        }),
        preview: { background: '#fff', color: primary, border: `1px solid ${tint(muted, 0.5)}` },
      },
      {
        name: 'Soft',
        patch: table({
          header: true,
          striped: true,
          borders: 'none',
          headerFill: tint(accent, 0.75),
          headerColor: primary,
          stripeFill: tint(accent, 0.92),
        }),
        preview: { background: tint(accent, 0.75), color: primary },
      },
      {
        name: 'Grid',
        patch: table({ header: false, striped: false, borders: 'all' }),
        preview: { background: '#fff', border: `1px solid ${muted}` },
      },
    ];
  }
  if (isTextLike(element))
    return [
      // Picking a text style makes the item follow it, dropping the item's own text settings.
      ...TEXT_ROLES.map(({ role, label }) => ({
        name: label,
        patch: { role, ...CLEAR_TEXT },
        preview: { background: '#fff', color: roleColor(role, theme) },
      })),
      {
        name: 'Label',
        patch: { fontSize: 10, bold: true, color: '#ffffff', highlight: accent, align: 'center', radius: 12 },
        preview: { background: accent, color: '#fff' },
      },
      {
        name: 'Gradient text',
        patch: { bold: true, color: primary, color2: accent, highlight: undefined },
        preview: { background: '#fff', color: accent },
      },
      {
        name: 'Quote',
        patch: { italic: true, fontSize: 12, highlight: '#f3f4f6', color: theme.text, stroke: undefined },
        preview: { background: '#f3f4f6', color: theme.text },
      },
    ];
  return [];
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="dz-group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function ColorField({
  label,
  value,
  fallback,
  onChange,
  onClear,
}: {
  label: string;
  value?: string;
  fallback: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}) {
  return (
    <label className="dz-color-row">
      <span>{label}</span>
      <input
        type="color"
        value={colorValue(value, fallback)}
        onChange={(event) => onChange(event.target.value)}
      />
      {onClear && value && (
        <button type="button" className="dz-link" onClick={onClear}>
          Remove
        </button>
      )}
    </label>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="dz-field">
      <span>
        {label}: {value}
        {suffix}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="dz-segmented" role="group" aria-label={label}>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          className={value === option ? 'is-current' : ''}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Every ready-made shape a shape item can be switched to. */
const SHAPE_CHOICES: ShapeKind[] = [
  'rect',
  'rounded',
  'circle',
  'pill',
  'triangle',
  'diamond',
  'hexagon',
  'pentagon',
  'octagon',
  'star',
  'arrow',
  'chevron',
  'parallelogram',
  'trapezoid',
  'ribbon',
];

export function ElementProperties({
  element,
  own,
  theme,
  pageRatio,
  onChange,
  onUploadImage,
  onReset,
  onUseForWholeCv,
  onEditPoints,
}: {
  /** The item as drawn: its own settings filled in from the CV style. Controls show these. */
  element: DesignElement;
  /** The item's own settings; changes are stored here so everything else keeps following the CV style. */
  own: DesignElement;
  theme: CVTheme;
  /** Page width divided by height, used to keep circles round. */
  pageRatio: number;
  onChange: (patch: Patch) => void;
  onUploadImage: () => void;
  onReset: () => void;
  onUseForWholeCv: () => void;
  /** Starts moving, adding and curving the corners of a shape on the page. */
  onEditPoints?: () => void;
}) {
  const names: Record<DesignElement['kind'], string> = {
    text: 'Text',
    field: 'CV field',
    section: 'CV section',
    shape: 'Shape',
    divider: 'Line',
    image: element.binding === 'photo' ? 'Photo' : 'Picture',
    icon: 'Icon',
    skill: 'Skill chips',
    qr: 'QR code',
    table: 'Table',
  };
  const textLike = isTextLike(element);
  const presets = presetsFor(element, own, theme, pageRatio);
  const customised = hasOwnStyle(own);
  // Table edits start from the table's own settings so unset ones keep following the CV style.
  const ownTable = own.table ?? element.table;
  const hasBorder = Boolean(element.stroke);
  const gradient = Boolean(element.fill2);
  const fillBase = element.fill && element.fill !== 'transparent' ? element.fill : theme.accent;
  const table = element.table;

  return (
    <div className="dz-panel">
      <div className="dz-panel-heading">
        <h2>{names[element.kind]}</h2>
        <p>
          {element.kind === 'table'
            ? 'Double-click the table on the page to type in its cells.'
            : textLike
              ? 'Double-click it on the page to edit the words.'
              : 'Drag the handles to resize.'}
        </p>
      </div>

      <div className={`dz-follow${customised ? ' is-custom' : ''}`}>
        <span>{customised ? 'Customised: different from the CV style' : 'Follows the CV style'}</span>
        <div>
          {customised && (
            <button type="button" className="dz-link" onClick={onReset}>
              Reset to CV style
            </button>
          )}
          {customised && (
            <button
              type="button"
              className="dz-link"
              onClick={onUseForWholeCv}
              title="Make this look the CV style, so every item that follows the style changes too"
            >
              Use this look for the whole CV
            </button>
          )}
        </div>
      </div>

      {presets.length > 0 && (
        <Group title="Designs">
          <div className="dz-presets">
            {presets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                className="dz-preset"
                onClick={() => onChange(preset.patch)}
                title={`Apply the ${preset.name} design`}
              >
                <span
                  className={`dz-preset-swatch kind-${element.kind}`}
                  style={{
                    background: preset.preview.background,
                    color: preset.preview.color,
                    border: preset.preview.border,
                  }}
                >
                  {textLike ? 'Aa' : ''}
                </span>
                <span>{preset.name}</span>
              </button>
            ))}
          </div>
        </Group>
      )}

      {element.kind === 'table' && table && (
        <Group title="Table">
          <TableGridEditor
            table={table}
            onChange={(next) => onChange({ table: { ...ownTable!, rows: next.rows } })}
          />
          <label className="dz-check">
            <input
              type="checkbox"
              checked={table.header}
              onChange={(event) => onChange({ table: { ...ownTable!, header: event.target.checked } })}
            />
            First row is a header
          </label>
          <label className="dz-check">
            <input
              type="checkbox"
              checked={table.striped}
              onChange={(event) => onChange({ table: { ...ownTable!, striped: event.target.checked } })}
            />
            Striped rows
          </label>
          <div className="dz-field">
            <span>Lines</span>
            <Segmented
              label="Table lines"
              value={table.borders ?? 'all'}
              options={
                [
                  ['all', 'All'],
                  ['rows', 'Rows'],
                  ['outer', 'Outside'],
                  ['none', 'None'],
                ] as ['all' | 'rows' | 'outer' | 'none', string][]
              }
              onChange={(borders) => onChange({ table: { ...ownTable!, borders } })}
            />
          </div>
          {table.borders !== 'none' && (
            <ColorField
              label="Line colour"
              value={table.borderColor}
              fallback={colorValue(theme.muted, '#68738a')}
              onChange={(borderColor) => onChange({ table: { ...ownTable!, borderColor } })}
            />
          )}
          {table.header && (
            <>
              <ColorField
                label="Header fill"
                value={table.headerFill}
                fallback={colorValue(theme.primary, '#283c70')}
                onChange={(headerFill) => onChange({ table: { ...ownTable!, headerFill } })}
              />
              <ColorField
                label="Header text"
                value={table.headerColor}
                fallback="#ffffff"
                onChange={(headerColor) => onChange({ table: { ...ownTable!, headerColor } })}
              />
            </>
          )}
          {table.striped && (
            <ColorField
              label="Stripe colour"
              value={table.stripeFill}
              fallback="#f1f4fa"
              onChange={(stripeFill) => onChange({ table: { ...ownTable!, stripeFill } })}
            />
          )}
        </Group>
      )}

      {element.kind === 'image' && (
        <Group title="Picture">
          {element.binding !== 'photo' && (
            <button
              type="button"
              className="button button-small button-light button-block"
              onClick={onUploadImage}
            >
              {element.imageDataUrl ? 'Replace picture' : 'Choose picture'}
            </button>
          )}
          <div className="dz-field">
            <span>Frame shape</span>
            <Segmented
              label="Frame shape"
              value={
                (['rect', 'rounded', 'circle'].includes(element.shape || 'rect')
                  ? element.shape || 'rect'
                  : 'rect') as ShapeKind
              }
              options={[
                ['rect', 'Square'],
                ['rounded', 'Rounded'],
                ['circle', 'Circle'],
              ]}
              onChange={(shape) =>
                onChange(shape === 'circle' ? { shape, h: tidy(element.w * pageRatio) } : { shape })
              }
            />
          </div>
          <div className="dz-field">
            <span>Picture size in frame</span>
            <Segmented
              label="Picture fit"
              value={element.imageFit || 'cover'}
              options={[
                ['cover', 'Fill frame'],
                ['contain', 'Show whole picture'],
              ]}
              onChange={(imageFit) => onChange({ imageFit })}
            />
          </div>
          <label className="dz-check">
            <input
              type="checkbox"
              checked={Boolean(element.grayscale)}
              onChange={(event) => onChange({ grayscale: event.target.checked })}
            />
            Black and white
          </label>
          <PictureGrading filters={element.filters} onChange={(filters) => onChange({ filters })} />
        </Group>
      )}

      {(element.kind === 'icon' || element.kind === 'qr') && (
        <Group title={element.kind === 'qr' ? 'QR code' : 'Icon'}>
          <label className="dz-field">
            <span>{element.kind === 'qr' ? 'Link or text for the QR code' : 'Symbol or emoji'}</span>
            <input
              className="text-input"
              value={element.text || ''}
              onChange={(event) => onChange({ text: event.target.value })}
            />
          </label>
        </Group>
      )}

      {(element.kind === 'field' || element.kind === 'section') && (
        <Group title="Shows">
          <label className="dz-field">
            <span>{element.kind === 'field' ? 'CV detail' : 'CV section'}</span>
            <select
              value={element.binding || (element.kind === 'field' ? 'name' : 'experience')}
              onChange={(event) => onChange({ binding: event.target.value })}
            >
              {element.kind === 'field' ? (
                <>
                  <option value="name">Full name</option>
                  <option value="headline">Headline</option>
                  <option value="email">Email</option>
                  <option value="contact">Contact line</option>
                  <option value="summary">Summary</option>
                </>
              ) : (
                <>
                  <option value="summary">Profile summary</option>
                  {SECTION_DEFS.map((section) => (
                    <option key={section.type} value={section.type}>
                      {section.title}
                    </option>
                  ))}
                </>
              )}
            </select>
          </label>
        </Group>
      )}

      {textLike && (
        <Group title="Text">
          <label className="dz-field">
            <span>Font</span>
            <select
              value={element.font || ''}
              onChange={(event) => onChange({ font: (event.target.value || undefined) as CVTheme['font'] })}
            >
              <option value="">Same as CV ({theme.font})</option>
              {(['Inter', 'Arial', 'Georgia', 'Trebuchet MS'] as const).map((font) => (
                <option key={font} value={font} style={{ fontFamily: font }}>
                  {font}
                </option>
              ))}
            </select>
          </label>
          <Slider
            label="Size"
            value={element.fontSize || 10}
            min={6}
            max={72}
            step={0.5}
            suffix="px"
            onChange={(fontSize) => onChange({ fontSize })}
          />
          <div className="dz-style-buttons" role="group" aria-label="Text style">
            {(
              [
                ['bold', <b key="b">B</b>, 'Bold'],
                ['italic', <i key="i">I</i>, 'Italic'],
                ['underline', <u key="u">U</u>, 'Underline'],
                ['uppercase', 'AA', 'Capital letters'],
              ] as const
            ).map(([key, symbol, label]) => (
              <button
                key={key}
                type="button"
                className={element[key] ? 'is-current' : ''}
                aria-pressed={Boolean(element[key])}
                aria-label={label}
                title={label}
                onClick={() => onChange({ [key]: !element[key] })}
              >
                {symbol}
              </button>
            ))}
            {(['left', 'center', 'right'] as const).map((align) => (
              <button
                key={align}
                type="button"
                className={(element.align || 'left') === align ? 'is-current' : ''}
                aria-label={`Align ${align}`}
                title={`Align ${align}`}
                onClick={() => onChange({ align })}
              >
                {align === 'left' ? '⇤' : align === 'center' ? '↔' : '⇥'}
              </button>
            ))}
          </div>
          <ColorField
            label="Colour"
            value={element.color}
            fallback={colorValue(theme.text, '#20283b')}
            onChange={(color) => onChange({ color })}
          />
          <ColorField
            label="Second colour (gradient)"
            value={element.color2}
            fallback={colorValue(theme.accent, '#4f78e8')}
            onChange={(color2) => onChange({ color2 })}
            onClear={() => onChange({ color2: undefined })}
          />
          <ColorField
            label="Background"
            value={element.highlight}
            fallback="#fff3bf"
            onChange={(highlight) => onChange({ highlight })}
            onClear={() => onChange({ highlight: undefined })}
          />
          <Slider
            label="Line spacing"
            value={element.lineHeight || 1.35}
            min={0.9}
            max={2.4}
            step={0.05}
            onChange={(lineHeight) => onChange({ lineHeight })}
          />
          <Slider
            label="Letter spacing"
            value={element.letterSpacing || 0}
            min={-1}
            max={6}
            step={0.25}
            suffix="px"
            onChange={(letterSpacing) => onChange({ letterSpacing: letterSpacing || undefined })}
          />
        </Group>
      )}

      {(element.kind === 'shape' || element.kind === 'divider') && (
        <Group title={element.kind === 'divider' ? 'Line' : 'Fill'}>
          {element.kind === 'shape' && (
            <div className="dz-field">
              <span>Shape</span>
              <div className="dz-shape-picker">
                {SHAPE_CHOICES.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    className={`dz-shape-option${(element.shape || 'rect') === shape ? ' is-current' : ''}`}
                    onClick={() => onChange({ shape, points: undefined })}
                    aria-label={shape}
                    title={shape}
                  >
                    <ShapeGlyph shape={shape} />
                  </button>
                ))}
                {element.shape === 'custom' && (
                  <button
                    type="button"
                    className="dz-shape-option is-current"
                    aria-label="Your own shape"
                    title="Your own shape"
                  >
                    <ShapeGlyph shape="custom" points={element.points} />
                  </button>
                )}
              </div>
              {onEditPoints && (
                <button
                  type="button"
                  className="button button-small button-light dz-edit-points"
                  onClick={onEditPoints}
                >
                  Edit points: move corners, bend sides
                </button>
              )}
            </div>
          )}
          {element.kind === 'shape' && (
            <Segmented
              label="Fill type"
              value={element.fill === 'transparent' ? 'none' : gradient ? 'gradient' : 'solid'}
              options={[
                ['solid', 'One colour'],
                ['gradient', 'Gradient'],
                ['none', 'No fill'],
              ]}
              onChange={(type) =>
                onChange(
                  type === 'none'
                    ? { fill: 'transparent', fill2: undefined, fill3: undefined, shine: undefined }
                    : type === 'gradient'
                      ? {
                          fill: fillBase,
                          fill2: element.fill2 || tint(fillBase, 0.55),
                          gradientAngle: element.gradientAngle ?? 135,
                        }
                      : { fill: fillBase, fill2: undefined, fill3: undefined },
                )
              }
            />
          )}
          {gradient && element.kind === 'shape' && (
            <Segmented
              label="Gradient"
              value={element.fillType === 'radial' ? 'radial' : 'linear'}
              options={[
                ['linear', 'Across'],
                ['radial', 'From the centre'],
              ]}
              onChange={(fillType) => onChange({ fillType: fillType === 'radial' ? 'radial' : undefined })}
            />
          )}
          {element.fill !== 'transparent' && (
            <ColorField
              label={gradient ? (element.fillType === 'radial' ? 'Centre colour' : 'First colour') : 'Colour'}
              value={element.fill}
              fallback={colorValue(theme.accent, '#4f78e8')}
              onChange={(fill) => onChange({ fill })}
            />
          )}
          {gradient && element.kind === 'shape' && (
            <>
              {element.fill3 ? (
                <div className="dz-color-with-action">
                  <ColorField
                    label="Middle colour"
                    value={element.fill3}
                    fallback={tint(fillBase, 0.3)}
                    onChange={(fill3) => onChange({ fill3 })}
                  />
                  <button type="button" className="dz-link" onClick={() => onChange({ fill3: undefined })}>
                    Remove middle colour
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="dz-link"
                  onClick={() => onChange({ fill3: tint(fillBase, 0.3) })}
                >
                  + Add a middle colour
                </button>
              )}
              <ColorField
                label={element.fillType === 'radial' ? 'Edge colour' : 'Last colour'}
                value={element.fill2}
                fallback={colorValue(theme.primary, '#283c70')}
                onChange={(fill2) => onChange({ fill2 })}
              />
              {element.fillType !== 'radial' && (
                <Slider
                  label="Direction"
                  value={element.gradientAngle ?? 135}
                  min={0}
                  max={360}
                  step={15}
                  suffix="°"
                  onChange={(gradientAngle) => onChange({ gradientAngle })}
                />
              )}
            </>
          )}
          {element.kind === 'shape' && element.fill !== 'transparent' && (
            <label className="dz-field">
              <span>Shading</span>
              <select
                className="dz-select"
                value={element.shine || ''}
                onChange={(event) =>
                  onChange({ shine: (event.target.value || undefined) as DesignElement['shine'] })
                }
              >
                <option value="">None (flat colour)</option>
                <option value="soft">Soft light (rounded, 3D look)</option>
                <option value="gloss">Gloss (shiny top)</option>
                <option value="shade">Darker at the bottom</option>
                <option value="edges">Darker edges</option>
              </select>
            </label>
          )}
          {element.kind === 'divider' && (
            <>
              <Slider
                label="Thickness"
                value={element.strokeWidth || 2}
                min={1}
                max={16}
                suffix="px"
                onChange={(strokeWidth) => onChange({ strokeWidth })}
              />
              <Segmented
                label="Line style"
                value={element.strokeStyle || 'solid'}
                options={[
                  ['solid', 'Solid'],
                  ['dashed', 'Dashed'],
                  ['dotted', 'Dotted'],
                  ['double', 'Double'],
                ]}
                onChange={(strokeStyle) => onChange({ strokeStyle })}
              />
            </>
          )}
        </Group>
      )}

      {canHaveBorder(element) && element.kind !== 'table' && (
        <Group title="Border">
          <label className="dz-check">
            <input
              type="checkbox"
              checked={hasBorder}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? { stroke: colorValue(theme.primary, '#283c70'), strokeWidth: element.strokeWidth || 2 }
                    : { stroke: 'none' },
                )
              }
            />
            Show a border
          </label>
          {hasBorder && (
            <>
              <ColorField
                label="Border colour"
                value={element.stroke}
                fallback={colorValue(theme.primary, '#283c70')}
                onChange={(stroke) => onChange({ stroke })}
              />
              <Slider
                label="Border width"
                value={element.strokeWidth || 1}
                min={1}
                max={12}
                suffix="px"
                onChange={(strokeWidth) => onChange({ strokeWidth })}
              />
              <Segmented
                label="Border style"
                value={element.strokeStyle || 'solid'}
                options={[
                  ['solid', 'Solid'],
                  ['dashed', 'Dashed'],
                  ['dotted', 'Dotted'],
                  ['double', 'Double'],
                ]}
                onChange={(strokeStyle) => onChange({ strokeStyle })}
              />
            </>
          )}
        </Group>
      )}

      <Group title="Look">
        {element.kind !== 'divider' &&
          !['circle', 'pill', 'rounded', 'triangle', 'diamond', 'hexagon'].includes(element.shape || '') && (
            <Slider
              label="Rounded corners"
              value={element.radius || 0}
              min={0}
              max={40}
              suffix="px"
              onChange={(radius) => onChange({ radius: radius || undefined })}
            />
          )}
        {element.kind !== 'divider' && (
          <div className="dz-field">
            <span>Shadow</span>
            <Segmented
              label="Shadow"
              value={element.shadow || 'none'}
              options={[
                ['none', 'None'],
                ['soft', 'Soft'],
                ['strong', 'Strong'],
              ]}
              onChange={(shadow) => onChange({ shadow })}
            />
          </div>
        )}
        <Slider
          label="See-through"
          value={Math.round((1 - (element.opacity ?? 1)) * 100)}
          min={0}
          max={90}
          suffix="%"
          onChange={(value) => onChange({ opacity: 1 - value / 100 })}
        />
        <Slider
          label="Rotation"
          value={Math.round(element.rotate || 0)}
          min={0}
          max={359}
          suffix="°"
          onChange={(rotate) => onChange({ rotate })}
        />
      </Group>

      <details className="dz-exact">
        <summary>Exact position and size</summary>
        <div className="dz-exact-grid">
          {(
            [
              ['x', 'Left'],
              ['y', 'Top'],
              ['w', 'Width'],
              ['h', 'Height'],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              <span>{label} %</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={100}
                value={element[key]}
                onChange={(event) => onChange({ [key]: tidy(Number(event.target.value)) })}
              />
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}
