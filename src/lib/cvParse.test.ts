import { describe, expect, it } from 'vitest';
import { parseCvText } from './cvParse';
import { pdfPageText } from './pdfLines';

const section = (profile: ReturnType<typeof parseCvText>, type: string) =>
  profile.sections.find((item) => item.type === type)?.entries ?? [];

describe('reading a CV in the common Bangladeshi academic style', () => {
  const profile = parseCvText(
    [
      'RAHIMA KHATUN',
      'Mailing Address: House 12, Road 5,',
      'Dhanmondi,',
      'Dhaka-1205, Bangladesh.',
      'E-mail: rahima@example.com',
      'Mobile: +880 1711-000000',
      '',
      'Academic Qualification:',
      'Recent Degree : B.Sc. in Computer Science and Engineering,',
      'Institution : University of Dhaka',
      'Year of Passing : 2019',
      'CGPA : 3.70 out of 4.00',
      '',
      'Personal Skills:',
      '✓ Hard working and sincere',
      '✓ Good presentation skills',
      '',
      'Technical Skills:',
      '• Programming: C, Python, Java',
      '• Software: MATLAB, Proteus, MS Word, MS Excel, MS Power',
      'point',
      '',
      'IELTS:',
      '• Band Score 7.5 (L=8.0, R=7.5, W=6.5, S=7.0)',
      '',
      'Projects:',
      '• Smart Irrigation System using Arduino',
      '• Bangla Handwriting Recognition',
      'Undergraduate Thesis:',
      'Deep Learning Based Detection of Rice Leaf Diseases in Bangladesh Using Transfer Learning and',
      'Data Augmentation.',
      'Publication:',
      '1. Khatun R, Ahmed S. Rice Leaf Disease Detection Using Transfer Learning. Journal of Applied',
      'Research. 2020; 4(2):11',
      '2. Khatun R. A Survey of Bangla OCR. In Proceedings of ICCIT, Dhaka, 2019.',
      'Research interest:',
      'Machine learning, Computer vision, Agriculture technology.',
      'Experience:',
      'Lecturer in Example University from January 5, 2020 to present.',
      '',
      'I hereby certify that this curriculum vita is true and accurate.',
      'Rahima Khatun',
    ].join('\n'),
  );

  it('reads the name, contact details and address without making them a summary', () => {
    expect(profile.basics.name).toBe('RAHIMA KHATUN');
    expect(profile.basics.email).toBe('rahima@example.com');
    expect(profile.basics.phone).toBe('+880 1711-000000');
    expect(profile.basics.location).toBe('Dhaka-1205, Bangladesh');
    expect(profile.summary).toBe('');
  });

  it('turns "Label : value" rows into one education entry', () => {
    expect(section(profile, 'education')).toMatchObject([
      {
        title: 'B.Sc. in Computer Science and Engineering',
        org: 'University of Dhaka',
        end: '2019',
        description: 'CGPA: 3.70 out of 4.00',
      },
    ]);
  });

  it('sorts skills, personal skills and test scores, joining wrapped lines', () => {
    expect(section(profile, 'softSkills').map((entry) => entry.title)).toEqual([
      'Hard working and sincere',
      'Good presentation skills',
    ]);
    expect(section(profile, 'skills')).toMatchObject([
      { title: 'Programming', description: 'C, Python, Java' },
      { title: 'Software', description: 'MATLAB, Proteus, MS Word, MS Excel, MS Power point' },
    ]);
    expect(section(profile, 'testScores')).toMatchObject([
      { title: 'IELTS', description: 'Band Score 7.5 (L=8.0, R=7.5, W=6.5, S=7.0)' },
    ]);
  });

  it('keeps projects, a wrapped thesis title and numbered publications whole', () => {
    expect(section(profile, 'projects').map((entry) => entry.title)).toEqual([
      'Smart Irrigation System using Arduino',
      'Bangla Handwriting Recognition',
    ]);
    expect(section(profile, 'thesis')[0].title).toBe(
      'Deep Learning Based Detection of Rice Leaf Diseases in Bangladesh Using Transfer Learning and Data Augmentation',
    );
    const publications = section(profile, 'publications').map((entry) => entry.title);
    expect(publications).toHaveLength(2);
    expect(publications[0]).toContain('Journal of Applied Research. 2020; 4(2):11');
  });

  it('reads "role in organisation from … to present", keeps research interests and drops the declaration', () => {
    expect(section(profile, 'experience')).toMatchObject([
      { title: 'Lecturer', org: 'Example University', start: 'Jan 2020', end: 'Present' },
    ]);
    const interests = profile.sections.find((item) => item.title === 'Research Interest');
    expect(interests?.entries[0].description).toBe(
      'Machine learning, Computer vision, Agriculture technology.',
    );
    expect(JSON.stringify(profile)).not.toContain('hereby certify');
    expect(profile.basics.headline).toBe('Lecturer, Example University');
  });

  it('lists sections in the order the CV had them', () => {
    expect(profile.sections.slice(0, 4).map((item) => item.type)).toEqual([
      'education',
      'softSkills',
      'skills',
      'testScores',
    ]);
  });
});

describe('reading a modern one-page CV', () => {
  const profile = parseCvText(
    [
      'Karim Hossain',
      'Junior Data Analyst',
      'Dhaka, Bangladesh | karim@example.com | +8801811000000 | linkedin.com/in/karim',
      '',
      'SUMMARY',
      'Analyst with two years of experience turning sales data into clear reports.',
      '',
      'WORK EXPERIENCE',
      'Data Analyst at Grameen Retail',
      'Jan 2022 – Present',
      '- Built weekly sales dashboards used by 40 managers.',
      '- Automated data cleaning, saving 6 hours a week.',
      '',
      'Intern, BRAC Bank',
      'Jun 2021 - Dec 2021',
      '- Prepared monthly reports.',
      '',
      'EDUCATION',
      'BSc in Statistics, University of Rajshahi, 2017–2021',
      '',
      'SKILLS',
      'Excel, SQL, Power BI, Python',
      '',
      'REFERENCES',
      'Dr. Ayesha Rahman',
      'Professor, University of Rajshahi',
      'ayesha@example.com',
    ].join('\n'),
  );

  it('reads the header line by line', () => {
    expect(profile.basics.name).toBe('Karim Hossain');
    expect(profile.basics.headline).toBe('Junior Data Analyst');
    expect(profile.basics.linkedin).toBe('linkedin.com/in/karim');
    expect(profile.summary).toBe(
      'Analyst with two years of experience turning sales data into clear reports.',
    );
  });

  it('reads jobs with dates on their own line and bullets', () => {
    expect(section(profile, 'experience')).toMatchObject([
      {
        title: 'Data Analyst',
        org: 'Grameen Retail',
        start: 'Jan 2022',
        end: 'Present',
        bullets: [
          'Built weekly sales dashboards used by 40 managers.',
          'Automated data cleaning, saving 6 hours a week.',
        ],
      },
      {
        title: 'Intern',
        org: 'BRAC Bank',
        start: 'Jun 2021',
        end: 'Dec 2021',
        bullets: ['Prepared monthly reports.'],
      },
    ]);
  });

  it('reads a one-line degree, a skills line and a reference block', () => {
    expect(section(profile, 'education')).toMatchObject([
      { title: 'BSc in Statistics', org: 'University of Rajshahi', start: '2017', end: '2021' },
    ]);
    expect(section(profile, 'skills')[0].title).toBe('Excel, SQL, Power BI, Python');
    expect(section(profile, 'references')).toMatchObject([
      { title: 'Dr. Ayesha Rahman', org: 'Professor, University of Rajshahi, ayesha@example.com' },
    ]);
  });
});

describe('rebuilding PDF lines', () => {
  const piece = (text: string, x: number, y: number, width = text.length * 5) => ({
    text,
    x,
    y,
    width,
    height: 10,
  });

  it('reads text in page order even when the PDF stores headings last', () => {
    const text = pdfPageText(
      [
        piece('• First project', 60, 700),
        piece('• Second project', 60, 686),
        piece('Projects:', 50, 720),
        piece('Name Surname', 50, 780),
      ],
      600,
    );
    expect(text.split('\n').filter(Boolean)).toEqual([
      'Name Surname',
      'Projects:',
      '• First project',
      '• Second project',
    ]);
  });

  it('joins pieces on one line and reads a sidebar column on its own', () => {
    const pieces = [];
    for (let row = 0; row < 12; row += 1) {
      pieces.push(piece(`Side ${row}`, 30, 760 - row * 14, 80));
      pieces.push(
        piece(`Main ${row} starts`, 250, 760 - row * 14, 70),
        piece('and ends', 325, 760 - row * 14, 40),
      );
    }
    const lines = pdfPageText(pieces, 600).split('\n').filter(Boolean);
    expect(lines[0]).toBe('Side 0');
    expect(lines[11]).toBe('Side 11');
    expect(lines[12]).toBe('Main 0 starts and ends');
  });
});
