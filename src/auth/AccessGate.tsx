import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { setUiLanguage, t, uiLanguage } from '../i18n';
import { ALLOWED_DOMAIN, MAX_DEVICES, authEnabled, isAllowedEmail } from './config';
import {
  checkThisDevice,
  completeSignIn,
  isSignInLink,
  rememberedEmail,
  removeDevice,
  sendSignInLink,
  signOut,
  watchUser,
  type RegisteredDevice,
} from './service';

type Stage =
  | { name: 'starting' }
  | { name: 'signed-out'; error?: string }
  | { name: 'link-sent'; email: string; error?: string }
  | { name: 'confirm-email'; link: string; error?: string }
  | { name: 'checking'; user: User }
  | { name: 'limit'; user: User; devices: RegisteredDevice[]; nextRemoval?: Date; error?: string }
  | { name: 'not-allowed'; user: User }
  | { name: 'offline-expired'; user: User }
  | { name: 'ok'; user: User; devices: RegisteredDevice[]; nextRemoval?: Date; offline: boolean };

export interface Account {
  email: string;
  devices: RegisteredDevice[];
  nextRemoval?: Date;
  offline: boolean;
  remove: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AccountContext = createContext<Account | null>(null);

/** The signed-in account, or null when sign-in is turned off. */
export function useAccount(): Account | null {
  return useContext(AccountContext);
}

function Screen({ title, children }: { title: string; children: ReactNode }) {
  const [, redraw] = useState(0);
  return (
    <div className="startup-screen access-screen">
      <div className="panel-card">
        <div className="access-brand">
          <span className="brand-mark">CV</span>
          <strong>CV Studio</strong>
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
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

function DeviceList({
  devices,
  onRemove,
  busy,
}: {
  devices: RegisteredDevice[];
  onRemove?: (id: string) => void;
  busy?: boolean;
}) {
  return (
    <div className="saved-template-list">
      {devices.map((device) => (
        <div className="saved-template-row" key={device.id}>
          <div>
            <strong>
              {device.name}
              {device.thisDevice ? ` (${t('this device')})` : ''}
            </strong>
            <small>
              {[
                device.addedAt ? `${t('Added')} ${device.addedAt.toLocaleDateString()}` : '',
                device.lastSeen
                  ? `${t('Last used')} ${device.lastSeen.toLocaleDateString()}`
                  : t('Not used yet'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </div>
          {onRemove && !device.thisDevice && (
            <button
              className="button button-small button-light"
              disabled={busy}
              onClick={() => onRemove(device.id)}
            >
              {t('Remove')}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Lets the app open only for signed-in @just.edu.bd accounts on one of their two registered
 * devices. When sign-in is not configured, the app opens as before.
 */
export function AccessGate({ children }: { children: ReactNode }) {
  if (!authEnabled) return <>{children}</>;
  return <SignedInOnly>{children}</SignedInOnly>;
}

function SignedInOnly({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<Stage>({ name: 'starting' });
  const [email, setEmail] = useState(rememberedEmail());
  const [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async (user: User) => {
    setStage({ name: 'checking', user });
    const result = await checkThisDevice(user);
    if (result.status === 'ok')
      setStage({
        name: 'ok',
        user,
        devices: result.devices,
        nextRemoval: result.nextRemoval,
        offline: false,
      });
    else if (result.status === 'offline-ok') setStage({ name: 'ok', user, devices: [], offline: true });
    else if (result.status === 'limit')
      setStage({ name: 'limit', user, devices: result.devices, nextRemoval: result.nextRemoval });
    else if (result.status === 'not-allowed') setStage({ name: 'not-allowed', user });
    else setStage({ name: 'offline-expired', user });
  }, []);

  /** Finishes sign-in from a link (in the address bar or pasted), asking for the email if needed. */
  const finishLink = useCallback(async (link: string, address: string) => {
    setBusy(true);
    try {
      await completeSignIn(link, address);
      window.history.replaceState(null, '', `${window.location.origin}${window.location.pathname}`);
    } catch {
      setStage({
        name: 'confirm-email',
        link,
        error: t('This link did not work. It may have expired or been used already; ask for a new one.'),
      });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const here = window.location.href;
      if (await isSignInLink(here)) {
        const saved = rememberedEmail();
        if (saved) await finishLink(here, saved);
        else if (!cancelled) setStage({ name: 'confirm-email', link: here });
      }
      stop = await watchUser((user) => {
        if (cancelled) return;
        if (user) void check(user);
        else
          setStage((current) =>
            current.name === 'confirm-email' || current.name === 'link-sent'
              ? current
              : { name: 'signed-out' },
          );
      });
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [check, finishLink]);

  // Coming back online after the offline period ran out: try again by itself.
  useEffect(() => {
    if (stage.name !== 'offline-expired') return;
    const retry = () => void check(stage.user);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [stage, check]);

  const send = async () => {
    if (!isAllowedEmail(email)) {
      setStage({
        name: 'signed-out',
        error: `${t('Use your university email address ending in')} @${ALLOWED_DOMAIN}.`,
      });
      return;
    }
    setBusy(true);
    try {
      await sendSignInLink(email);
      setStage({ name: 'link-sent', email: email.trim().toLowerCase() });
    } catch {
      setStage({
        name: 'signed-out',
        error: t('The email could not be sent. Check your internet connection and try again.'),
      });
    } finally {
      setBusy(false);
    }
  };

  if (stage.name === 'ok') {
    const account: Account = {
      email: stage.user.email || '',
      devices: stage.devices,
      nextRemoval: stage.nextRemoval,
      offline: stage.offline,
      remove: async (id) => {
        await removeDevice(stage.user, id);
        await check(stage.user);
      },
      signOut: async () => {
        await signOut();
        setStage({ name: 'signed-out' });
      },
    };
    return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
  }

  if (stage.name === 'starting' || stage.name === 'checking')
    return <div className="lazy-loading">{t('Checking your account…')}</div>;

  if (stage.name === 'signed-out')
    return (
      <Screen title={t('Sign in with your university email')}>
        <p>
          {t(
            'CV Studio is for students and staff of the university. We email you a sign-in link; there is no password to remember.',
          )}
        </p>
        <form
          className="access-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label className="form-field">
            <span>{t('University email')}</span>
            <input
              className="text-input"
              type="email"
              autoComplete="email"
              value={email}
              placeholder={`name@${ALLOWED_DOMAIN}`}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          {stage.error && <p className="tool-warning">{stage.error}</p>}
          <button className="button button-primary" type="submit" disabled={busy}>
            {busy ? t('Sending…') : t('Email me a sign-in link')}
          </button>
        </form>
        <p className="mini-help">
          {t('Each account can be used on')} {MAX_DEVICES}{' '}
          {t(
            'devices. Your CVs stay on your own computer; only your email and your device list are stored online.',
          )}
        </p>
      </Screen>
    );

  if (stage.name === 'link-sent')
    return (
      <Screen title={t('Check your email')}>
        <p>
          {t('We sent a sign-in link to')} <strong>{stage.email}</strong>.{' '}
          {t('Open it on this device. It can take a minute; check the spam folder too.')}
        </p>
        <label className="form-field">
          <span>{t('Opened the email somewhere else? Paste the link here:')}</span>
          <input
            className="text-input"
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            placeholder="https://…"
          />
        </label>
        <div className="tool-button-row">
          <button
            className="button button-primary"
            disabled={!pasted.trim() || busy}
            onClick={() => void finishLink(pasted.trim(), stage.email)}
          >
            {t('Sign in with this link')}
          </button>
          <button className="button button-light" onClick={() => setStage({ name: 'signed-out' })}>
            {t('Use another email')}
          </button>
        </div>
      </Screen>
    );

  if (stage.name === 'confirm-email')
    return (
      <Screen title={t('Confirm your email')}>
        <p>{t('For your security, type the email address the link was sent to.')}</p>
        <label className="form-field">
          <span>{t('University email')}</span>
          <input
            className="text-input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {stage.error && <p className="tool-warning">{stage.error}</p>}
        <div className="tool-button-row">
          <button
            className="button button-primary"
            disabled={busy || !isAllowedEmail(email)}
            onClick={() => void finishLink(stage.link, email)}
          >
            {t('Sign in')}
          </button>
          <button className="button button-light" onClick={() => setStage({ name: 'signed-out' })}>
            {t('Ask for a new link')}
          </button>
        </div>
      </Screen>
    );

  if (stage.name === 'not-allowed')
    return (
      <Screen title={t('This account cannot use CV Studio')}>
        <p>
          {t('Only verified university email addresses ending in')} @{ALLOWED_DOMAIN} {t('can sign in.')}
        </p>
        <button
          className="button button-primary"
          onClick={() => void signOut().then(() => setStage({ name: 'signed-out' }))}
        >
          {t('Sign in with another email')}
        </button>
      </Screen>
    );

  if (stage.name === 'offline-expired')
    return (
      <Screen title={t('Connect to the internet once')}>
        <p>
          {t(
            'CV Studio works offline, but every 30 days it needs the internet once to confirm your account. It continues by itself when you are back online.',
          )}
        </p>
        <button className="button button-primary" onClick={() => void check(stage.user)}>
          {t('Try again')}
        </button>
      </Screen>
    );

  // Device limit reached.
  return (
    <Screen title={`${t('Already used on')} ${MAX_DEVICES} ${t('devices')}`}>
      <p>
        {t('Your account')} <strong>{stage.user.email}</strong>{' '}
        {t(
          'is registered on these devices. To use CV Studio here, remove one you no longer use. A device can be removed once every 7 days.',
        )}
      </p>
      <DeviceList
        devices={stage.devices}
        busy={busy}
        onRemove={(id) => {
          setBusy(true);
          void removeDevice(stage.user, id)
            .then(() => check(stage.user))
            .catch((error: unknown) =>
              setStage({
                ...stage,
                error:
                  error instanceof Error && stage.nextRemoval
                    ? `${t('A device can be removed only once every 7 days. Next possible on')} ${stage.nextRemoval.toLocaleDateString()}.`
                    : t('The device could not be removed. Try again.'),
              }),
            )
            .finally(() => setBusy(false));
        }}
      />
      {stage.error && <p className="tool-warning">{stage.error}</p>}
      <button
        className="button button-light"
        onClick={() => void signOut().then(() => setStage({ name: 'signed-out' }))}
      >
        {t('Sign out')}
      </button>
    </Screen>
  );
}

/** "Signed in as … / your devices" for the settings window. */
export function AccountPanel() {
  const account = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!account) return null;
  return (
    <div className="settings-section">
      <h3>{t('Your account')}</h3>
      <p>
        {t('Signed in as')} <strong>{account.email}</strong>.{' '}
        {account.offline ? t('Working offline; your account is checked again when you are online.') : ''}
      </p>
      {account.devices.length > 0 && (
        <DeviceList
          devices={account.devices}
          busy={busy}
          onRemove={(id) => {
            if (
              !window.confirm(
                t(
                  'Remove this device? It will need to sign in again, and another device can be removed only after 7 days.',
                ),
              )
            )
              return;
            setBusy(true);
            setError('');
            void account
              .remove(id)
              .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)))
              .finally(() => setBusy(false));
          }}
        />
      )}
      {error && <p className="tool-warning">{error}</p>}
      <div className="settings-actions">
        <button className="button button-light" onClick={() => void account.signOut()}>
          {t('Sign out')}
        </button>
      </div>
    </div>
  );
}
