import { describe, expect, it } from 'vitest';
// @ts-expect-error The relay is plain JavaScript so it can be pasted into the Cloudflare dashboard.
import relay, { addToList, cell, emailsIn, isValidEmail } from './install-relay.js';
import { isValidEmail as appIsValidEmail } from '../src/registration';

const env = {
  GITHUB_TOKEN: 'token',
  LIST_REPO: 'owner/list',
  ALLOWED_ORIGIN: 'https://owner.github.io, app://cv-studio',
};

/** A fake GitHub contents API holding one file. */
function fakeGitHub(initial?: string, conflicts = 0) {
  const state = { csv: initial, sha: initial ? 'sha-1' : undefined, puts: 0, conflicts };
  const fetcher = async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      const body = JSON.parse(String(init.body));
      if (state.conflicts > 0) {
        state.conflicts -= 1;
        state.sha = `${state.sha}-changed`;
        return new Response('{}', { status: 409 });
      }
      if (body.sha !== state.sha) return new Response('{}', { status: 409 });
      state.puts += 1;
      state.csv = Buffer.from(body.content, 'base64').toString('utf8');
      state.sha = `sha-${state.puts + 1}`;
      return new Response('{}', { status: 200 });
    }
    if (state.csv === undefined) return new Response('{}', { status: 404 });
    return new Response(
      JSON.stringify({ sha: state.sha, content: Buffer.from(state.csv).toString('base64') }),
      { status: 200 },
    );
  };
  return { state, fetcher };
}

function post(body: unknown, origin = 'https://owner.github.io') {
  return new Request('https://relay.example/', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('install list relay', () => {
  it('accepts and refuses the same emails as the app', () => {
    for (const email of [
      'student@just.edu.bd',
      'A.B+cv@gmail.com',
      'x@sub.example.co.uk',
      'bad',
      'a@b',
      'a b@c.com',
      '=cmd@evil.com',
      'a,b@c.com',
      '-x@c.com',
      'a@-b.com',
    ])
      expect(isValidEmail(email)).toBe(appIsValidEmail(email));
    expect(isValidEmail('student@just.edu.bd')).toBe(true);
    expect(isValidEmail('=cmd@evil.com')).toBe(false);
  });

  it('keeps CSV cells harmless', () => {
    expect(cell('=HYPERLINK("x"),\nnext')).toBe('HYPERLINK( x ) next');
    expect(cell('a'.repeat(100)).length).toBe(60);
  });

  it('creates the list, adds new emails once and ignores repeats', async () => {
    const github = fakeGitHub();
    const row = { time: 't1', email: 'a@x.com', device: 'Android / installed app', installId: 'i1' };
    expect(await addToList(env, row, github.fetcher)).toEqual({ added: true });
    expect(await addToList(env, { ...row, installId: 'i2' }, github.fetcher)).toEqual({ added: false });
    expect(await addToList(env, { ...row, email: 'b@x.com' }, github.fetcher)).toEqual({ added: true });
    expect(github.state.csv).toBe(
      'first_seen_utc,email,device,install_id\n' +
        't1,a@x.com,Android / installed app,i1\n' +
        't1,b@x.com,Android / installed app,i1\n',
    );
    expect([...emailsIn(github.state.csv!)]).toEqual(['a@x.com', 'b@x.com']);
  });

  it('retries when another install saved at the same moment', async () => {
    const github = fakeGitHub('first_seen_utc,email,device,install_id\n', 2);
    const row = { time: 't', email: 'c@x.com', device: 'Mac / browser', installId: 'i' };
    expect(await addToList(env, row, github.fetcher)).toEqual({ added: true });
    expect(github.state.puts).toBe(1);
  });

  it('answers the app: checks origin, method and email, and lower-cases emails', async () => {
    const github = fakeGitHub();
    const call = (request: Request) => relay.fetch(request, env, {}, github.fetcher) as Promise<Response>;

    const preflight = await call(
      new Request('https://relay.example/', {
        method: 'OPTIONS',
        headers: { Origin: 'https://owner.github.io' },
      }),
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe('https://owner.github.io');
    const desktop = await call(post({ email: 'desk@x.com' }, 'app://cv-studio'));
    expect(desktop.status).toBe(200);
    expect(desktop.headers.get('Access-Control-Allow-Origin')).toBe('app://cv-studio');

    expect((await call(post({ email: 'a@x.com' }, 'https://evil.example'))).status).toBe(403);
    expect((await call(post({ email: 'not-an-email' }))).status).toBe(400);

    const ok = await call(post({ email: ' New@X.com ', device: 'Windows, browser', installId: 'abc' }));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, new: true });
    expect(github.state.csv).toContain(',new@x.com,Windows browser,abc\n');

    const again = await call(post({ email: 'new@x.com' }));
    expect(await again.json()).toEqual({ ok: true, new: false });
  });

  it('says so when it is not set up', async () => {
    const response = await relay.fetch(post({ email: 'a@x.com' }), {}, {}, fetch);
    expect(response.status).toBe(500);
  });
});
