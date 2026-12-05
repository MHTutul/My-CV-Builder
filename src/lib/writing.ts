import { withPlainText } from './richText';
import type { Profile } from '../types';

export function generateLetter(profile: Profile, organization: string, role: string): string {
  profile = withPlainText(profile);
  const name = profile.basics.name || '[Your name]';
  const roleName = role.trim() || '[Role / programme]';
  const orgName = organization.trim() || '[Organisation]';
  const relevant = profile.sections
    .filter((section) =>
      ['experience', 'projects', 'research', 'volunteer', 'leadership'].includes(section.type),
    )
    .flatMap((section) => section.entries)
    .filter((entry) => entry.title || entry.description || entry.bullets.length)
    .slice(0, 2);
  const evidence = relevant
    .map(
      (entry) =>
        `${entry.title || entry.org}${entry.org && entry.title ? ` at ${entry.org}` : ''}${entry.description ? `: ${entry.description}` : entry.bullets[0] ? `: ${entry.bullets[0]}` : ''}`,
    )
    .join('\n');
  return `Dear Hiring Committee,\n\nI am writing to apply for the ${roleName} opportunity at ${orgName}. ${profile.basics.headline ? `My background as ${profile.basics.headline.toLowerCase()} ` : 'My background '}has encouraged me to pursue work where I can contribute thoughtfully, keep learning, and deliver reliable results.\n\n${profile.summary || '[Add two or three sentences about your most relevant strengths and motivation.]'}\n\n${evidence || '[Add one specific example from your experience, project, study, or community work that matches this opportunity.]'}\n\nI would welcome the opportunity to discuss how my experience and goals align with your needs. Thank you for your time and consideration.\n\nSincerely,\n${name}${profile.basics.email ? `\n${profile.basics.email}` : ''}${profile.basics.phone ? `\n${profile.basics.phone}` : ''}`;
}

export function generateSop(profile: Profile, organization: string, role: string): string {
  profile = withPlainText(profile);
  const education = profile.sections
    .find((section) => section.type === 'education')
    ?.entries.find((entry) => entry.title || entry.org);
  const research = profile.sections
    .filter((section) => ['research', 'thesis', 'projects'].includes(section.type))
    .flatMap((section) => section.entries)
    .filter((entry) => entry.title || entry.description)
    .slice(0, 2);
  return `Statement of Purpose\n\nMy name is ${profile.basics.name || '[Your name]'}, and I am applying for ${role.trim() || '[programme / degree]'} at ${organization.trim() || '[institution]'}. My academic and professional interests have developed through my studies, practical experiences, and the questions I want to explore next.\n\nAcademic preparation\n${education ? `My background includes ${education.title || 'study'}${education.org ? ` at ${education.org}` : ''}${education.description ? `. ${education.description}` : '.'}` : '[Describe your academic preparation, relevant coursework, and progress.]'}\n\nExperience and interests\n${research.length ? research.map((entry) => `${entry.title || entry.org}${entry.description ? `: ${entry.description}` : ''}`).join('\n\n') : '[Describe a project, research question, work experience, or community activity that shaped your interests.]'}\n\nWhy this programme\n[Name specific modules, research groups, supervisors, facilities, or programme features and explain why they fit your goals. Avoid generic praise.]\n\nFuture goals and contribution\n${profile.summary || '[Explain what you hope to learn, what you plan to do after the programme, and how your experience could contribute to the community.]'}\n\nPlease revise this draft with accurate details, concrete examples, and the exact requirements of the institution before submitting.`;
}

export function buildCareerGapText(reason: string, start: string, end: string): string {
  const dates = [start.trim(), end.trim()].filter(Boolean).join('–');
  const period = dates ? ` (${dates})` : '';
  const safeReason: Record<string, string> = {
    study: `Professional development and study${period}: focused on learning, coursework, and preparing for the next stage of my career.`,
    caregiving: `Family caregiving${period}: managed family responsibilities while maintaining readiness to return to work.`,
    health: `Personal leave${period}: took time away for personal wellbeing and am now ready to focus on my next role.`,
    travel: `Planned personal leave${period}: used the time for personal growth and am ready to return to professional work.`,
    search: `Career transition${period}: focused on identifying a role aligned with my skills and long-term goals.`,
    other: `Planned career break${period}: used the period for personal priorities and preparation for my next professional step.`,
  };
  return safeReason[reason] || safeReason.other;
}
