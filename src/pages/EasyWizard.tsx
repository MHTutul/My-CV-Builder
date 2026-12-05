import { RichTextField } from '../components/RichText';
import { t, uiLanguage } from '../i18n';
import { useState } from 'react';
import { createSection, emptyEntry, JOB_PACKS, JOB_PACKS_BN } from '../data';
import type { Profile } from '../types';

export function EasyWizard({
  profile,
  step,
  setStep,
  selectedRole,
  setSelectedRole,
  updateBasics,
  updateSummary,
  updateProfile,
  onAddPack,
  onFinish,
  listen,
  startVoice,
}: {
  profile: Profile;
  step: number;
  setStep: (step: number) => void;
  selectedRole: string;
  setSelectedRole: (role: string) => void;
  updateBasics: (key: keyof Profile['basics'], value: string) => void;
  updateSummary: (value: string) => void;
  updateProfile: (updater: (profile: Profile) => Profile) => void;
  onAddPack: (id: string, skills: string[], duties: string[]) => void;
  onFinish: () => void;
  listen: (text: string) => void;
  startVoice: (onText: (value: string) => void) => void;
}) {
  const [hasInformalExperience, setHasInformalExperience] = useState<boolean | null>(null);
  const [education, setEducation] = useState('');
  const [informalText, setInformalText] = useState('');
  // Starter-pack suggestions the user has confirmed are true for them. Nothing unticked is added.
  const [pickedSkills, setPickedSkills] = useState<string[]>([]);
  const [pickedDuties, setPickedDuties] = useState<string[]>([]);
  const pack = JOB_PACKS.find((item) => item.id === selectedRole);
  const toggle = (list: string[], set: (next: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  const steps = [
    { title: 'What should we call you?', desc: 'Use the name you want employers to see.' },
    { title: 'How can employers contact you?', desc: 'An email address is enough to get started.' },
    { title: 'What kind of work do you do?', desc: 'Choose the closest match. You can change it later.' },
    {
      title: 'Have you studied or trained?',
      desc: 'School, college, university or a training course all count.',
    },
    {
      title: 'Have you helped, taught or volunteered?',
      desc: 'Life experience can show responsibility and useful skills.',
    },
    { title: 'Add a short introduction', desc: 'Tell us what you are good at or what work you want.' },
  ];
  const current = steps[Math.min(step, steps.length - 1)];
  const roleGroups = [...new Set(JOB_PACKS.map((pack) => pack.group))];
  // In Bangla the role names are shown in Bangla, and each suggestion shows its Bangla meaning
  // under the English text that goes into the CV (the CV's own language is not changed).
  const bangla = uiLanguage() === 'bn';
  const bn = (packId: string | undefined) => (bangla && packId ? JOB_PACKS_BN[packId] : undefined);
  const groupLabel = (group: string) =>
    bn(JOB_PACKS.find((item) => item.group === group)?.id)?.group ?? group;
  const next = () => {
    if (step === 2 && selectedRole) onAddPack(selectedRole, pickedSkills, pickedDuties);
    if (step === 3 && education.trim())
      updateProfile((previous) => {
        const sections = [...previous.sections];
        let section = sections.find((item) => item.type === 'education');
        if (!section) {
          section = createSection('education', 'Education');
          sections.push(section);
        }
        const exists = section.entries.some((entry) => entry.title === education.trim());
        if (!exists)
          section = {
            ...section,
            entries: [
              ...section.entries,
              { ...emptyEntry(), title: education.trim(), org: '', relevance: 'always' },
            ],
          };
        return { ...previous, sections: sections.map((item) => (item.id === section!.id ? section! : item)) };
      });
    // Only what the user wrote themselves; replaces the entry from an earlier pass through this step.
    if (step === 4)
      updateProfile((previous) => {
        const text = hasInformalExperience ? informalText.trim() : '';
        let sections = previous.sections.map((item) => ({
          ...item,
          entries: item.entries.filter((entry) => !entry.tags.includes('easy-informal')),
        }));
        if (!text) return { ...previous, sections };
        let section = sections.find((item) => item.type === 'leadership');
        if (!section) {
          section = createSection('leadership', 'Leadership & Activities');
          sections = [...sections, section];
        }
        const entry = {
          ...emptyEntry(),
          title: 'Activities & responsibilities',
          description: text,
          tags: ['easy-informal'],
          relevance: 'always' as const,
        };
        return {
          ...previous,
          sections: sections.map((item) =>
            item.id === section!.id ? { ...item, entries: [...item.entries, entry] } : item,
          ),
        };
      });
    if (step >= steps.length - 1) onFinish();
    else setStep(step + 1);
  };
  return (
    <div className="easy-wizard no-print">
      <div className="easy-progress">
        <div>
          <span>{t('YOUR CV, STEP BY STEP')}</span>
          <strong>
            {step + 1} of {steps.length}
          </strong>
        </div>
        <div className="progress-track">
          <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="easy-question-card">
        <div className="easy-question-icon">{String(step + 1).padStart(2, '0')}</div>
        <div className="easy-question-head">
          <h2>{t(current.title)}</h2>
          <p>{t(current.desc)}</p>
          <button className="text-button" onClick={() => listen(`${t(current.title)}. ${t(current.desc)}`)}>
            {t('Listen to question')}
          </button>
        </div>
        {step === 0 && (
          <div className="easy-answer">
            <label className="form-field">
              <span>{t('Your full name')}</span>
              <input
                className="text-input easy-input"
                autoFocus
                value={profile.basics.name}
                onChange={(event) => updateBasics('name', event.target.value)}
                placeholder={t('Type your name')}
              />
            </label>
            <button
              className="voice-button"
              onClick={() => startVoice((value) => updateBasics('name', value))}
            >
              {t('Speak instead')}
            </button>
          </div>
        )}
        {step === 1 && (
          <div className="easy-answer">
            <label className="form-field">
              <span>{t('Email address')}</span>
              <input
                className="text-input easy-input"
                type="email"
                value={profile.basics.email}
                onChange={(event) => updateBasics('email', event.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <label className="form-field">
              <span>{t('Phone (optional)')}</span>
              <input
                className="text-input easy-input"
                value={profile.basics.phone}
                onChange={(event) => updateBasics('phone', event.target.value)}
                placeholder="+880..."
              />
            </label>
          </div>
        )}
        {step === 2 && (
          <div className="easy-answer">
            <div className="role-groups">
              {roleGroups.map((group) => (
                <div key={group}>
                  <h3>{groupLabel(group)}</h3>
                  <div className="job-pack-grid">
                    {JOB_PACKS.filter((pack) => pack.group === group).map((pack) => (
                      <button
                        key={pack.id}
                        className={selectedRole === pack.id ? 'job-pack selected' : 'job-pack'}
                        onClick={() => {
                          if (pack.id !== selectedRole) {
                            setPickedSkills([]);
                            setPickedDuties([]);
                          }
                          setSelectedRole(pack.id);
                        }}
                      >
                        <span className="job-pack-icon">
                          {(bn(pack.id)?.title ?? pack.title).slice(0, 1)}
                        </span>
                        <strong>{bn(pack.id)?.title ?? pack.title}</strong>
                        {selectedRole === pack.id && <i>{t('Selected')}</i>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {pack && (
              <div className="pack-verify">
                <h3>{t('Which of these are true for you?')}</h3>
                <p>
                  {t(
                    'Tick only what you can honestly talk about in an interview. Nothing unticked is added.',
                  )}
                </p>
                <div className="pack-verify-grid">
                  <fieldset>
                    <legend>{t('Skills')}</legend>
                    {pack.skills.map((skill, index) => (
                      <label key={skill} className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={pickedSkills.includes(skill)}
                          onChange={() => toggle(pickedSkills, setPickedSkills, skill)}
                        />{' '}
                        <span>
                          {skill}
                          {bn(pack.id)?.skills[index] && <small>{bn(pack.id)?.skills[index]}</small>}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  <fieldset>
                    <legend>{t('Things I have done')}</legend>
                    {pack.duties.map((duty, index) => (
                      <label key={duty} className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={pickedDuties.includes(duty)}
                          onChange={() => toggle(pickedDuties, setPickedDuties, duty)}
                        />{' '}
                        <span>
                          {duty}
                          {bn(pack.id)?.duties[index] && <small>{bn(pack.id)?.duties[index]}</small>}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                </div>
                <p className="easy-caution">
                  {pickedSkills.length + pickedDuties.length} {t('selected.')}{' '}
                  {t('These are suggestions, not claims: your CV should only say what is true.')}
                </p>
              </div>
            )}
          </div>
        )}
        {step === 3 && (
          <div className="easy-answer">
            <label className="form-field">
              <span>{t('School, college, degree or training')}</span>
              <input
                className="text-input easy-input"
                value={education}
                onChange={(event) => setEducation(event.target.value)}
                placeholder={t('e.g. HSC, Dhaka College')}
              />
            </label>
            <div className="form-field">
              <span>{t('Anything else you want us to know?')}</span>
              <RichTextField
                label={t('Anything else you want us to know?')}
                rows={3}
                value={profile.summary}
                onChange={updateSummary}
                placeholder={t('Optional: subjects, skills or goals')}
              />
            </div>
          </div>
        )}
        {step === 4 && (
          <div className="easy-answer">
            <div className="yes-no-grid">
              <button
                className={hasInformalExperience === true ? 'yes-no-card selected' : 'yes-no-card'}
                onClick={() => setHasInformalExperience(true)}
              >
                <span>{t('Yes')}</span>
                <strong>{t('I have helped, taught, cared for someone or joined an activity.')}</strong>
              </button>
              <button
                className={hasInformalExperience === false ? 'yes-no-card selected' : 'yes-no-card'}
                onClick={() => setHasInformalExperience(false)}
              >
                <span>{t('Not yet')}</span>
                <strong>{t("Let's focus on my education, skills and training.")}</strong>
              </button>
            </div>
            {hasInformalExperience && (
              <label className="form-field top-gap">
                <span>{t('What did you do? Write it in your own words.')}</span>
                <textarea
                  className="text-area"
                  rows={3}
                  value={informalText}
                  onChange={(event) => setInformalText(event.target.value)}
                  placeholder="e.g. Taught maths to two younger students for a year; helped run the department's cultural week."
                />
              </label>
            )}
          </div>
        )}
        {step === 5 && (
          <div className="easy-answer">
            <div className="form-field">
              <span>{t('Tell us about yourself')}</span>
              <RichTextField
                className="easy-summary"
                label={t('Tell us about yourself')}
                rows={5}
                value={profile.summary}
                onChange={updateSummary}
                placeholder={t('I am reliable, enjoy learning and want to work in...')}
              />
            </div>
            <button
              className="voice-button"
              onClick={() =>
                startVoice((value) =>
                  updateSummary(`${profile.summary}${profile.summary ? ' ' : ''}${value}`),
                )
              }
            >
              {t('Speak instead')}
            </button>
            <div className="easy-finish-note">
              <strong>{t('Almost there.')}</strong>
              <span>{t('Next, review your CV and correct anything that is not accurate.')}</span>
            </div>
          </div>
        )}
        <div className="easy-navigation">
          <button
            className="button button-light easy-nav-button"
            disabled={step === 0}
            onClick={() => setStep(step - 1)}
          >
            {t('Back')}
          </button>
          <button className="button button-primary easy-nav-button" onClick={next}>
            {t(step === steps.length - 1 ? 'Get my CV' : 'Continue')} <span>-&gt;</span>
          </button>
          <button className="text-button skip-button" onClick={onFinish}>
            {t('Skip to preview')}
          </button>
        </div>
      </div>
    </div>
  );
}
