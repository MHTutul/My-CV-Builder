# Install list setup (about 10 minutes, free)

The app asks for an email address the first time it is opened on a device. To receive those
addresses as a list in GitHub, set up these three things once. Until then the app still works;
each device keeps its email and sends it as soon as the list is set up and the app is updated.

Why a relay? The app is public, so it cannot hold a GitHub token. A tiny Cloudflare Worker
holds the token and writes to a **private** repository that only you can see.

## 1. Private repository for the list

1. On GitHub: **New repository** → name `cv-studio-installs` → **Private** → tick **Add a README** → **Create**.
2. The list will appear there as `installs.csv` (columns `first_seen_utc,email,device,install_id`).
   Open it on GitHub, or download it and open it in Excel or Google Sheets.

## 2. Token that can write only that repository

1. GitHub → your picture → **Settings** → **Developer settings** → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**.
2. Name: `cv-studio-install-list`. Expiration: the longest you are comfortable with (put a
   reminder to renew it).
3. **Repository access** → **Only select repositories** → `cv-studio-installs`.
4. **Permissions** → **Repository permissions** → **Contents: Read and write**. Nothing else.
5. **Generate token** and copy it (you see it only once).

## 3. The relay (Cloudflare Worker)

1. Sign up free at https://dash.cloudflare.com → **Workers & Pages** → **Create** →
   **Create Worker** → name it `cv-studio-installs` → **Deploy**.
2. **Edit code** → delete everything → paste the whole of
   [`relay/install-relay.js`](../relay/install-relay.js) → **Deploy**.
3. Worker → **Settings** → **Variables and Secrets** → add:

   | Type   | Name             | Value                                                                 |
   | ------ | ---------------- | --------------------------------------------------------------------- |
   | Secret | `GITHUB_TOKEN`   | the token from step 2                                                 |
   | Text   | `LIST_REPO`      | `MHTutul/cv-studio-installs`                                          |
   | Text   | `ALLOWED_ORIGIN` | `https://mhtutul.github.io,app://cv-studio` (web app and Windows app) |
   | Text   | `LIST_FILE`      | `installs.csv` (optional; this is the default)                        |

4. Copy the Worker's address, e.g. `https://cv-studio-installs.<your-name>.workers.dev`.
5. Optional, recommended: Cloudflare → **Security** → **WAF** → **Rate limiting rules**, limit
   requests to the Worker to, for example, 10 per minute per IP.

## 4. Tell the app where the relay is

1. GitHub → `MHTutul/My-CV-Builder` → **Settings** → **Secrets and variables** → **Actions** →
   **Variables** tab → **New repository variable**.
2. Name `INSTALL_RELAY_URL`, value: the Worker address from step 3.4.
3. **Actions** → **Deploy to GitHub Pages** → **Run workflow** (or merge any change to `main`).

Installed apps update themselves the next time they are opened online, and send any email that
was waiting.

## Check it works

Open the app in a private browser window, enter a test email, tick the box and press **Start**.
Within a few seconds `installs.csv` in `cv-studio-installs` has a new row. Entering the same
email on another device adds nothing; a new email adds a row.

## Notes

- Only new email addresses are added; the comparison ignores upper/lower case.
- The device column is only rough, e.g. `Android / installed app`; no names or CV content are sent.
- The relay accepts requests only from the addresses in `ALLOWED_ORIGIN` (the web app and the Windows app), checks the email format, refuses
  oversized requests and slows down repeated requests from one address. Anyone determined could
  still send fake addresses, so treat the list as "who said they use it", not verified accounts.
- To stop collecting: delete the `INSTALL_RELAY_URL` variable and redeploy, or delete the Worker.
