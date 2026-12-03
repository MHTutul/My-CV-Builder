import { useState } from 'react';
import { paletteFrom, type Harmony } from '../designs/spec';
import type { ReactNode } from 'react';
import { TEXT_ROLES, roleColor } from '../designStyles';
import type { CVTheme, DesignStyles, LineStyle, ShadowStyle } from '../types';

// Shown when nothing is selected: the look every item follows unless it has been customised.

const colorValue = (value: string | undefined, fallback: string) =>
  value && /^#[0-9a-f]{6}$/i.test(value) ? value : /^#[0-9a-f]{6}$/i.test(fallback) ? fallback : '#000000';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="dz-style-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function Choice<T extends string>({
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
    <select
      className="dz-mini-select"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
    >
      {options.map(([option, text]) => (
        <option key={option} value={option}>
          {text}
        </option>
      ))}
    </select>
  );
}

function Color({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value?: string;
  fallback: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="color"
      className="dz-mini-color"
      aria-label={label}
      title={label}
      value={colorValue(value, fallback)}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

const LINE_OPTIONS: [LineStyle, string][] = [
  ['solid', 'Solid'],
  ['dashed', 'Dashed'],
  ['dotted', 'Dotted'],
  ['double', 'Double'],
];
const SHADOW_OPTIONS: [ShadowStyle, string][] = [
  ['none', 'No shadow'],
  ['soft', 'Soft shadow'],
  ['strong', 'Strong shadow'],
];

export function CvStylePanel({
  theme,
  styles,
  customisedCount,
  onTheme,
  onStyles,
  onResetAll,
}: {
  theme: CVTheme;
  styles: DesignStyles;
  /** Number of items on the page with their own settings. */
  customisedCount: number;
  onTheme: (theme: CVTheme) => void;
  onStyles: (styles: DesignStyles) => void;
  onResetAll: () => void;
}) {
  const set = <K extends keyof DesignStyles>(key: K, patch: Partial<DesignStyles[K]>) =>
    onStyles({ ...styles, [key]: { ...styles[key], ...patch } });

  return (
    <div className="dz-panel">
      <div className="dz-panel-heading">
        <h2>CV style</h2>
        <p>
          Every item uses these sizes, colours and shapes. Select an item to give it its own look; the rest of
          the CV stays the same.
        </p>
      </div>

      <section className="dz-group">
        <h3>Colours and font</h3>
        <HarmonyRow
          onApply={(colors) => onTheme({ ...theme, primary: colors.primary, accent: colors.accent })}
        />
        {(
          [
            ['primary', 'Main colour'],
            ['accent', 'Accent'],
            ['text', 'Text'],
            ['muted', 'Soft text'],
            ['background', 'Page'],
          ] as const
        ).map(([key, label]) => (
          <Row key={key} label={label}>
            <Color
              label={label}
              value={theme[key]}
              fallback="#000000"
              onChange={(value) => onTheme({ ...theme, [key]: value })}
            />
          </Row>
        ))}
        <Row label="Font">
          <Choice
            label="CV font"
            value={theme.font}
            options={[
              ['Inter', 'Inter'],
              ['Arial', 'Arial'],
              ['Georgia', 'Georgia'],
              ['Trebuchet MS', 'Trebuchet MS'],
            ]}
            onChange={(font) => onTheme({ ...theme, font })}
          />
        </Row>
      </section>

      <section className="dz-group">
        <h3>Text styles</h3>
        {TEXT_ROLES.map(({ role, label }) => {
          const style = styles.text[role];
          const update = (patch: Partial<typeof style>) =>
            onStyles({ ...styles, text: { ...styles.text, [role]: { ...style, ...patch } } });
          return (
            <div className="dz-text-style" key={role}>
              <span
                className="dz-text-style-sample"
                style={{
                  color: style.color ?? roleColor(role, theme),
                  fontWeight: style.bold ? 700 : 400,
                  fontStyle: style.italic ? 'italic' : undefined,
                  textTransform: style.uppercase ? 'uppercase' : undefined,
                }}
              >
                {label}
              </span>
              <input
                type="number"
                className="dz-mini-number"
                aria-label={`${label} size`}
                title="Size in pixels"
                min={5}
                max={96}
                step={0.5}
                value={style.size}
                onChange={(event) =>
                  update({ size: Math.min(96, Math.max(5, Number(event.target.value) || style.size)) })
                }
              />
              <Color
                label={`${label} colour`}
                value={style.color}
                fallback={roleColor(role, theme)}
                onChange={(color) => update({ color })}
              />
              <button
                type="button"
                className={`dz-mini-toggle${style.bold ? ' is-current' : ''}`}
                aria-pressed={Boolean(style.bold)}
                aria-label={`${label} bold`}
                onClick={() => update({ bold: !style.bold })}
              >
                B
              </button>
              <button
                type="button"
                className={`dz-mini-toggle${style.uppercase ? ' is-current' : ''}`}
                aria-pressed={Boolean(style.uppercase)}
                aria-label={`${label} capital letters`}
                onClick={() => update({ uppercase: !style.uppercase })}
              >
                AA
              </button>
            </div>
          );
        })}
      </section>

      <section className="dz-group">
        <h3>Shapes</h3>
        <Row label="Fill">
          <Color
            label="Shape fill"
            value={styles.shape.fill}
            fallback={theme.accent}
            onChange={(fill) => set('shape', { fill })}
          />
          <Color
            label="Second colour (gradient)"
            value={styles.shape.fill2}
            fallback={theme.primary}
            onChange={(fill2) => set('shape', { fill2, gradientAngle: styles.shape.gradientAngle ?? 135 })}
          />
          {styles.shape.fill2 && (
            <button type="button" className="dz-link" onClick={() => set('shape', { fill2: undefined })}>
              One colour
            </button>
          )}
        </Row>
        <Row label="Corners">
          <input
            type="range"
            min={0}
            max={40}
            value={styles.shape.radius}
            aria-label="Shape corner rounding"
            onChange={(event) => set('shape', { radius: Number(event.target.value) })}
          />
        </Row>
        <Row label="Border">
          <label className="dz-inline-check">
            <input
              type="checkbox"
              checked={Boolean(styles.shape.stroke)}
              onChange={(event) => set('shape', { stroke: event.target.checked ? theme.primary : undefined })}
            />
            On
          </label>
          {styles.shape.stroke && (
            <>
              <Color
                label="Shape border colour"
                value={styles.shape.stroke}
                fallback={theme.primary}
                onChange={(stroke) => set('shape', { stroke })}
              />
              <Choice
                label="Shape border style"
                value={styles.shape.strokeStyle}
                options={LINE_OPTIONS}
                onChange={(strokeStyle) => set('shape', { strokeStyle })}
              />
            </>
          )}
        </Row>
        <Row label="Shadow">
          <Choice
            label="Shape shadow"
            value={styles.shape.shadow}
            options={SHADOW_OPTIONS}
            onChange={(shadow) => set('shape', { shadow })}
          />
        </Row>
      </section>

      <section className="dz-group">
        <h3>Lines</h3>
        <Row label="Line">
          <Color
            label="Line colour"
            value={styles.line.color}
            fallback={theme.accent}
            onChange={(color) => set('line', { color })}
          />
          <input
            type="number"
            className="dz-mini-number"
            aria-label="Line thickness"
            title="Thickness in pixels"
            min={1}
            max={20}
            value={styles.line.width}
            onChange={(event) =>
              set('line', { width: Math.min(20, Math.max(1, Number(event.target.value) || 1)) })
            }
          />
          <Choice
            label="Line style"
            value={styles.line.style}
            options={LINE_OPTIONS}
            onChange={(style) => set('line', { style })}
          />
        </Row>
      </section>

      <section className="dz-group">
        <h3>Pictures</h3>
        <Row label="Frame">
          <Choice
            label="Picture frame"
            value={styles.picture.shape}
            options={[
              ['rect', 'Square'],
              ['rounded', 'Rounded'],
              ['circle', 'Circle'],
            ]}
            onChange={(shape) => set('picture', { shape })}
          />
        </Row>
        <Row label="Border">
          <label className="dz-inline-check">
            <input
              type="checkbox"
              checked={Boolean(styles.picture.stroke)}
              onChange={(event) =>
                set('picture', { stroke: event.target.checked ? theme.primary : undefined })
              }
            />
            On
          </label>
          {styles.picture.stroke && (
            <Color
              label="Picture border colour"
              value={styles.picture.stroke}
              fallback={theme.primary}
              onChange={(stroke) => set('picture', { stroke })}
            />
          )}
        </Row>
        <Row label="Shadow">
          <Choice
            label="Picture shadow"
            value={styles.picture.shadow}
            options={SHADOW_OPTIONS}
            onChange={(shadow) => set('picture', { shadow })}
          />
        </Row>
      </section>

      <section className="dz-group">
        <h3>Tables</h3>
        <Row label="Lines">
          <Choice
            label="Table lines"
            value={styles.table.borders}
            options={[
              ['all', 'All lines'],
              ['rows', 'Between rows'],
              ['outer', 'Outside only'],
              ['none', 'No lines'],
            ]}
            onChange={(borders) => set('table', { borders })}
          />
        </Row>
        <Row label="Header">
          <label className="dz-inline-check">
            <input
              type="checkbox"
              checked={styles.table.header}
              onChange={(event) => set('table', { header: event.target.checked })}
            />
            First row
          </label>
          {styles.table.header && (
            <Color
              label="Table header colour"
              value={styles.table.headerFill}
              fallback={theme.primary}
              onChange={(headerFill) => set('table', { headerFill })}
            />
          )}
        </Row>
        <Row label="Stripes">
          <label className="dz-inline-check">
            <input
              type="checkbox"
              checked={styles.table.striped}
              onChange={(event) => set('table', { striped: event.target.checked })}
            />
            Striped rows
          </label>
        </Row>
      </section>

      {customisedCount > 0 && (
        <button
          type="button"
          className="button button-small button-light button-block dz-reset-all"
          onClick={onResetAll}
        >
          Make all {customisedCount} customised item{customisedCount === 1 ? '' : 's'} follow the CV style
        </button>
      )}
    </div>
  );
}

/** Main and accent colours that go together, made from one colour the user picks. */
function HarmonyRow({ onApply }: { onApply: (colors: { primary: string; accent: string }) => void }) {
  const [base, setBase] = useState('#1f3a68');
  const [harmony, setHarmony] = useState<Harmony>('analogous');
  return (
    <div className="design-harmony">
      <input
        type="color"
        value={base}
        onChange={(event) => setBase(event.target.value)}
        aria-label="Starting colour"
      />
      <select
        value={harmony}
        onChange={(event) => setHarmony(event.target.value as Harmony)}
        aria-label="Colour harmony"
      >
        <option value="analogous">Neighbouring colours</option>
        <option value="mono">One colour, shades</option>
        <option value="complement">Opposite accent</option>
        <option value="triad">Three-way accent</option>
        <option value="soft">Soft and light</option>
      </select>
      <button
        type="button"
        className="button button-small button-light"
        onClick={() => onApply(paletteFrom(base, harmony))}
      >
        Make colours
      </button>
    </div>
  );
}
