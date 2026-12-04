import Icon from '../Icon';
import { t } from '../i18n';
import { useState } from 'react';
import { makeId } from '../data';
import type { AppState, Application } from '../types';
import { Field } from '../components/Field';
import { listCvs, listPeople, personLabel } from '../library/model';
import { markSubmitted } from '../state';

export function ApplicationsPage({
  state,
  setState,
  onSelectDoc,
  loadPerson,
  onOpenSnapshot,
}: {
  state: AppState;
  setState: (updater: (previous: AppState) => AppState) => void;
  onSelectDoc: (id: string) => void;
  loadPerson: (personId: string) => Promise<boolean>;
  /** Opens the frozen copy that was sent, as a new CV. */
  onOpenSnapshot: (application: Application) => void;
}) {
  const cvs = listCvs(state);
  const people = listPeople(state);
  const cvLabel = (cvId?: string) => {
    const cv = cvs.find((item) => item.id === cvId);
    if (!cv) return '';
    return people.length > 1
      ? `${personLabel(people.find((item) => item.id === cv.personId))}: ${cv.name}`
      : cv.name;
  };
  /** Freezes the CV this application was sent with (reading its person's files first if needed). */
  const freezeSent = async (applicationId: string, cvId?: string) => {
    const personId = cvs.find((item) => item.id === cvId)?.personId;
    if (!personId || !(await loadPerson(personId))) return;
    setState((previous) => markSubmitted(previous, applicationId));
  };
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState({
    organization: '',
    role: '',
    deadline: '',
    status: 'planned' as Application['status'],
    notes: '',
    cvId: state.activeDocId,
  });
  const addApplication = () => {
    if (!draft.organization.trim() || !draft.role.trim()) return;
    const application: Application = { id: makeId(), ...draft };
    setState((previous) => ({ ...previous, applications: [application, ...previous.applications] }));
    if (application.status !== 'planned') void freezeSent(application.id, application.cvId);
    setDraft({
      organization: '',
      role: '',
      deadline: '',
      status: 'planned',
      notes: '',
      cvId: state.activeDocId,
    });
    setShowForm(false);
  };
  const statusLabel: Record<Application['status'], string> = {
    planned: 'Planned',
    applied: 'Applied',
    interview: 'Interview',
    offer: 'Offer',
    rejected: 'Not selected',
  };
  return (
    <div className="workspace-page applications-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t('KEEP YOUR SEARCH ORGANISED')}</div>
          <h1>{t('Application tracker')}</h1>
          <p>{t('Keep roles, deadlines and the CV version you sent in one place.')}</p>
        </div>
        <button
          className="button button-primary"
          data-tour="add-application"
          onClick={() => setShowForm(!showForm)}
        >
          {t('+ Add application')}
        </button>
      </div>
      <div className="application-stats">
        <div className="stat-card">
          <span>{t('Planned')}</span>
          <strong>{state.applications.filter((item) => item.status === 'planned').length}</strong>
        </div>
        <div className="stat-card">
          <span>{t('Applied')}</span>
          <strong>{state.applications.filter((item) => item.status === 'applied').length}</strong>
        </div>
        <div className="stat-card">
          <span>{t('Interviews')}</span>
          <strong>{state.applications.filter((item) => item.status === 'interview').length}</strong>
        </div>
        <div className="stat-card">
          <span>{t('Offers')}</span>
          <strong>{state.applications.filter((item) => item.status === 'offer').length}</strong>
        </div>
      </div>
      {showForm && (
        <div className="panel-card application-form">
          <div className="panel-title-row">
            <div>
              <h2>{t('New application')}</h2>
              <p>{t('Track one job, internship or scholarship.')}</p>
            </div>
            <button className="icon-button" onClick={() => setShowForm(false)}>
              x
            </button>
          </div>
          <div className="field-grid">
            <Field
              label={t('Organisation')}
              value={draft.organization}
              onChange={(value) => setDraft({ ...draft, organization: value })}
              placeholder={t('Company / university')}
              required
            />
            <Field
              label={t('Role / programme')}
              value={draft.role}
              onChange={(value) => setDraft({ ...draft, role: value })}
              placeholder={t('Software intern / scholarship')}
              required
            />
            <Field
              label={t('Deadline')}
              value={draft.deadline}
              onChange={(value) => setDraft({ ...draft, deadline: value })}
              type="date"
            />
            <label className="select-field">
              <span>{t('Status')}</span>
              <select
                value={draft.status}
                onChange={(event) =>
                  setDraft({ ...draft, status: event.target.value as Application['status'] })
                }
              >
                {Object.entries(statusLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>{t('CV version')}</span>
              <select
                value={draft.cvId}
                onChange={(event) => setDraft({ ...draft, cvId: event.target.value })}
              >
                {cvs.map((cv) => (
                  <option key={cv.id} value={cv.id}>
                    {cvLabel(cv.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>{t('Notes')}</span>
              <input
                className="text-input"
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                placeholder={t('Contact, follow-up, requirements')}
              />
            </label>
          </div>
          <div className="form-actions">
            <button className="button button-light" onClick={() => setShowForm(false)}>
              {t('Cancel')}
            </button>
            <button className="button button-primary" onClick={addApplication}>
              {t('Save application')}
            </button>
          </div>
        </div>
      )}
      <div className="panel-card application-list-card">
        <div className="panel-title-row">
          <div>
            <h2>{t('Your applications')}</h2>
            <p>{state.applications.length} tracked opportunities</p>
          </div>
        </div>
        {state.applications.length ? (
          <div className="application-list">
            {state.applications.map((item) => (
              <div className="application-row" key={item.id}>
                <div className="application-company-mark">{item.organization.slice(0, 1).toUpperCase()}</div>
                <div className="application-main">
                  <strong>{item.role}</strong>
                  <span>{item.organization}</span>
                  <small>
                    {item.deadline
                      ? `Deadline: ${new Date(`${item.deadline}T00:00:00`).toLocaleDateString()}`
                      : 'No deadline set'}
                    {item.notes ? ` / ${item.notes}` : ''}
                  </small>
                  {item.submittedSnapshotId ? (
                    <small className="sent-copy">
                      Sent version saved{' '}
                      {item.submittedAt ? new Date(item.submittedAt).toLocaleDateString() : ''} ·{' '}
                      <button className="text-button" onClick={() => onOpenSnapshot(item)}>
                        {t('Open what was sent')}
                      </button>
                    </small>
                  ) : item.cvId && cvLabel(item.cvId) ? (
                    <small className="sent-copy">
                      CV: {cvLabel(item.cvId)} ·{' '}
                      <button
                        className="text-button"
                        onClick={() => void freezeSent(item.id, item.cvId)}
                        title={t('Keep an unchangeable copy of this CV exactly as it is now')}
                      >
                        {t('Save the version I sent')}
                      </button>
                    </small>
                  ) : null}
                </div>
                <select
                  className={`status-select status-${item.status}`}
                  value={item.status}
                  aria-label={`Status for ${item.organization}`}
                  onChange={(event) => {
                    const status = event.target.value as Application['status'];
                    setState((previous) => ({
                      ...previous,
                      applications: previous.applications.map((application) =>
                        application.id === item.id ? { ...application, status } : application,
                      ),
                    }));
                    // Once sent, keep the CV exactly as it was, whatever is edited later.
                    if (status !== 'planned' && !item.submittedSnapshotId)
                      void freezeSent(item.id, item.cvId);
                  }}
                >
                  {Object.entries(statusLabel).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button className="text-button" onClick={() => item.cvId && onSelectDoc(item.cvId)}>
                  {t('Open CV')}
                </button>
                <button
                  className="remove-entry"
                  onClick={() =>
                    setState((previous) => ({
                      ...previous,
                      applications: previous.applications.filter((application) => application.id !== item.id),
                      // The sent copy stays as an ordinary saved version.
                      versions: (previous.versions ?? []).map((version) =>
                        version.id === item.submittedSnapshotId
                          ? { ...version, submitted: undefined }
                          : version,
                      ),
                    }))
                  }
                  title={t('Remove application')}
                >
                  x
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Icon name="briefcase" size={22} />
            </div>
            <h3>{t('Your next opportunity starts here')}</h3>
            <p>{t('Track deadlines, application status and the CV version you used.')}</p>
            <button className="button button-primary" onClick={() => setShowForm(true)}>
              {t('Add your first application')}
            </button>
          </div>
        )}
      </div>
      <div className="application-privacy">
        {t(
          'Applications are saved on this computer with your CVs. When you mark an application as applied, the CV you sent is kept exactly as it was, even if you edit the CV later.',
        )}
      </div>
    </div>
  );
}
