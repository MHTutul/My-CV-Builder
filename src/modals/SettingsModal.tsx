import { useState } from 'react';
import { t } from '../i18n';
import { isSent, isValidEmail, loadRegistration, register, sendRegistration } from '../registration';
import type { Level } from '../appTypes';

export function SettingsModal({
  storageLabel,
  onOpenLibrary,
  onClose,
  level,
  setLevel,
  onExport,
  onOpen,
  onReset,
  onClear,
  onShowTips,
  onInstallFromFile,
  onCheckForUpdates,
  appVersion,
}: {
  storageLabel: string;
  onOpenLibrary: () => void;
  onClose: () => void;
  level: Level;
  setLevel: (level: Level) => void;
  onExport: () => void;
  onOpen: () => void;
  onReset: () => void;
  onClear: () => void;
  onShowTips: () => void;
  /** Windows app only. */
  onInstallFromFile?: () => void;
  onCheckForUpdates?: () => void;
  appVersion?: string;
}) {
  return (
    <div
      className="modal-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-head">
          <div>
            <span className="eyebrow">{t('PREFERENCES')}</span>
            <h2 id="settings-title">{t('Settings & data')}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t('Close settings')}>
            x
          </button>
        </div>
        <div className="settings-section">
          <h3>{t('How do you want to work?')}</h3>
          <div className="settings-levels">
            {(['easy', 'standard', 'pro'] as Level[]).map((item) => (
              <button key={item} className={level === item ? 'selected' : ''} onClick={() => setLevel(item)}>
                <strong>{t(item === 'easy' ? 'Easy' : item === 'standard' ? 'Standard' : 'Pro')}</strong>
                <span>
                  {t(
                    item === 'easy'
                      ? 'One question at a time'
                      : item === 'standard'
                        ? 'Guided forms and preview'
                        : 'Full editor and designer',
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="settings-section">
          <h3>{t('Where your CVs are saved')}</h3>
          <p>
            {t('Your people and CVs are saved in')} {storageLabel}.{' '}
            {t(
              'Choose a folder, see each person’s saved details, or add people under People & data. Download a backup to move everything to another device.',
            )}
          </p>
          <div className="settings-actions">
            <button className="button button-primary" onClick={onOpenLibrary}>
              {t('People & data')}
            </button>
            <button className="button button-light" onClick={onExport}>
              {t('Download backup')}
            </button>
            <button className="button button-light" onClick={onOpen}>
              {t('Open backup / CV file')}
            </button>
          </div>
        </div>
        {onInstallFromFile && (
          <div className="settings-section">
            <h3>{t('App version and updates')}</h3>
            <p>
              {t('Installed version')}: <strong>{appVersion}</strong>.{' '}
              {t(
                'New versions install themselves when you are online. If you downloaded an installer (CV-Studio-Setup-….exe), install it here. Your CVs and settings are kept.',
              )}
            </p>
            <div className="settings-actions">
              <button className="button button-primary" onClick={onInstallFromFile}>
                {t('Install update from file…')}
              </button>
              {onCheckForUpdates && (
                <button className="button button-light" onClick={onCheckForUpdates}>
                  {t('Check for updates')}
                </button>
              )}
            </div>
          </div>
        )}
        <div className="settings-section">
          <h3>{t('Tips and help')}</h3>
          <p>{t('Short tips explain each page the first time you open it.')}</p>
          <div className="settings-actions">
            <button className="button button-light" onClick={onShowTips}>
              {t('Show tips again')}
            </button>
          </div>
        </div>
        <RegistrationSettings />
        <div className="settings-section">
          <h3>{t('Start over')}</h3>
          <p>{t('Clear the open person’s details, or delete everything in the CV library.')}</p>
          <div className="settings-actions">
            <button className="button button-light" onClick={onReset}>
              {t('Clear this person’s details')}
            </button>
            <button className="button button-danger" onClick={onClear}>
              {t('Delete everything')}
            </button>
          </div>
        </div>
        <div className="modal-foot">
          <span>{t('CV Studio does not upload your CV.')}</span>
          <button className="button button-light" onClick={onClose}>
            {t('Done')}
          </button>
        </div>
      </section>
    </div>
  );
}

/** The email given when the app was first opened, with a way to correct it. */
function RegistrationSettings() {
  const [registration, setRegistration] = useState(loadRegistration);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(registration?.email ?? '');
  const [error, setError] = useState('');
  if (!registration) return null;
  const save = () => {
    if (!isValidEmail(email)) {
      setError(t('Enter a valid email address, such as name@example.com.'));
      return;
    }
    register(email);
    setRegistration(loadRegistration());
    setEditing(false);
    void sendRegistration().then(() => setRegistration(loadRegistration()));
  };
  return (
    <div className="settings-section">
      <h3>{t('Your email')}</h3>
      {editing ? (
        <form
          className="access-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <input
            className="text-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            aria-label={t('Email address')}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
            }}
          />
          {error && (
            <p className="tool-warning" role="alert">
              {error}
            </p>
          )}
          <div className="settings-actions">
            <button className="button button-primary" type="submit">
              {t('Save')}
            </button>
            <button
              className="button button-light"
              type="button"
              onClick={() => {
                setEditing(false);
                setEmail(registration.email);
                setError('');
              }}
            >
              {t('Cancel')}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p>
            <strong>{registration.email}</strong>
            {' · '}
            {isSent(registration)
              ? t('Registered')
              : t('Waiting to be sent; it is sent automatically when you are online.')}
          </p>
          <div className="settings-actions">
            <button className="button button-light" onClick={() => setEditing(true)}>
              {t('Change email')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
