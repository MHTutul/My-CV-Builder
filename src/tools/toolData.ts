import type { PageSize } from '../types';
import type { RegionPreset } from '../types';

export const REGION_PRESETS: {
  id: RegionPreset;
  name: string;
  paper: PageSize;
  photo: boolean;
  description: string;
  note: string;
}[] = [
  {
    id: 'BD',
    name: 'Bangladesh / South Asia',
    paper: 'A4',
    photo: true,
    description: 'Photo-friendly local format',
    note: 'Only include sensitive personal details when the employer or official process genuinely requires them.',
  },
  {
    id: 'US',
    name: 'United States',
    paper: 'Letter',
    photo: false,
    description: 'Concise, ATS-first resume',
    note: 'A photo, date of birth and marital status are usually omitted from US resumes.',
  },
  {
    id: 'UK',
    name: 'United Kingdom',
    paper: 'A4',
    photo: false,
    description: 'Professional CV format',
    note: 'Keep personal information relevant and avoid unnecessary sensitive details.',
  },
  {
    id: 'EU',
    name: 'European Union',
    paper: 'A4',
    photo: false,
    description: 'Structured European applications',
    note: 'Europass is an option, not a universal requirement; check the organisation’s instructions.',
  },
  {
    id: 'DE',
    name: 'Germany',
    paper: 'A4',
    photo: false,
    description: 'Clear chronological Lebenslauf style',
    note: 'Requirements vary by employer; follow the specific application instructions.',
  },
  {
    id: 'JP',
    name: 'Japan',
    paper: 'A4',
    photo: true,
    description: 'Traditional-form friendly',
    note: 'Some Japanese employers request a separate rirekisho form; confirm what is needed.',
  },
];

export const STATUS_LABEL: Record<string, string> = {
  planned: 'Planned',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Not selected',
};
