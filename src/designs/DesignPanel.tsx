import { t } from '../i18n';
import { useState } from 'react';
import { SECTION_DEFS } from '../data';
import type { CvDocument, SectionType } from '../types';
import { getDesign } from './catalog';
import { PICTURE_LOOKS } from '../designer/StylePanel';
import {
  FONTS,
  PALETTES,
  contrast,
  paletteFrom,
  themeFromSpec,
  type DesignSpec,
  type FontId,
  type Harmony,
} from './spec';

type Option<T extends string> = [T, string];

const LAYOUTS: Option<DesignSpec['layout']>[] = [
  ['single', 'One column'],
  ['sidebar-left', 'Sidebar left'],
  ['sidebar-right', 'Sidebar right'],
  ['split', 'Two columns'],
];
const HEADERS: Option<DesignSpec['header']>[] = [
  ['left', 'Left'],
  ['center', 'Centred'],
  ['split', 'Name | contact'],
  ['band', 'Colour band'],
  ['underline', 'Underlined'],
  ['boxed', 'Boxed'],
];
const HEADINGS: Option<DesignSpec['heading']>[] = [
  ['underline', 'Underline'],
  ['short-bar', 'Short bar'],
  ['side-rule', 'Line after'],
  ['caps', 'Capitals'],
  ['band', 'Filled band'],
  ['pill', 'Pill'],
  ['left-bar', 'Left bar'],
  ['boxed', 'Box'],
  ['dot', 'Dot'],
  ['plain', 'Plain'],
];
const DECORATIONS: Option<DesignSpec['decoration']>[] = [
  ['none', 'None'],
  ['top-bar', 'Top bar'],
  ['bottom-bar', 'Bottom bar'],
  ['left-stripe', 'Side stripe'],
  ['corner', 'Corner'],
  ['circles', 'Circles'],
  ['wave', 'Wave'],
  ['diagonal', 'Diagonal'],
  ['frame', 'Frame'],
  ['dots', 'Dots'],
];
const COLOR_LABELS: [keyof DesignSpec['colors'], string][] = [
  ['primary', 'Name & headings'],
  ['accent', 'Accent'],
  ['text', 'Text'],
  ['muted', 'Dates & details'],
  ['background', 'Page'],
  ['sidebar', 'Sidebar'],
  ['sidebarText', 'Sidebar text'],
  ['header', 'Header band'],
  ['headerText', 'Header text'],
];

function Choice<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="design-option-row">
      {options.map(([key, label]) => (
        <button
          key={key}
          className={`chip-button ${value === key ? 'selected' : ''}`}
          onClick={() => onChange(key)}
          aria-pressed={value === key}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="design-slider">
      <span>
        {label}{' '}
        <b>
          {value}
          {unit}
        </b>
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

/**
 * Changes the look of a CV made from the design library: layout, colours, fonts, sizes,
 * headings and shapes. Content is never touched. Warnings appear when a choice hurts readability.
 */
export function DesignPanel({
  doc,
  updateDoc,
}: {
  doc: CvDocument;
  updateDoc: (patch: Partial<CvDocument>) => void;
}) {
  const spec = doc.design!;
  const [base, setBase] = useState(spec.colors.primary);
  const [harmony, setHarmony] = useState<Harmony>('analogous');
  const set = (next: DesignSpec) => updateDoc({ design: next, theme: themeFromSpec(next) });
  const patch = (change: Partial<DesignSpec>) => set({ ...spec, ...change });
  const color = (key: keyof DesignSpec['colors'], value: string) =>
    set({ ...spec, colors: { ...spec.colors, [key]: value } });
  const twoColumns = spec.layout !== 'single';
  const lowContrast =
    contrast(spec.colors.text, spec.colors.background) < 4.5 ||
    (twoColumns && contrast(spec.colors.sidebarText, spec.colors.sidebar) < 4.5);
  const original = doc.designId ? getDesign(doc.designId) : undefined;
  const toggleSide = (type: SectionType) =>
    patch({
      sidebarSections: spec.sidebarSections.includes(type)
        ? spec.sidebarSections.filter((item) => item !== type)
        : [...spec.sidebarSections, type],
    });
  return (
    <div className="design-panel">
      <div className="control-section">
        <h3>{t('Layout')}</h3>
        <Choice options={LAYOUTS} value={spec.layout} onChange={(layout) => patch({ layout })} />
        {twoColumns && (
          <>
            {spec.layout !== 'split' && (
              <Slider
                label={t('Sidebar width')}
                value={spec.sidebarWidth}
                min={22}
                max={42}
                step={1}
                unit="%"
                onChange={(sidebarWidth) => patch({ sidebarWidth })}
              />
            )}
            <p className="mini-help">In the {spec.layout === 'split' ? 'second column' : 'sidebar'}:</p>
            <div className="design-option-row">
              {SECTION_DEFS.filter((item) => !['table', 'pictures'].includes(item.type)).map((item) => (
                <label key={item.type} className="design-check">
                  <input
                    type="checkbox"
                    checked={spec.sidebarSections.includes(item.type)}
                    onChange={() => toggleSide(item.type)}
                  />
                  {item.title}
                </label>
              ))}
            </div>
            {spec.layout !== 'split' && (
              <Choice
                options={[
                  ['header', 'Contact under name'],
                  ['sidebar', 'Contact in sidebar'],
                ]}
                value={spec.contact}
                onChange={(contact) => patch({ contact })}
              />
            )}
          </>
        )}
      </div>

      <div className="control-section">
        <h3>{t('Colours')}</h3>
        <div className="design-palettes">
          {PALETTES.map((item) => (
            <button
              key={item.name}
              className="palette-dot"
              style={{
                background: paletteFrom(item.base, item.harmony).primary,
                borderColor: paletteFrom(item.base, item.harmony).accent,
              }}
              title={item.name}
              aria-label={`${item.name} colours`}
              onClick={() =>
                set({
                  ...spec,
                  colors: paletteFrom(
                    item.base,
                    item.harmony,
                    contrast(spec.colors.sidebar, '#ffffff') > 4.5,
                  ),
                })
              }
            />
          ))}
        </div>
        <div className="design-harmony">
          <input
            type="color"
            value={base}
            onChange={(event) => setBase(event.target.value)}
            aria-label={t('Main colour')}
          />
          <select
            value={harmony}
            onChange={(event) => setHarmony(event.target.value as Harmony)}
            aria-label={t('Colour harmony')}
          >
            <option value="analogous">{t('Neighbouring colours')}</option>
            <option value="mono">{t('One colour, shades')}</option>
            <option value="complement">{t('Opposite accent')}</option>
            <option value="triad">{t('Three-way accent')}</option>
            <option value="soft">{t('Soft and light')}</option>
          </select>
          <button
            className="button button-small button-light"
            onClick={() =>
              set({
                ...spec,
                colors: paletteFrom(base, harmony, contrast(spec.colors.sidebar, '#ffffff') > 4.5),
              })
            }
          >
            {t('Make colours')}
          </button>
        </div>
        <div className="design-colors">
          {COLOR_LABELS.filter(([key]) =>
            key.startsWith('sidebar')
              ? twoColumns
              : key.startsWith('header')
                ? spec.header === 'band' || spec.decoration === 'diagonal'
                : true,
          ).map(([key, label]) => (
            <label key={key}>
              <input
                type="color"
                value={spec.colors[key]}
                onChange={(event) => color(key, event.target.value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
        {lowContrast && (
          <p className="tool-warning">
            {t('Some text may be hard to read against its background. Choose a darker or lighter colour.')}
          </p>
        )}
      </div>

      <div className="control-section">
        <h3>{t('Fonts and sizes')}</h3>
        <div className="design-fonts">
          {(['heading', 'body'] as const).map((role) => (
            <label key={role} className="select-field compact-select">
              <span>{role === 'heading' ? 'Headings' : 'Text'}</span>
              <select
                value={spec.fonts[role]}
                onChange={(event) =>
                  patch({ fonts: { ...spec.fonts, [role]: event.target.value as FontId } })
                }
              >
                {Object.entries(FONTS).map(([id, font]) => (
                  <option key={id} value={id} style={{ fontFamily: font.stack }}>
                    {font.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <Slider
          label={t('Name')}
          value={spec.sizes.name}
          min={18}
          max={44}
          step={1}
          unit="px"
          onChange={(name) => patch({ sizes: { ...spec.sizes, name } })}
        />
        <Slider
          label={t('Headings')}
          value={spec.sizes.heading}
          min={10}
          max={18}
          step={0.5}
          unit="px"
          onChange={(heading) => patch({ sizes: { ...spec.sizes, heading } })}
        />
        <Slider
          label={t('Text')}
          value={spec.sizes.body}
          min={8.5}
          max={13}
          step={0.5}
          unit="px"
          onChange={(body) => patch({ sizes: { ...spec.sizes, body } })}
        />
        {spec.sizes.body < 9.5 && (
          <p className="mini-help">{t('Text below 9.5 px can be hard to read when printed.')}</p>
        )}
        <Slider
          label={t('Page margin')}
          value={spec.margin}
          min={24}
          max={72}
          step={2}
          unit="px"
          onChange={(margin) => patch({ margin })}
        />
        <Choice
          options={[
            ['compact', 'Compact'],
            ['normal', 'Normal'],
            ['airy', 'Airy'],
          ]}
          value={spec.spacing}
          onChange={(spacing) => patch({ spacing })}
        />
      </div>

      <div className="control-section">
        <h3>{t('Header and headings')}</h3>
        <Choice options={HEADERS} value={spec.header} onChange={(header) => patch({ header })} />
        <Choice options={HEADINGS} value={spec.heading} onChange={(heading) => patch({ heading })} />
      </div>

      <div className="control-section">
        <h3>{t('Shapes, photo and details')}</h3>
        <Choice
          options={DECORATIONS}
          value={spec.decoration}
          onChange={(decoration) => patch({ decoration })}
        />
        <Choice
          options={[
            ['none', 'No photo'],
            ['circle', 'Round photo'],
            ['rounded', 'Rounded photo'],
            ['square', 'Square photo'],
          ]}
          value={spec.photo}
          onChange={(photo) => patch({ photo })}
        />
        {spec.photo !== 'none' && (
          <div className="design-option-row">
            {PICTURE_LOOKS.map(([name, look]) => (
              <button
                key={name}
                className={`chip-button ${JSON.stringify(look ?? {}) === JSON.stringify(spec.photoFilters ?? {}) ? 'selected' : ''}`}
                onClick={() => patch({ photoFilters: look && { ...look } })}
              >
                Photo: {name}
              </button>
            ))}
          </div>
        )}
        <Choice
          options={[
            ['right', 'Dates on the right'],
            ['below', 'Dates below'],
            ['timeline', 'Timeline'],
          ]}
          value={spec.dates}
          onChange={(dates) => patch({ dates })}
        />
        <Choice
          options={[
            ['list', 'Skills as list'],
            ['chips', 'Skills as tags'],
          ]}
          value={spec.skills}
          onChange={(skills) => patch({ skills })}
        />
      </div>
      {original && (
        <button
          className="button button-light button-block"
          onClick={() => set(structuredClone(original.spec))}
        >
          Reset to “{original.name}”
        </button>
      )}
    </div>
  );
}
