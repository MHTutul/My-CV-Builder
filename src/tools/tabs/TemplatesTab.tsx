import { TemplateGallery } from '../TemplateGallery';
import type { ToolTabProps } from '../toolTypes';

export function TemplatesTab({ state, setState, doc, updateDoc, onNotice }: ToolTabProps) {
  return (
    <TemplateGallery state={state} setState={setState} doc={doc} updateDoc={updateDoc} onNotice={onNotice} />
  );
}
