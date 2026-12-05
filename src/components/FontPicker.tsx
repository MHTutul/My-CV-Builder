import { FONT_CATALOG } from '../fontCatalog';
import { t } from '../i18n';

const GROUPS = ['Sans-serif', 'Serif', 'Monospace'] as const;

/** Every CV font in one list, grouped, each name shown in its own font. */
export function FontPicker({
  value,
  onChange,
  label,
  className,
}: {
  value: string;
  onChange: (font: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <select
      className={className ?? 'font-picker'}
      aria-label={label}
      value={value}
      style={{ fontFamily: FONT_CATALOG.find((font) => font.name === value)?.stack }}
      onChange={(event) => onChange(event.target.value)}
    >
      {GROUPS.map((group) => (
        <optgroup key={group} label={t(group)}>
          {FONT_CATALOG.filter((font) => font.group === group).map((font) => (
            <option key={font.name} value={font.name} style={{ fontFamily: font.stack }}>
              {font.bundled ? `${font.name} · ${t('built in')}` : font.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
