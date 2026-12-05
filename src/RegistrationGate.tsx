import logoUrl from './assets/logo.png';
import { useEffect, useState, type ReactNode } from 'react';
import { setUiLanguage, t, uiLanguage } from './i18n';
import { isValidEmail, keepSendingRegistration, loadRegistration, register } from './registration';

/** Asks for an email address the first time the app opens on a device, then gets out of the way. */
export function RegistrationGate({ children }: { children: ReactNode }) {
  const [registered, setRegistered] = useState(() => loadRegistration() !== null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [, redraw] = useState(0);

  useEffect(() => {
    if (registered) keepSendingRegistration();
  }, [registered]);

  if (registered) return <>{children}</>;

  return (
    <div className="startup-screen access-screen">
      <div className="panel-card">
        <div className="access-brand">
          <img className="brand-mark" src={logoUrl} alt="" />
          <strong>CV Builder</strong>
          <button
            className="text-button"
            onClick={() => {
              setUiLanguage(uiLanguage() === 'bn' ? 'en' : 'bn');
              redraw((count) => count + 1);
            }}
          >
            {uiLanguage() === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>
        <h1>{t('Welcome to CV Builder')}</h1>
        <p>{t('Enter your email address to start. You only do this once on this device.')}</p>
        <form
          className="access-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!isValidEmail(email)) {
              setError(t('Enter a valid email address, such as name@example.com.'));
              return;
            }
            if (!agreed) {
              setError(t('Please tick the box to continue.'));
              return;
            }
            register(email);
            setRegistered(true);
          }}
        >
          <label className="form-field">
            <span>{t('Email address')}</span>
            <input
              className="text-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus
              value={email}
              placeholder="name@example.com"
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
            />
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => {
                setAgreed(event.target.checked);
                setError('');
              }}
            />
            <span>
              {t(
                'I agree that this email address is sent once to the CV Builder team, who keep a private list of the people using the app.',
              )}
            </span>
          </label>
          {error && (
            <p className="tool-warning" role="alert">
              {error}
            </p>
          )}
          <button className="button button-primary" type="submit">
            {t('Start')}
          </button>
        </form>
        <p className="mini-help">
          {t(
            'Your CVs and personal details stay on this device. Only the email address is sent, when you are online; the app works offline too.',
          )}
        </p>
      </div>
    </div>
  );
}
