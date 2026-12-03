import type {
  Application,
  AppState,
  CVEntry,
  CVSection,
  CVTheme,
  CvDocument,
  DesignElement,
  Profile,
  PurposeId,
  SectionType,
} from './types';

export const DEFAULT_THEME: CVTheme = {
  primary: '#283c70',
  accent: '#4f78e8',
  text: '#20283b',
  muted: '#68738a',
  background: '#ffffff',
  font: 'Inter',
  spacing: 'normal',
};

export const PURPOSES: {
  id: PurposeId;
  label: string;
  description: string;
  order: SectionType[];
  pages: string;
  photo: boolean;
  ats: 'high' | 'medium' | 'low';
}[] = [
  {
    id: 'job-corporate',
    label: 'Job - corporate',
    description: 'A clean, ATS-friendly resume for business and office roles.',
    order: ['experience', 'skills', 'projects', 'education', 'certifications', 'awards'],
    pages: '1 page',
    photo: false,
    ats: 'high',
  },
  {
    id: 'job-tech',
    label: 'Job - technology',
    description: 'Lead with technical skills, projects and links.',
    order: ['skills', 'experience', 'projects', 'education', 'certifications', 'awards'],
    pages: '1 page',
    photo: false,
    ats: 'high',
  },
  {
    id: 'internship',
    label: 'Internship',
    description: 'Put education, coursework and projects first.',
    order: ['education', 'projects', 'experience', 'skills', 'courses', 'leadership', 'certifications'],
    pages: '1 page',
    photo: false,
    ats: 'high',
  },
  {
    id: 'scholarship-masters',
    label: "Scholarship - Master's",
    description: 'Highlight academic results, leadership, impact and test scores.',
    order: [
      'education',
      'research',
      'projects',
      'experience',
      'leadership',
      'awards',
      'testScores',
      'languages',
      'volunteer',
      'references',
    ],
    pages: '2 pages',
    photo: false,
    ats: 'high',
  },
  {
    id: 'scholarship-phd',
    label: 'Scholarship - PhD / research',
    description: 'An academic order for research, publications and teaching.',
    order: [
      'research',
      'education',
      'publications',
      'conferences',
      'grants',
      'teaching',
      'projects',
      'skills',
      'references',
    ],
    pages: '2-5 pages',
    photo: false,
    ats: 'high',
  },
  {
    id: 'admission',
    label: 'University admission',
    description: 'Education, scores, awards and activities for admissions.',
    order: ['education', 'testScores', 'awards', 'projects', 'extracurricular', 'volunteer', 'languages'],
    pages: '1-2 pages',
    photo: false,
    ats: 'high',
  },
  {
    id: 'academic-job',
    label: 'Academic job / postdoc',
    description: 'A longer CV for research, teaching and academic service.',
    order: [
      'research',
      'publications',
      'teaching',
      'grants',
      'education',
      'conferences',
      'awards',
      'memberships',
      'skills',
    ],
    pages: 'No limit',
    photo: false,
    ats: 'high',
  },
  {
    id: 'creative',
    label: 'Creative / portfolio',
    description: 'A visual CV for design, media and portfolio-led work.',
    order: ['projects', 'portfolio', 'experience', 'skills', 'education', 'awards'],
    pages: '1 page',
    photo: true,
    ats: 'low',
  },
  {
    id: 'trade-job',
    label: 'Skilled / trade job',
    description: 'Licences, practical skills and clear work history.',
    order: ['skills', 'certifications', 'experience', 'training', 'education', 'languages'],
    pages: '1-2 pages',
    photo: true,
    ats: 'medium',
  },
  {
    id: 'overseas-job',
    label: 'Overseas employment',
    description: 'Trade experience, certificates and languages for overseas roles.',
    order: ['skills', 'certifications', 'experience', 'languages', 'education', 'training'],
    pages: '1-2 pages',
    photo: true,
    ats: 'medium',
  },
  {
    id: 'first-job',
    label: 'First job / school leaver',
    description: 'Use education, training, projects and transferable skills.',
    order: ['education', 'skills', 'training', 'projects', 'leadership', 'volunteer', 'languages'],
    pages: '1 page',
    photo: true,
    ats: 'medium',
  },
  {
    id: 'custom',
    label: 'Custom',
    description: 'Choose your own section order and style.',
    order: ['summary' as SectionType, 'experience', 'education', 'skills', 'projects'],
    pages: 'Flexible',
    photo: false,
    ats: 'medium',
  },
];

export const TEMPLATES = [
  {
    id: 'ats-classic',
    name: 'ATS Classic',
    description: 'One column, familiar headings',
    category: 'ATS',
    ats: 'high' as const,
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Open space and a clear accent',
    category: 'Modern',
    ats: 'high' as const,
  },
  {
    id: 'compact-dense',
    name: 'Compact Dense',
    description: 'More content with tighter spacing',
    category: 'ATS',
    ats: 'high' as const,
  },
  {
    id: 'tech',
    name: 'Tech Focus',
    description: 'Skills and links up front',
    category: 'Tech',
    ats: 'high' as const,
  },
  {
    id: 'academic',
    name: 'Academic',
    description: 'Serif type and research-friendly',
    category: 'Academic',
    ats: 'high' as const,
  },
  {
    id: 'leadership',
    name: 'Leadership',
    description: 'Bold header and impact-led content',
    category: 'Scholarship',
    ats: 'medium' as const,
  },
  {
    id: 'sidebar-dark',
    name: 'Dark Sidebar',
    description: 'Two-column, photo-ready look',
    category: 'Visual',
    ats: 'low' as const,
  },
  {
    id: 'header-band',
    name: 'Header Band',
    description: 'A strong colour band across the top',
    category: 'Visual',
    ats: 'medium' as const,
  },
  {
    id: 'fresh-graduate',
    name: 'Fresh Graduate',
    description: 'Education and transferable skills first',
    category: 'Student',
    ats: 'high' as const,
  },
  {
    id: 'project-first',
    name: 'Project First',
    description: 'Lead with projects and evidence',
    category: 'Tech',
    ats: 'high' as const,
  },
  {
    id: 'research-longform',
    name: 'Research Long-form',
    description: 'More room for publications and academic work',
    category: 'Academic',
    ats: 'high' as const,
  },
  {
    id: 'admissions',
    name: 'Admissions',
    description: 'Education, scores, awards and activities',
    category: 'Academic',
    ats: 'high' as const,
  },
  {
    id: 'study-abroad',
    name: 'Study Abroad',
    description: 'Scholarship and international study focus',
    category: 'Scholarship',
    ats: 'high' as const,
  },
  {
    id: 'timeline',
    name: 'Timeline',
    description: 'Chronological milestones with accent markers',
    category: 'Visual',
    ats: 'medium' as const,
  },
  {
    id: 'infographic',
    name: 'Infographic',
    description: 'Visual skill and achievement emphasis',
    category: 'Visual',
    ats: 'low' as const,
  },
  {
    id: 'europass',
    name: 'Europass-inspired',
    description: 'European-style structured profile',
    category: 'Regional',
    ats: 'medium' as const,
  },
  {
    id: 'south-asia',
    name: 'South Asia Job',
    description: 'Photo-ready regional format',
    category: 'Regional',
    ats: 'medium' as const,
  },
  {
    id: 'summary-grid',
    name: 'Summary + Skills Grid',
    description: 'Compact summary and skills-first grid',
    category: 'Modern',
    ats: 'medium' as const,
  },
  {
    id: 'one-page-dense',
    name: 'One-page Focus',
    description: 'Compact layout for concise applications',
    category: 'ATS',
    ats: 'high' as const,
  },
  {
    id: 'plain-photo',
    name: 'Plain with Photo',
    description: 'Minimal text-led layout with optional portrait',
    category: 'Regional',
    ats: 'medium' as const,
  },
];

export const SECTION_DEFS: { type: SectionType; title: string; entryTitle: string; entryOrg: string }[] = [
  { type: 'experience', title: 'Experience', entryTitle: 'Role / job title', entryOrg: 'Company / employer' },
  {
    type: 'education',
    title: 'Education',
    entryTitle: 'Degree / qualification',
    entryOrg: 'School / institution',
  },
  {
    type: 'research',
    title: 'Research Experience',
    entryTitle: 'Research role',
    entryOrg: 'Lab / institution',
  },
  { type: 'projects', title: 'Projects', entryTitle: 'Project name', entryOrg: 'Course / team / client' },
  {
    type: 'publications',
    title: 'Publications',
    entryTitle: 'Paper / publication title',
    entryOrg: 'Journal / publisher',
  },
  { type: 'skills', title: 'Skills', entryTitle: 'Skill group', entryOrg: 'Category' },
  { type: 'softSkills', title: 'Soft Skills', entryTitle: 'Skill', entryOrg: 'Example' },
  {
    type: 'certifications',
    title: 'Certifications',
    entryTitle: 'Certificate',
    entryOrg: 'Issuing organization',
  },
  { type: 'training', title: 'Training & Workshops', entryTitle: 'Training course', entryOrg: 'Provider' },
  { type: 'awards', title: 'Honors & Awards', entryTitle: 'Award', entryOrg: 'Awarding body' },
  { type: 'testScores', title: 'Test Scores', entryTitle: 'Exam', entryOrg: 'Test provider' },
  {
    type: 'leadership',
    title: 'Leadership & Activities',
    entryTitle: 'Role / activity',
    entryOrg: 'Organization',
  },
  {
    type: 'volunteer',
    title: 'Volunteer Experience',
    entryTitle: 'Volunteer role',
    entryOrg: 'Organization',
  },
  { type: 'languages', title: 'Languages', entryTitle: 'Language', entryOrg: 'Proficiency' },
  { type: 'hobbies', title: 'Interests', entryTitle: 'Interest', entryOrg: '' },
  { type: 'references', title: 'References', entryTitle: 'Referee name', entryOrg: 'Title / institution' },
  { type: 'courses', title: 'Relevant Coursework', entryTitle: 'Course', entryOrg: 'Institution' },
  { type: 'thesis', title: 'Thesis', entryTitle: 'Thesis title', entryOrg: 'Institution' },
  {
    type: 'conferences',
    title: 'Conferences & Talks',
    entryTitle: 'Talk / presentation',
    entryOrg: 'Conference',
  },
  { type: 'grants', title: 'Grants & Funding', entryTitle: 'Grant', entryOrg: 'Funding body' },
  { type: 'teaching', title: 'Teaching Experience', entryTitle: 'Teaching role', entryOrg: 'Institution' },
  { type: 'patents', title: 'Patents', entryTitle: 'Patent title', entryOrg: 'Patent office' },
  { type: 'memberships', title: 'Memberships', entryTitle: 'Membership', entryOrg: 'Organization' },
  { type: 'extracurricular', title: 'Extracurricular', entryTitle: 'Activity', entryOrg: 'Organization' },
  { type: 'portfolio', title: 'Portfolio', entryTitle: 'Portfolio item', entryOrg: 'Link / platform' },
  { type: 'table', title: 'Table', entryTitle: '', entryOrg: '' },
  { type: 'pictures', title: 'Pictures', entryTitle: '', entryOrg: '' },
];

export const JOB_PACKS: { id: string; title: string; group: string; skills: string[]; duties: string[] }[] = [
  {
    id: 'driver',
    title: 'Driver',
    group: 'Trades & services',
    skills: ['Safe driving', 'Route planning', 'Vehicle inspection', 'Time management'],
    duties: [
      'Transported people or goods safely and on time.',
      'Checked vehicle condition and reported maintenance needs.',
    ],
  },
  {
    id: 'electrician',
    title: 'Electrician',
    group: 'Trades & services',
    skills: ['Electrical installation', 'Fault finding', 'Tool safety', 'Maintenance'],
    duties: [
      'Installed and maintained electrical fittings following safety procedures.',
      'Identified faults and completed repairs using appropriate tools.',
    ],
  },
  {
    id: 'mechanic',
    title: 'Mechanic',
    group: 'Trades & services',
    skills: ['Vehicle maintenance', 'Diagnostics', 'Repair', 'Customer service'],
    duties: [
      'Inspected equipment and diagnosed mechanical problems.',
      'Completed routine maintenance and repairs to a safe standard.',
    ],
  },
  {
    id: 'plumber',
    title: 'Plumber',
    group: 'Trades & services',
    skills: ['Pipe fitting', 'Leak repair', 'Installation', 'Safety'],
    duties: [
      'Installed and repaired pipes, fixtures and drainage systems.',
      'Checked work for leaks and followed site safety practices.',
    ],
  },
  {
    id: 'cook',
    title: 'Cook',
    group: 'Trades & services',
    skills: ['Food preparation', 'Hygiene', 'Stock rotation', 'Teamwork'],
    duties: [
      'Prepared ingredients and meals while following food-safety practices.',
      'Kept work areas clean and supported timely service.',
    ],
  },
  {
    id: 'security',
    title: 'Security guard',
    group: 'Trades & services',
    skills: ['Access control', 'Observation', 'Incident reporting', 'Reliability'],
    duties: [
      'Monitored premises and controlled visitor access.',
      'Recorded incidents and followed site procedures.',
    ],
  },
  {
    id: 'cleaner',
    title: 'Cleaner',
    group: 'Trades & services',
    skills: ['Cleaning standards', 'Chemical safety', 'Attention to detail', 'Reliability'],
    duties: [
      'Maintained clean and hygienic rooms and shared spaces.',
      'Used cleaning products and equipment safely.',
    ],
  },
  {
    id: 'delivery',
    title: 'Delivery worker',
    group: 'Trades & services',
    skills: ['Navigation', 'Customer service', 'Time management', 'Cash handling'],
    duties: [
      'Delivered orders accurately and within expected time windows.',
      'Confirmed deliveries and handled customer questions politely.',
    ],
  },
  {
    id: 'sewing',
    title: 'Sewing operator / tailor',
    group: 'Garments & factory',
    skills: ['Sewing machine operation', 'Quality checks', 'Measurement', 'Production targets'],
    duties: [
      'Operated sewing equipment and followed production specifications.',
      'Checked finished items for defects and consistency.',
    ],
  },
  {
    id: 'quality',
    title: 'Quality checker',
    group: 'Garments & factory',
    skills: ['Quality inspection', 'Measurement', 'Reporting', 'Attention to detail'],
    duties: [
      'Inspected products against quality standards and specifications.',
      'Recorded defects and informed the production team.',
    ],
  },
  {
    id: 'machine',
    title: 'Machine operator',
    group: 'Garments & factory',
    skills: ['Machine operation', 'Safety checks', 'Basic maintenance', 'Teamwork'],
    duties: [
      'Operated production machinery using approved procedures.',
      'Completed basic checks and reported faults promptly.',
    ],
  },
  {
    id: 'sales',
    title: 'Shop / sales assistant',
    group: 'Shop, office & care',
    skills: ['Customer service', 'Sales', 'Cash handling', 'Stock management'],
    duties: [
      'Helped customers find products and answered routine questions.',
      'Restocked shelves and kept sales areas organised.',
    ],
  },
  {
    id: 'office',
    title: 'Office helper',
    group: 'Shop, office & care',
    skills: ['Filing', 'Organisation', 'Communication', 'Basic computer use'],
    duties: [
      'Organised documents and supported day-to-day office tasks.',
      'Delivered messages and helped maintain tidy work areas.',
    ],
  },
  {
    id: 'receptionist',
    title: 'Receptionist',
    group: 'Shop, office & care',
    skills: ['Phone etiquette', 'Scheduling', 'Visitor support', 'Computer skills'],
    duties: [
      'Welcomed visitors and directed enquiries to the right team.',
      'Managed appointments and kept records up to date.',
    ],
  },
  {
    id: 'caregiver',
    title: 'Caregiver',
    group: 'Shop, office & care',
    skills: ['Patient support', 'Empathy', 'Safety awareness', 'Communication'],
    duties: [
      'Supported daily activities while respecting privacy and dignity.',
      'Shared relevant observations with the responsible care team.',
    ],
  },
  {
    id: 'tutor',
    title: 'Teacher / tutor',
    group: 'Shop, office & care',
    skills: ['Lesson planning', 'Communication', 'Patience', 'Assessment'],
    duties: [
      'Explained learning topics and adapted examples to learner needs.',
      'Prepared practice tasks and monitored learner progress.',
    ],
  },
  {
    id: 'welding',
    title: 'Welder',
    group: 'Overseas work',
    skills: ['Welding', 'Drawing interpretation', 'PPE', 'Quality inspection'],
    duties: [
      'Prepared and joined metal components according to specifications.',
      'Inspected welds and used protective equipment consistently.',
    ],
  },
  {
    id: 'construction',
    title: 'Construction worker',
    group: 'Overseas work',
    skills: ['Site safety', 'Material handling', 'Teamwork', 'Tool use'],
    duties: [
      'Supported site preparation and construction tasks as assigned.',
      'Followed supervisor instructions and site safety rules.',
    ],
  },
  {
    id: 'housekeeping',
    title: 'Housekeeping',
    group: 'Overseas work',
    skills: ['Room preparation', 'Cleaning standards', 'Guest service', 'Time management'],
    duties: [
      'Prepared rooms and shared spaces to the required standard.',
      'Reported maintenance needs and replenished supplies.',
    ],
  },
  {
    id: 'hospitality',
    title: 'Hospitality worker',
    group: 'Overseas work',
    skills: ['Guest service', 'Teamwork', 'Food safety', 'Communication'],
    duties: [
      'Helped guests and supported daily service operations.',
      'Kept service areas ready and followed hygiene procedures.',
    ],
  },
  {
    id: 'farm',
    title: 'Farm worker',
    group: 'Overseas work',
    skills: ['Crop care', 'Equipment safety', 'Physical stamina', 'Teamwork'],
    duties: [
      'Supported planting, harvesting and routine crop care tasks.',
      'Handled tools and materials safely and kept work areas organised.',
    ],
  },
];

export const JOB_PACKS_BN: Record<
  string,
  { title: string; group: string; skills: string[]; duties: string[] }
> = {
  driver: {
    title: 'চালক',
    group: 'ট্রেড ও সেবা',
    skills: ['নিরাপদে গাড়ি চালানো', 'রুট পরিকল্পনা', 'গাড়ি পরীক্ষা', 'সময় ব্যবস্থাপনা'],
    duties: [
      'নিরাপদে ও সময়মতো যাত্রী বা পণ্য পরিবহন করেছি।',
      'গাড়ির অবস্থা পরীক্ষা করে রক্ষণাবেক্ষণের প্রয়োজন জানিয়েছি।',
    ],
  },
  electrician: {
    title: 'ইলেকট্রিশিয়ান',
    group: 'ট্রেড ও সেবা',
    skills: ['বৈদ্যুতিক সংযোগ', 'ত্রুটি শনাক্তকরণ', 'যন্ত্রপাতির নিরাপত্তা', 'রক্ষণাবেক্ষণ'],
    duties: [
      'নিরাপত্তা নিয়ম মেনে বৈদ্যুতিক ফিটিং স্থাপন ও রক্ষণাবেক্ষণ করেছি।',
      'উপযুক্ত যন্ত্র ব্যবহার করে ত্রুটি শনাক্ত ও মেরামত করেছি।',
    ],
  },
  mechanic: {
    title: 'মেকানিক',
    group: 'ট্রেড ও সেবা',
    skills: ['যানবাহন রক্ষণাবেক্ষণ', 'সমস্যা নির্ণয়', 'মেরামত', 'গ্রাহকসেবা'],
    duties: [
      'যন্ত্রপাতি পরীক্ষা করে যান্ত্রিক সমস্যা শনাক্ত করেছি।',
      'নিরাপদভাবে নিয়মিত রক্ষণাবেক্ষণ ও মেরামত করেছি।',
    ],
  },
  plumber: {
    title: 'প্লাম্বার',
    group: 'ট্রেড ও সেবা',
    skills: ['পাইপ ফিটিং', 'লিক মেরামত', 'স্থাপন', 'নিরাপত্তা'],
    duties: [
      'পাইপ, ফিটিং ও পানি নিষ্কাশন ব্যবস্থা স্থাপন ও মেরামত করেছি।',
      'লিক পরীক্ষা করেছি এবং কাজের নিরাপত্তা নিয়ম মেনেছি।',
    ],
  },
  cook: {
    title: 'রাঁধুনি',
    group: 'ট্রেড ও সেবা',
    skills: ['খাবার প্রস্তুতি', 'পরিচ্ছন্নতা', 'মজুত ব্যবস্থাপনা', 'দলগত কাজ'],
    duties: [
      'খাদ্য নিরাপত্তার নিয়ম মেনে উপকরণ ও খাবার প্রস্তুত করেছি।',
      'কর্মস্থল পরিষ্কার রেখেছি এবং সময়মতো সেবা দিতে সহায়তা করেছি।',
    ],
  },
  security: {
    title: 'নিরাপত্তাকর্মী',
    group: 'ট্রেড ও সেবা',
    skills: ['প্রবেশ নিয়ন্ত্রণ', 'পর্যবেক্ষণ', 'ঘটনা নথিভুক্তকরণ', 'নির্ভরযোগ্যতা'],
    duties: [
      'প্রাঙ্গণ পর্যবেক্ষণ করেছি এবং দর্শনার্থীদের প্রবেশ নিয়ন্ত্রণ করেছি।',
      'ঘটনা নথিভুক্ত করেছি ও নির্ধারিত পদ্ধতি অনুসরণ করেছি।',
    ],
  },
  cleaner: {
    title: 'পরিচ্ছন্নতাকর্মী',
    group: 'ট্রেড ও সেবা',
    skills: ['পরিচ্ছন্নতার মান', 'রাসায়নিক নিরাপত্তা', 'খুঁটিনাটিতে মনোযোগ', 'নির্ভরযোগ্যতা'],
    duties: [
      'কক্ষ ও সাধারণ স্থান পরিষ্কার এবং স্বাস্থ্যসম্মত রেখেছি।',
      'পরিষ্কারের পণ্য ও যন্ত্রপাতি নিরাপদে ব্যবহার করেছি।',
    ],
  },
  delivery: {
    title: 'ডেলিভারি কর্মী',
    group: 'ট্রেড ও সেবা',
    skills: ['পথনির্দেশনা', 'গ্রাহকসেবা', 'সময় ব্যবস্থাপনা', 'নগদ অর্থ পরিচালনা'],
    duties: [
      'সঠিক অর্ডার নির্ধারিত সময়ের মধ্যে পৌঁছে দিয়েছি।',
      'ডেলিভারি নিশ্চিত করেছি এবং গ্রাহকের প্রশ্নের উত্তর দিয়েছি।',
    ],
  },
  sewing: {
    title: 'সেলাই অপারেটর / দর্জি',
    group: 'গার্মেন্টস ও কারখানা',
    skills: ['সেলাই মেশিন চালনা', 'মান যাচাই', 'মাপ নেওয়া', 'উৎপাদন লক্ষ্য'],
    duties: [
      'নির্দেশনা অনুযায়ী সেলাই সরঞ্জাম চালিয়েছি এবং উৎপাদনের মান মেনেছি।',
      'তৈরি পণ্যের ত্রুটি ও সামঞ্জস্য পরীক্ষা করেছি।',
    ],
  },
  quality: {
    title: 'মান পরীক্ষক',
    group: 'গার্মেন্টস ও কারখানা',
    skills: ['গুণগত পরীক্ষা', 'মাপ নেওয়া', 'রিপোর্ট তৈরি', 'খুঁটিনাটিতে মনোযোগ'],
    duties: [
      'নির্ধারিত মান ও স্পেসিফিকেশন অনুযায়ী পণ্য পরীক্ষা করেছি।',
      'ত্রুটি নথিভুক্ত করে উৎপাদন দলকে জানিয়েছি।',
    ],
  },
  machine: {
    title: 'মেশিন অপারেটর',
    group: 'গার্মেন্টস ও কারখানা',
    skills: ['মেশিন চালনা', 'নিরাপত্তা পরীক্ষা', 'প্রাথমিক রক্ষণাবেক্ষণ', 'দলগত কাজ'],
    duties: [
      'অনুমোদিত পদ্ধতি অনুসরণ করে উৎপাদন মেশিন চালিয়েছি।',
      'প্রাথমিক পরীক্ষা করেছি এবং দ্রুত ত্রুটি জানিয়েছি।',
    ],
  },
  sales: {
    title: 'দোকান / বিক্রয় সহকারী',
    group: 'দোকান, অফিস ও পরিচর্যা',
    skills: ['গ্রাহকসেবা', 'বিক্রয়', 'নগদ অর্থ পরিচালনা', 'পণ্যের মজুত'],
    duties: [
      'গ্রাহকদের পণ্য খুঁজতে সহায়তা করেছি এবং সাধারণ প্রশ্নের উত্তর দিয়েছি।',
      'তাক পুনরায় সাজিয়েছি এবং বিক্রয় এলাকা গুছিয়ে রেখেছি।',
    ],
  },
  office: {
    title: 'অফিস সহকারী',
    group: 'দোকান, অফিস ও পরিচর্যা',
    skills: ['ফাইলিং', 'গুছিয়ে কাজ', 'যোগাযোগ', 'মৌলিক কম্পিউটার'],
    duties: [
      'নথি গুছিয়েছি এবং দৈনন্দিন অফিসের কাজে সহায়তা করেছি।',
      'বার্তা পৌঁছে দিয়েছি এবং কর্মস্থল গোছানো রেখেছি।',
    ],
  },
  receptionist: {
    title: 'রিসেপশনিস্ট',
    group: 'দোকান, অফিস ও পরিচর্যা',
    skills: ['ফোনে কথা বলা', 'সময়সূচি', 'দর্শনার্থী সহায়তা', 'কম্পিউটার দক্ষতা'],
    duties: [
      'দর্শনার্থীদের স্বাগত জানিয়েছি এবং সঠিক ব্যক্তির কাছে পাঠিয়েছি।',
      'অ্যাপয়েন্টমেন্ট পরিচালনা করেছি ও রেকর্ড হালনাগাদ রেখেছি।',
    ],
  },
  caregiver: {
    title: 'যত্ন সহকারী',
    group: 'দোকান, অফিস ও পরিচর্যা',
    skills: ['রোগী সহায়তা', 'সহমর্মিতা', 'নিরাপত্তা সচেতনতা', 'যোগাযোগ'],
    duties: [
      'ব্যক্তিগত গোপনীয়তা ও মর্যাদা বজায় রেখে দৈনন্দিন কাজে সহায়তা করেছি।',
      'প্রয়োজনীয় পর্যবেক্ষণ দায়িত্বপ্রাপ্ত পরিচর্যা দলকে জানিয়েছি।',
    ],
  },
  tutor: {
    title: 'শিক্ষক / গৃহশিক্ষক',
    group: 'দোকান, অফিস ও পরিচর্যা',
    skills: ['পাঠ পরিকল্পনা', 'যোগাযোগ', 'ধৈর্য', 'মূল্যায়ন'],
    duties: [
      'শিক্ষার্থীর প্রয়োজন অনুযায়ী উদাহরণ দিয়ে বিষয় বুঝিয়েছি।',
      'অনুশীলনী তৈরি করেছি এবং অগ্রগতি পর্যবেক্ষণ করেছি।',
    ],
  },
  welding: {
    title: 'ওয়েল্ডার',
    group: 'বিদেশে কাজ',
    skills: ['ওয়েল্ডিং', 'ড্রয়িং বোঝা', 'ব্যক্তিগত সুরক্ষা সরঞ্জাম', 'মান পরীক্ষা'],
    duties: [
      'নির্দেশনা অনুযায়ী ধাতব অংশ প্রস্তুত ও জোড়া দিয়েছি।',
      'ওয়েল্ড পরীক্ষা করেছি এবং সুরক্ষা সরঞ্জাম ব্যবহার করেছি।',
    ],
  },
  construction: {
    title: 'নির্মাণকর্মী',
    group: 'বিদেশে কাজ',
    skills: ['সাইট নিরাপত্তা', 'উপকরণ বহন', 'দলগত কাজ', 'যন্ত্রপাতি ব্যবহার'],
    duties: [
      'নির্দেশনা অনুযায়ী নির্মাণস্থল প্রস্তুতি ও কাজ সম্পন্ন করতে সহায়তা করেছি।',
      'সুপারভাইজারের নির্দেশ ও সাইটের নিরাপত্তা নিয়ম মেনেছি।',
    ],
  },
  housekeeping: {
    title: 'হাউসকিপিং কর্মী',
    group: 'বিদেশে কাজ',
    skills: ['কক্ষ প্রস্তুতি', 'পরিচ্ছন্নতার মান', 'অতিথিসেবা', 'সময় ব্যবস্থাপনা'],
    duties: [
      'নির্ধারিত মান অনুযায়ী কক্ষ ও সাধারণ স্থান প্রস্তুত করেছি।',
      'রক্ষণাবেক্ষণের প্রয়োজন জানিয়েছি এবং প্রয়োজনীয় সরঞ্জাম পূরণ করেছি।',
    ],
  },
  hospitality: {
    title: 'হসপিটালিটি কর্মী',
    group: 'বিদেশে কাজ',
    skills: ['অতিথিসেবা', 'দলগত কাজ', 'খাদ্য নিরাপত্তা', 'যোগাযোগ'],
    duties: [
      'অতিথিদের সহায়তা করেছি এবং দৈনন্দিন সেবা কার্যক্রমে অংশ নিয়েছি।',
      'সেবার জায়গা প্রস্তুত রেখেছি এবং স্বাস্থ্যবিধি অনুসরণ করেছি।',
    ],
  },
  farm: {
    title: 'কৃষিকর্মী',
    group: 'বিদেশে কাজ',
    skills: ['ফসলের যত্ন', 'যন্ত্রপাতির নিরাপত্তা', 'শারীরিক সক্ষমতা', 'দলগত কাজ'],
    duties: [
      'রোপণ, ফসল সংগ্রহ এবং নিয়মিত ফসলের যত্নে সহায়তা করেছি।',
      'যন্ত্রপাতি ও উপকরণ নিরাপদে ব্যবহার করেছি এবং কাজের জায়গা গুছিয়ে রেখেছি।',
    ],
  },
};

export const SCHOLARSHIPS = [
  {
    name: 'Chevening Scholarships',
    country: 'United Kingdom',
    level: "Master's",
    funding: 'Fully funded',
    timing: 'Usually opens around August; dates vary',
    url: 'https://www.chevening.org/scholarships/',
  },
  {
    name: 'Fulbright Foreign Student Program',
    country: 'United States',
    level: "Master's / PhD",
    funding: 'Fully funded in many countries',
    timing: 'Country-specific deadlines',
    url: 'https://foreign.fulbrightonline.org/',
  },
  {
    name: 'DAAD Scholarships',
    country: 'Germany',
    level: "Master's / PhD",
    funding: 'Varies by programme',
    timing: 'Programme-specific deadlines',
    url: 'https://www.daad.de/en/studying-in-germany/scholarships/',
  },
  {
    name: 'Erasmus Mundus Joint Masters',
    country: 'Europe',
    level: "Master's",
    funding: 'Often includes tuition and living support',
    timing: 'Many courses open in autumn',
    url: 'https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters',
  },
  {
    name: 'MEXT Scholarship',
    country: 'Japan',
    level: 'Undergraduate / Graduate',
    funding: 'Government-funded',
    timing: 'Embassy and university routes differ',
    url: 'https://www.studyinjapan.go.jp/en/planning/scholarship/',
  },
  {
    name: 'Global Korea Scholarship (GKS)',
    country: 'South Korea',
    level: 'Undergraduate / Graduate',
    funding: 'Government-funded',
    timing: 'Different cycles by level and route',
    url: 'https://www.studyinkorea.go.kr/',
  },
  {
    name: 'Commonwealth Scholarships',
    country: 'United Kingdom',
    level: "Master's / PhD",
    funding: 'Fully funded for eligible routes',
    timing: 'Annual calls vary',
    url: 'https://cscuk.fcdo.gov.uk/scholarships/',
  },
  {
    name: 'Australia Awards',
    country: 'Australia',
    level: 'Undergraduate / Graduate',
    funding: 'Fully funded for eligible countries',
    timing: 'Country-specific application window',
    url: 'https://www.dfat.gov.au/people-to-people/australia-awards',
  },
  {
    name: 'Gates Cambridge Scholarship',
    country: 'United Kingdom',
    level: 'Graduate',
    funding: 'Fully funded',
    timing: 'Deadline depends on course and applicant location',
    url: 'https://www.gatescambridge.org/',
  },
  {
    name: 'Rhodes Scholarship',
    country: 'United Kingdom',
    level: 'Graduate',
    funding: 'Fully funded',
    timing: 'Constituency-specific deadlines',
    url: 'https://www.rhodeshouse.ox.ac.uk/scholarships/',
  },
  {
    name: 'Joint Japan / World Bank Graduate Scholarship',
    country: 'Multiple countries',
    level: "Master's",
    funding: 'Fully funded for eligible programmes',
    timing: 'Application windows vary by track',
    url: 'https://www.worldbank.org/en/programs/scholarships',
  },
  {
    name: 'Asian Development Bank - Japan Scholarship Program',
    country: 'Asia and Pacific',
    level: "Master's",
    funding: 'Tuition and living support for eligible applicants',
    timing: 'University-specific deadlines',
    url: 'https://www.adb.org/work-with-us/careers/japan-scholarship-program',
  },
  {
    name: 'Orange Knowledge Programme',
    country: 'Netherlands',
    level: 'Short courses / Graduate',
    funding: 'Programme and country dependent',
    timing: 'Availability varies; check current official notices',
    url: 'https://www.studyinnl.org/finances',
  },
  {
    name: 'Swiss Government Excellence Scholarships',
    country: 'Switzerland',
    level: 'Research / PhD / Postdoc',
    funding: 'Funding depends on award type',
    timing: 'Country-specific annual calls',
    url: 'https://www.sbfi.admin.ch/scholarships_eng',
  },
  {
    name: 'Eiffel Excellence Scholarship',
    country: 'France',
    level: "Master's / PhD",
    funding: 'Stipend and selected benefits',
    timing: 'Institution nomination deadlines apply',
    url: 'https://www.campusfrance.org/en/eiffel-scholarship-program-of-excellence',
  },
  {
    name: 'Erasmus+ International Credit Mobility',
    country: 'Europe / partner countries',
    level: 'Exchange',
    funding: 'Grant support varies by mobility',
    timing: 'Apply through participating institutions',
    url: 'https://erasmus-plus.ec.europa.eu/',
  },
  {
    name: 'Lester B. Pearson International Scholarship',
    country: 'Canada',
    level: 'Undergraduate',
    funding: 'Fully funded at University of Toronto for selected scholars',
    timing: 'School nomination and university deadlines apply',
    url: 'https://future.utoronto.ca/pearson/about/',
  },
  {
    name: 'Knight-Hennessy Scholars',
    country: 'United States',
    level: 'Graduate',
    funding: 'Funding for eligible Stanford graduate study',
    timing: 'Annual application cycle',
    url: 'https://knight-hennessy.stanford.edu/',
  },
  {
    name: 'Aga Khan Foundation International Scholarship',
    country: 'Multiple countries',
    level: "Master's / PhD",
    funding: 'Typically a grant-loan mix for eligible applicants',
    timing: 'Country-specific annual cycle',
    url: 'https://akf.org/our-work/education/',
  },
  {
    name: 'Inlaks Shivdasani Foundation Scholarships',
    country: 'India / overseas study',
    level: 'Graduate',
    funding: 'Award caps and conditions vary',
    timing: 'Annual call; check current criteria',
    url: 'https://www.inlaksfoundation.org/',
  },
  {
    name: 'Türkiye Scholarships',
    country: 'Türkiye',
    level: 'Undergraduate / Graduate',
    funding: 'Government-funded package for selected scholars',
    timing: 'Annual application period',
    url: 'https://www.turkiyeburslari.gov.tr/',
  },
];

export const SCHOLARSHIP_PRESETS = [
  {
    id: 'chevening',
    name: 'Chevening',
    purposeId: 'scholarship-masters' as const,
    checklist: [
      'Leadership and influence example',
      'Networking example',
      'Career plan after study',
      'Four distinct essay themes',
      'Two eligible referees',
      'Official course choices',
    ],
    note: 'Leadership and impact examples are useful in a CV; verify the current essay prompts and eligibility on the official site.',
  },
  {
    id: 'fulbright',
    name: 'Fulbright',
    purposeId: 'scholarship-masters' as const,
    checklist: [
      'Academic record',
      'Study objective',
      'Community engagement',
      'Leadership evidence',
      'English test requirements',
      'Country-specific application route',
    ],
    note: 'Eligibility and application steps vary by country and programme.',
  },
  {
    id: 'daad',
    name: 'DAAD',
    purposeId: 'scholarship-masters' as const,
    checklist: [
      'Relevant degree and transcripts',
      'Motivation letter',
      'Language proof',
      'Academic references',
      'Work experience if required',
      'Programme-specific documents',
    ],
    note: 'Each DAAD programme has its own eligibility and document rules.',
  },
  {
    id: 'erasmus',
    name: 'Erasmus Mundus',
    purposeId: 'scholarship-masters' as const,
    checklist: [
      'Target programme fit',
      'Degree and transcripts',
      'Language certificate',
      'Motivation letter',
      'References',
      'Programme-specific deadlines',
    ],
    note: 'Requirements are set by each joint master consortium.',
  },
  {
    id: 'mext',
    name: 'MEXT',
    purposeId: 'scholarship-phd' as const,
    checklist: [
      'Embassy or university route',
      'Research plan if applicable',
      'Academic transcripts',
      'Recommendation letters',
      'Health and language requirements',
      'Official application forms',
    ],
    note: 'Embassy recommendation and university recommendation routes differ.',
  },
  {
    id: 'gks',
    name: 'Global Korea Scholarship',
    purposeId: 'scholarship-masters' as const,
    checklist: [
      'Embassy or university track',
      'Degree and transcripts',
      'Personal statement',
      'Study plan',
      'Recommendation letters',
      'Country-specific forms',
    ],
    note: 'Check the current annual guidelines for track-specific requirements.',
  },
  {
    id: 'commonwealth',
    name: 'Commonwealth',
    purposeId: 'scholarship-masters' as const,
    checklist: [
      'Eligible citizenship and residency',
      'Academic qualification',
      'Development impact',
      'References',
      'Programme-specific forms',
      'Official call deadline',
    ],
    note: 'Eligibility depends on the specific Commonwealth award route.',
  },
] as const;

export const JOB_SITES = [
  { name: 'Bdjobs', region: 'Bangladesh', type: 'Jobs', url: 'https://www.bdjobs.com/' },
  { name: 'SmartRecruiters', region: 'Global', type: 'Jobs', url: 'https://www.smartrecruiters.com/' },
  { name: 'LinkedIn Jobs', region: 'Global', type: 'Jobs', url: 'https://www.linkedin.com/jobs/' },
  { name: 'Indeed', region: 'Global', type: 'Jobs', url: 'https://www.indeed.com/' },
  {
    name: 'ReliefWeb Jobs',
    region: 'International development',
    type: 'NGO / humanitarian',
    url: 'https://reliefweb.int/jobs',
  },
  {
    name: 'UN Careers',
    region: 'International',
    type: 'UN / public service',
    url: 'https://careers.un.org/',
  },
  { name: 'Wellfound', region: 'Global', type: 'Startups', url: 'https://wellfound.com/jobs' },
  {
    name: 'Erasmus Mundus Catalogue',
    region: 'Europe',
    type: 'Study opportunities',
    url: 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en',
  },
];

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
export const makeId = uid;

export function emptyEntry(): CVEntry {
  return {
    id: uid(),
    title: '',
    org: '',
    location: '',
    start: '',
    end: '',
    description: '',
    bullets: [],
    tags: [],
    relevance: 'always',
    short: '',
    long: '',
  };
}

/** Sections holding a table or pictures instead of entries; a CV may have several of each. */
export const CONTENT_SECTION_TYPES: SectionType[] = ['table', 'pictures'];

export function createSection(type: SectionType, title?: string): CVSection {
  const def = SECTION_DEFS.find((s) => s.type === type);
  const section: CVSection = { id: uid(), type, title: title || def?.title || 'Custom section', entries: [] };
  if (type === 'table')
    section.table = {
      rows: [
        ['Heading', 'Heading', 'Heading'],
        ['', '', ''],
        ['', '', ''],
      ],
    };
  if (type === 'pictures') section.pictures = [];
  return section;
}

export function createDesignElements(): DesignElement[] {
  // Positions only: colours, sizes and line style come from the CV style, so the starter layout
  // matches whatever look the user picks.
  const place = (element: Omit<DesignElement, 'id'>): DesignElement => ({ id: uid(), ...element });
  return [
    place({ kind: 'field', binding: 'name', x: 7, y: 5, w: 86, h: 6 }),
    place({ kind: 'field', binding: 'headline', x: 7, y: 12, w: 86, h: 4 }),
    place({ kind: 'field', binding: 'contact', x: 7, y: 17, w: 86, h: 4 }),
    place({ kind: 'divider', x: 7, y: 22, w: 86, h: 0.5 }),
    place({ kind: 'section', binding: 'summary', x: 7, y: 25, w: 86, h: 13 }),
    place({ kind: 'section', binding: 'experience', x: 7, y: 40, w: 86, h: 27 }),
    place({ kind: 'section', binding: 'education', x: 7, y: 69, w: 86, h: 14 }),
    place({ kind: 'section', binding: 'skills', x: 7, y: 85, w: 86, h: 10 }),
  ];
}

function entry(data: Partial<CVEntry>): CVEntry {
  return { ...emptyEntry(), ...data, id: data.id || uid() };
}

/** The example person (Alex Morgan), shown only when the user asks to see an example CV. */
export function createDemoProfile(): Profile {
  const sections: CVSection[] = [
    {
      id: uid(),
      type: 'experience',
      title: 'Experience',
      entries: [
        entry({
          title: 'Software Engineering Intern',
          org: 'Example Labs',
          location: 'Dhaka, Bangladesh',
          start: 'Jun 2025',
          end: 'Aug 2025',
          bullets: [
            'Built a responsive reporting dashboard used by a 6-person operations team.',
            'Improved data-cleaning steps and documented a repeatable workflow.',
          ],
          tags: ['software', 'data'],
        }),
      ],
    },
    {
      id: uid(),
      type: 'education',
      title: 'Education',
      entries: [
        entry({
          title: 'BSc in Computer Science',
          org: 'Example University',
          location: 'Dhaka, Bangladesh',
          start: '2022',
          end: '2026',
          description: 'Relevant coursework: data structures, databases, web development.',
        }),
      ],
    },
    {
      id: uid(),
      type: 'projects',
      title: 'Projects',
      entries: [
        entry({
          title: 'Student Resource Finder',
          org: 'Personal project',
          start: '2025',
          end: '2025',
          bullets: [
            'Created a searchable directory of learning resources with filters and saved lists.',
            'Designed a mobile-first interface and tested it with classmates.',
          ],
          tags: ['react', 'ux'],
        }),
      ],
    },
    {
      id: uid(),
      type: 'skills',
      title: 'Skills',
      entries: [
        entry({ title: 'Technical', description: 'TypeScript, React, JavaScript, HTML, CSS, SQL, Git' }),
        entry({
          title: 'Professional',
          description: 'Problem solving, teamwork, documentation, communication',
        }),
      ],
    },
    { id: uid(), type: 'certifications', title: 'Certifications', entries: [] },
    { id: uid(), type: 'awards', title: 'Honors & Awards', entries: [] },
    {
      id: uid(),
      type: 'languages',
      title: 'Languages',
      entries: [
        entry({ title: 'Bangla', org: 'Native' }),
        entry({ title: 'English', org: 'Professional working proficiency' }),
      ],
    },
    { id: uid(), type: 'leadership', title: 'Leadership & Activities', entries: [] },
    { id: uid(), type: 'research', title: 'Research Experience', entries: [] },
    { id: uid(), type: 'publications', title: 'Publications', entries: [] },
    { id: uid(), type: 'volunteer', title: 'Volunteer Experience', entries: [] },
    { id: uid(), type: 'testScores', title: 'Test Scores', entries: [] },
    { id: uid(), type: 'references', title: 'References', entries: [] },
  ];
  return {
    id: uid(),
    basics: {
      name: 'Alex Morgan',
      headline: 'Computer Science Graduate | Junior Software Developer',
      email: 'alex@example.com',
      phone: '+880 1XXX-XXXXXX',
      location: 'Dhaka, Bangladesh',
      linkedin: 'linkedin.com/in/alexmorgan',
      website: 'github.com/alexmorgan',
    },
    summary:
      'Early-career developer who enjoys turning practical problems into clear, reliable digital tools. Comfortable working across front-end development, data handling and collaborative project delivery.',
    sections,
    isDemo: true,
  };
}

function makeDoc(): CvDocument {
  return {
    id: uid(),
    name: 'My first CV',
    purposeId: 'job-corporate',
    templateId: 'modern-minimal',
    pageSize: 'A4',
    theme: { ...DEFAULT_THEME },
    targetPost: '',
    designElements: createDesignElements(),
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialState(): AppState {
  const doc = makeDoc();
  return {
    // New users start blank so example claims can never end up in a real CV by accident.
    profile: createBlankProfile(),
    documents: [doc],
    activeDocId: doc.id,
    applications: [],
    savedTemplates: [],
  };
}

export function createBlankProfile(): Profile {
  return {
    id: uid(),
    basics: { name: '', headline: '', email: '', phone: '', location: '', linkedin: '', website: '' },
    summary: '',
    sections: SECTION_DEFS.filter((s) => !CONTENT_SECTION_TYPES.includes(s.type)).map((s) =>
      createSection(s.type, s.title),
    ),
    isDemo: false,
  };
}

export function createDocument(name = 'Untitled CV', source?: CvDocument): CvDocument {
  return source
    ? {
        ...source,
        id: uid(),
        name,
        targetPost: source.targetPost,
        theme: { ...source.theme },
        designElements: source.designElements.map((e) => ({ ...e, id: uid() })),
        updatedAt: new Date().toISOString(),
      }
    : {
        id: uid(),
        name,
        purposeId: 'job-corporate',
        templateId: 'ats-classic',
        pageSize: 'A4',
        theme: { ...DEFAULT_THEME },
        targetPost: '',
        designElements: createDesignElements(),
        updatedAt: new Date().toISOString(),
      };
}

export function createApplication(): Application {
  return { id: uid(), organization: '', role: '', deadline: '', status: 'planned', notes: '' };
}
