import { withPlainText } from '../lib/richText';
import Icon from '../Icon';
import { t } from '../i18n';
import { useState } from 'react';
import { JOB_SITES, SCHOLARSHIPS } from '../data';
import type { Profile } from '../types';

export function scholarshipProfileFit(item: (typeof SCHOLARSHIPS)[number], profile: Profile): number {
  profile = withPlainText(profile);
  const allText = [
    profile.summary,
    profile.basics.headline,
    ...profile.sections.flatMap((section) => [
      section.title,
      ...section.entries.flatMap((entry) => [entry.title, entry.org, entry.description, ...entry.bullets]),
    ]),
  ]
    .join(' ')
    .toLowerCase();
  let score = 0;
  const education = profile.sections.find((section) => section.type === 'education')?.entries || [];
  if (education.some((entry) => entry.title || entry.org)) score += 25;
  const level = item.level.toLowerCase();
  if (level.includes('undergraduate') && /bachelor|bsc|undergraduate|college/.test(allText)) score += 25;
  else if (
    (level.includes('master') || level.includes('graduate')) &&
    /master|msc|mba|graduate|postgraduate/.test(allText)
  )
    score += 25;
  else if (
    (level.includes('phd') || level.includes('research')) &&
    /phd|doctoral|research|thesis|publication/.test(allText)
  )
    score += 25;
  else if (!level.includes('undergraduate') && !level.includes('master') && !level.includes('phd'))
    score += 10;
  if (
    profile.sections.some(
      (section) =>
        ['research', 'publications', 'thesis', 'conferences', 'grants'].includes(section.type) &&
        section.entries.length,
    )
  )
    score += 15;
  if (
    profile.sections.some(
      (section) => ['leadership', 'volunteer', 'activities'].includes(section.type) && section.entries.length,
    )
  )
    score += 10;
  if (
    profile.sections.some(
      (section) => ['languages', 'testScores'].includes(section.type) && section.entries.length,
    )
  )
    score += 10;
  if (profile.summary.trim().length > 80) score += 10;
  if (
    /engineering|computer|data|science|health|education|public policy|development|business/.test(allText) &&
    /development|science|technology|research|education/.test(`${item.name} ${item.level}`.toLowerCase())
  )
    score += 5;
  return Math.min(100, score);
}

export function ResourcesPage({
  tab,
  setTab,
  scholarshipFilter,
  setScholarshipFilter,
  jobFilter,
  setJobFilter,
  profile,
  onStart,
}: {
  tab: 'scholarships' | 'jobs';
  setTab: (tab: 'scholarships' | 'jobs') => void;
  scholarshipFilter: string;
  setScholarshipFilter: (value: string) => void;
  jobFilter: string;
  setJobFilter: (value: string) => void;
  profile: Profile;
  onStart: () => void;
}) {
  const [sortByFit, setSortByFit] = useState(false);
  const filteredScholarships = SCHOLARSHIPS.filter((item) =>
    `${item.name} ${item.country} ${item.level} ${item.funding}`
      .toLowerCase()
      .includes(scholarshipFilter.toLowerCase()),
  ).sort((a, b) => (sortByFit ? scholarshipProfileFit(b, profile) - scholarshipProfileFit(a, profile) : 0));
  const filteredJobs = JOB_SITES.filter((item) =>
    `${item.name} ${item.region} ${item.type}`.toLowerCase().includes(jobFilter.toLowerCase()),
  );
  const profileHasEducation = profile.sections.some(
    (section) => section.type === 'education' && section.entries.length > 0,
  );
  return (
    <div className="workspace-page resources-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t('YOUR NEXT OPPORTUNITY')}</div>
          <h1>{t('Explore opportunities')}</h1>
          <p>Start with official scholarship pages and job directories. Always verify the latest details.</p>
        </div>
        <button className="button button-primary" onClick={onStart}>
          {t('Prepare my CV')}
        </button>
      </div>
      <div className="resource-tabs">
        <button className={tab === 'scholarships' ? 'active' : ''} onClick={() => setTab('scholarships')}>
          Scholarships <span>{SCHOLARSHIPS.length}</span>
        </button>
        <button className={tab === 'jobs' ? 'active' : ''} onClick={() => setTab('jobs')}>
          Jobs & internships <span>{JOB_SITES.length}</span>
        </button>
      </div>
      {tab === 'scholarships' ? (
        <>
          <div className="resource-intro">
            <div>
              <h2>{t('Scholarship directory')}</h2>
              <p>Well-known programmes for graduate study and international applicants.</p>
              <button className="text-button" onClick={() => setSortByFit(!sortByFit)}>
                {sortByFit ? 'Sort alphabetically' : 'Find scholarships that may fit my profile'}
              </button>
            </div>
            <input
              className="text-input resource-search"
              value={scholarshipFilter}
              onChange={(event) => setScholarshipFilter(event.target.value)}
              placeholder={t('Search name, country or level')}
            />
          </div>
          {sortByFit && (
            <p className="tool-warning">
              Profile-fit scores are simple local heuristics based on the information you entered. They are
              not eligibility checks or predictions of award success.
            </p>
          )}
          <div className="resource-grid">
            {filteredScholarships.map((item) => (
              <article className="resource-card" key={item.name}>
                <div className="resource-card-top">
                  <span className="resource-symbol">
                    <Icon name="compass" size={18} />
                  </span>
                  <span className="funding-label">{item.funding}</span>
                </div>
                <h3>{item.name}</h3>
                <div className="resource-meta">
                  <span>{item.country}</span>
                  <span>{item.level}</span>
                </div>
                {sortByFit && (
                  <div className="profile-fit-score">
                    <span>{t('Profile fit (rough)')}</span>
                    <strong>{scholarshipProfileFit(item, profile)}%</strong>
                  </div>
                )}
                <p className="resource-timing">
                  <strong>{t('Timing:')}</strong> {item.timing}
                </p>
                <a href={item.url} target="_blank" rel="noreferrer" className="resource-link">
                  Official website <span>-&gt;</span>
                </a>
              </article>
            ))}
          </div>
          <div className="resource-safety">
            <span>!</span>
            <div>
              <strong>{t('Check every deadline on the official page.')}</strong>
              <p>
                Scholarship dates and eligibility change. Never pay an agent to submit an application or
                guarantee an award.
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="resource-intro">
            <div>
              <h2>{t('Job and study directories')}</h2>
              <p>Start with trusted search portals, official organisations and programme catalogues.</p>
            </div>
            <input
              className="text-input resource-search"
              value={jobFilter}
              onChange={(event) => setJobFilter(event.target.value)}
              placeholder={t('Search region or category')}
            />
          </div>
          <div className="job-directory-grid">
            {filteredJobs.map((item) => (
              <article className="job-directory-card" key={item.name}>
                <div className="directory-letter">{item.name.slice(0, 1)}</div>
                <div>
                  <h3>{item.name}</h3>
                  <p>
                    {item.region} <span>/</span> {item.type}
                  </p>
                  <a href={item.url} target="_blank" rel="noreferrer">
                    Visit site -&gt;
                  </a>
                </div>
                <span className="external-arrow">↗</span>
              </article>
            ))}
          </div>
          <div className="resource-safety">
            <span>!</span>
            <div>
              <strong>{t('Watch for job scams.')}</strong>
              <p>
                Verify the employer's official domain. Do not pay for a job offer, interview or visa
                guarantee.
              </p>
            </div>
          </div>
        </>
      )}
      <div className="resource-bottom-note">
        <div>
          <strong>
            {profileHasEducation
              ? 'Your education section is ready to use.'
              : 'A good first step is to add your education.'}
          </strong>
          <p>
            {t(
              'Build a purpose-specific CV before applying so your strongest, most relevant information is easy to find.',
            )}
          </p>
        </div>
        <button className="button button-light" onClick={onStart}>
          {t('Work on my CV')}
        </button>
      </div>
    </div>
  );
}
