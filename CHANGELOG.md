# Changelog

Each version gets a section headed `## <version>` (the version in `package.json`). When a new version reaches `main`, the release workflow publishes a GitHub release with that section as its notes.

## 2.0.0

CV Studio 2.0: a standalone, offline, installable CV builder. Open https://mhtutul.github.io/My-CV-Builder/ and use **Install** (or _Add to Home Screen_ on phones). Nothing else to install.

### New in this release

- **Email on first open.** The first time the app opens on a device it asks for an email address (any address) and a consent tick. The address is sent once, when online, to a private install list (`installs.csv` in a private GitHub repository); only new addresses are added. Works offline: it is sent later automatically. The email can be changed in **Settings**. University sign-in has been removed.
- **People library.** A person's details are saved once and shared by all their CVs; each CV keeps only its own changes. One user can make CVs for several people.
- **Saved on the computer.** The library lives in a folder you choose (or the browser's storage), read only when needed; images are stored once.
- **Automatic backups** on open, on close and every 30 minutes, thinned out over time within a size limit; restore any of them.
- **54 original designs** grouped by purpose, a design panel (layout, colours, fonts, spacing, shapes, photo colour grading) and a free-form designer (15 shapes, gradients, colour harmony, A4/Letter/Legal/A5).
- Real page breaks in the preview; Word and PNG exports that follow the design; Bangla interface.

### Fixes

- A save that was still waiting could write the old library back over a restore, a move or "Delete everything".
- Backups now include the language and level preferences.
- The Easy wizard now shows Bangla role names and the meaning of each suggestion when Bangla is chosen.
- More of the interface is translated; unused code and data removed.

### For the maintainer

To receive the email list, follow `docs/INSTALL_LIST_SETUP.md` once (private repository, token, free Cloudflare Worker, `INSTALL_RELAY_URL` variable). Until then each device keeps its email and sends it as soon as the list is set up.
