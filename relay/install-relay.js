/**
 * CV Builder install list relay — a Cloudflare Worker (free plan is enough).
 *
 * The app sends { email, installId, device } here the first time it is opened on a device. This
 * Worker adds the email to a CSV file in a PRIVATE GitHub repository, once per email address.
 * The GitHub token lives only here, as a Worker secret, never in the public app.
 *
 * Settings (Worker → Settings → Variables and Secrets):
 *   GITHUB_TOKEN   secret: fine-grained token with "Contents: Read and write" on the list repo only
 *   LIST_REPO      text:   owner/name of the PRIVATE repository, e.g. MHTutul/cv-studio-installs
 *   LIST_FILE      text:   optional, path of the CSV file (default installs.csv)
 *   ALLOWED_ORIGIN text:   where the app runs, comma-separated, e.g.
 *                          https://mhtutul.github.io,app://cv-studio  (web app, Windows app)
 *
 * Setup steps are in docs/INSTALL_LIST_SETUP.md.
 */

const HEADER = 'first_seen_utc,email,device,install_id';
const MAX_BODY = 2048;
const MAX_ROWS = 100000;
const PER_IP_PER_HOUR = 20;

/** Same rule as the app: one @, a dotted domain, nothing a spreadsheet would run as a formula. */
export function isValidEmail(value) {
  const email = String(value ?? '').trim();
  return (
    email.length <= 254 &&
    /^[^\s@,;"'<>=+\-][^\s@,;"'<>]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(
      email,
    )
  );
}

/** Keeps a free-text field safe for one CSV cell. */
export function cell(value, max = 60) {
  return String(value ?? '')
    .replace(/[\r\n",;\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[=+\-@\s]+/, '')
    .slice(0, max);
}

/** The emails already in the list, lower-case. */
export function emailsIn(csv) {
  const emails = new Set();
  for (const line of csv.split('\n').slice(1)) {
    const email = line.split(',')[1];
    if (email) emails.add(email.trim().toLowerCase());
  }
  return emails;
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}

function fromBase64(base64) {
  const binary = atob(base64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

// Best effort per-address limit. Each Worker instance keeps its own count, so this only slows
// down repeated requests; add a Cloudflare rate-limiting rule for a hard limit.
const recent = new Map();
function tooMany(ip, now = Date.now()) {
  if (!ip) return false;
  const hits = (recent.get(ip) ?? []).filter((time) => now - time < 3600_000);
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > PER_IP_PER_HOUR;
}

/** Adds one row to the list unless the email is already there. Retries when two adds race. */
export async function addToList(env, row, fetcher = fetch) {
  const file = env.LIST_FILE || 'installs.csv';
  const url = `https://api.github.com/repos/${env.LIST_REPO}/contents/${file
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'cv-studio-install-relay',
  };
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const current = await fetcher(url, { headers });
    let sha;
    let csv = `${HEADER}\n`;
    if (current.status === 200) {
      const data = await current.json();
      sha = data.sha;
      if (data.content) csv = fromBase64(data.content);
      else {
        // Files over 1 MB come without content in this response; fetch the raw text.
        const raw = await fetcher(url, {
          headers: { ...headers, Accept: 'application/vnd.github.raw+json' },
        });
        if (!raw.ok) throw new Error(`Could not read the list (${raw.status}).`);
        csv = await raw.text();
      }
    } else if (current.status !== 404) {
      throw new Error(`Could not read the list (${current.status}).`);
    }
    const existing = emailsIn(csv);
    if (existing.has(row.email)) return { added: false };
    if (existing.size >= MAX_ROWS) throw new Error('The list is full.');
    const line = [row.time, row.email, row.device, row.installId].join(',');
    const next = `${csv.endsWith('\n') ? csv : `${csv}\n`}${line}\n`;
    const saved = await fetcher(url, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `New install: ${row.email.replace(/@.*/, '@…')}`,
        content: toBase64(next),
        ...(sha ? { sha } : {}),
      }),
    });
    if (saved.ok) return { added: true };
    // 409/422: the file changed since it was read (another install at the same moment). Retry.
    if (saved.status !== 409 && saved.status !== 422)
      throw new Error(`Could not save the list (${saved.status}).`);
  }
  throw new Error('The list is busy. Try again.');
}

function reply(status, body, origin) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  });
}

export default {
  async fetch(request, env, _context, fetcher = fetch) {
    const origins = String(env.ALLOWED_ORIGIN || '')
      .split(',')
      .map((item) => item.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const origin = request.headers.get('Origin') || '';
    // CORS answers name the asking origin when it is one of the app's, otherwise the first one.
    const allowed = origins.includes(origin) ? origin : origins[0] || '*';
    if (!origins.length || !env.LIST_REPO || !env.GITHUB_TOKEN)
      return reply(500, { error: 'The relay is not set up yet.' }, allowed);
    if (origin !== allowed) return reply(403, { error: 'Not allowed.' }, allowed);
    if (request.method === 'OPTIONS') return reply(204, null, allowed);
    if (request.method !== 'POST') return reply(405, { error: 'Use POST.' }, allowed);
    if (tooMany(request.headers.get('CF-Connecting-IP')))
      return reply(429, { error: 'Too many requests.' }, allowed);

    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { error: 'Too large.' }, allowed);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return reply(400, { error: 'Not JSON.' }, allowed);
    }
    if (!isValidEmail(body?.email)) return reply(400, { error: 'Invalid email.' }, allowed);

    try {
      const result = await addToList(
        env,
        {
          time: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
          email: String(body.email).trim().toLowerCase(),
          device: cell(body.device),
          installId: cell(body.installId, 64),
        },
        fetcher,
      );
      return reply(200, { ok: true, new: result.added }, allowed);
    } catch (error) {
      return reply(502, { error: error instanceof Error ? error.message : 'Failed.' }, allowed);
    }
  },
};
