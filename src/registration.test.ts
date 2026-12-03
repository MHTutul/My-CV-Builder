import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSent, isValidEmail, loadRegistration, register, sendRegistration } from './registration';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

describe('first-run registration', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubEnv('VITE_INSTALL_RELAY_URL', 'https://relay.example/');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('checks email addresses', () => {
    expect(isValidEmail('student@just.edu.bd')).toBe(true);
    expect(isValidEmail(' someone@gmail.com ')).toBe(true);
    for (const bad of ['', 'name', 'a@b', 'a@b.', 'a b@c.com', '=x@y.com', 'a"b@c.com', 'a@b..com'])
      expect(isValidEmail(bad)).toBe(false);
  });

  it('stores one install id and keeps it when the email changes', () => {
    expect(loadRegistration()).toBeNull();
    const first = register(' Me@Example.com ');
    expect(first.email).toBe('me@example.com');
    const changed = register('other@example.com');
    expect(changed.installId).toBe(first.installId);
    expect(changed.registeredAt).toBe(first.registeredAt);
    expect(() => register('nope')).toThrow();
  });

  it('sends once, remembers it was sent and sends again after a change', async () => {
    register('me@example.com');
    const fetcher = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    expect(await sendRegistration(fetcher)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://relay.example/');
    expect(JSON.parse(String(init.body))).toMatchObject({ email: 'me@example.com' });
    expect(isSent(loadRegistration()!)).toBe(true);

    expect(await sendRegistration(fetcher)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);

    register('new@example.com');
    expect(isSent(loadRegistration()!)).toBe(false);
    expect(await sendRegistration(fetcher)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('keeps waiting when offline, on errors, or when no list is set up', async () => {
    register('me@example.com');
    const failing = vi.fn(async () => new Response('busy', { status: 502 }));
    expect(await sendRegistration(failing)).toBe(false);
    const throwing = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await sendRegistration(throwing)).toBe(false);
    expect(isSent(loadRegistration()!)).toBe(false);

    vi.stubEnv('VITE_INSTALL_RELAY_URL', '');
    const unused = vi.fn();
    expect(await sendRegistration(unused)).toBe(false);
    expect(unused).not.toHaveBeenCalled();
  });

  it('does not mark a changed email as sent by an older request', async () => {
    register('first@example.com');
    let finish: (response: Response) => void = () => {};
    const fetcher = vi.fn(() => new Promise<Response>((resolve) => (finish = resolve)));
    const pending = sendRegistration(fetcher);
    register('second@example.com');
    finish(new Response('{}', { status: 200 }));
    expect(await pending).toBe(false);
    expect(isSent(loadRegistration()!)).toBe(false);
  });

  it('ignores damaged saved data', () => {
    localStorage.setItem('cv-studio-registration', '{not json');
    expect(loadRegistration()).toBeNull();
    localStorage.setItem('cv-studio-registration', JSON.stringify({ email: 'bad' }));
    expect(loadRegistration()).toBeNull();
  });
});
