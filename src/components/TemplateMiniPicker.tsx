import { TEMPLATES } from '../data';

export function TemplateMiniPicker({
  current,
  onChoose,
  large = false,
}: {
  current: string;
  onChoose: (id: string) => void;
  large?: boolean;
}) {
  return (
    <div className={`template-mini-grid ${large ? 'large' : ''}`}>
      {TEMPLATES.map((template) => (
        <button
          key={template.id}
          className={`template-mini ${current === template.id ? 'selected' : ''}`}
          onClick={() => onChoose(template.id)}
          title={template.description}
        >
          <div className={`template-mini-art art-${template.id}`}>
            <span />
            <i />
            <i />
            <i />
            <b />
          </div>
          <span>{template.name}</span>
          {current === template.id && <i className="template-selected-check">v</i>}
        </button>
      ))}
    </div>
  );
}
