# CV Builder

CV Builder is a private CV and resume builder for students and first-time job seekers, and for anyone who makes CVs for others (teachers, career offices). It runs as an installable app that works offline; CVs are saved on the user's own computer, never uploaded.

**Open it:** https://mhtutul.github.io/My-CV-Builder/

## Install (no setup needed)

Nothing has to be installed by hand: no npm, no Node.js, no downloads.

- **Windows installer:** download `CV-Builder-Setup-<version>.exe` from the [latest release](https://github.com/MHTutul/My-CV-Builder/releases/latest) and run it. It installs for the current user (no administrator rights), adds Start menu and desktop shortcuts, works fully offline and updates itself from new releases. Windows may show "Windows protected your PC" because the installer is not code-signed: choose **More info → Run anyway**.
- **Windows, Mac, Linux, Chromebook (Chrome or Edge):** open the link above and press **Install app** in the sidebar (or the install icon in the address bar). CV Builder then opens from the Start menu, Dock or desktop like any other app.
- **Android (Chrome):** open the link and choose **Install app**.
- **iPhone / iPad (Safari):** open the link, tap **Share**, then **Add to Home Screen**.
- **Firefox:** use it in the browser; it still works offline after the first visit.

After the first visit every part of the app is stored on the device, including the PDF reader, the Bangla fonts and the text-recognition (OCR) engine with English and Bangla, so it works without internet. New versions install themselves in the background; the app shows **Update now** when one is ready. Only optional features that are online by nature need internet: AI writing help, encrypted GitHub Gist backup and importing a template from a Gist.

## Help for users

Each page shows a short guided tour the first time it is opened (replay it with **Help → Tips for this page**; turn tips back on under Settings). The full [user guide](docs/USER_GUIDE.md) is also built into the app under **Help & guide**, so it works offline.

## Where CVs are saved

- **People and CVs.** Each person's details (contacts, education, experience, ...) are saved once and shared by all of their CVs. A CV stores only what it does differently: its design, which items it leaves out, items added for it alone, and its own wording. One user can keep CVs for many people. Manage everything under **People & data**.
- **Editing.** When a person has several CVs, the editor asks where a change goes: **This CV only** (the default, so another CV never changes by surprise) or **All CVs** of that person.
- **On this computer.** By default the library is kept in the browser's storage on this device. In Chrome or Edge on a computer, **People & data → Save in a folder** keeps it as ordinary files in a folder you choose, which you can back up, copy or edit:

  ```text
  library.json          list of people and CVs, applications, templates, preferences
  people/<id>.json      one person's details, stored once
  cvs/<id>.json         one CV: its design and only what it changes
  versions/<id>.json    saved versions, including the exact CV sent with an application
  assets/<hash>.png     each image once, however many CVs use it
  ```

  Only the files of the person being worked on are read. Changes are written as you type, and only the files that changed. Edits made to the files outside the app are picked up with **Reload from folder**; a file that cannot be read is reported, never overwritten.

- **Moving.** **Settings & data → Download backup** saves everything in one file; opening it on another device adds its people and CVs to that library.

## Included in this build

- Five entry modes: Quick CV, Restyle my CV, Blank canvas, Use this look (content import), and Continue / open.
- Easy, Standard and Pro working levels. Easy mode includes a step-by-step flow, browser read-aloud, optional speech recognition, job starter packs, and a no-formal-experience path.
- People with shared details (stored once for all their CVs) including personal details, summary, education, work, research, projects, publications, skills, training, awards, languages, references, and custom sections.
- Purpose presets for corporate jobs, tech jobs, internships, Master's scholarships, PhD/research, admissions, academic jobs, creative roles, trade jobs, overseas work and first jobs.
- Twenty original CV looks, palette/font/spacing controls, A4/Letter selection, photo upload, a live CV preview with click-to-edit name, headline and summary, plus a content-preserving Auto-fit density control and approximate page-count estimate.
- A basic DOM-based template designer with movable elements, field/section bindings, colour and size properties, and reusable saved templates.
- PDF via the browser print dialog, a clean single-column DOCX export, JSON Resume export/import, CV Builder project backup/open, and best-effort text extraction from PDF and DOCX files.
- Offline keyword comparison against a pasted job post, profile completeness checks, scholarship and job directories, a local application tracker, application calendar, version checkpoints, cover-letter/SOP drafts, portfolio exports, OCR, and optional AI writing / reference-image analysis.
- IndexedDB autosave with a localStorage fallback. No CV content is sent to a server by this app.

## Current MVP boundaries

This is a runnable first implementation, not every item in the full planning brief. In particular:

- **Use this look** extracts text and creates an editable profile; it does not yet reconstruct the original PDF/Word/image layout or strip a template down to style automatically.
- The designer is a practical starter editor, not a full vector-design suite. Smart guides, robust multi-page section flow, resize handles, QR-code generation, photo background removal, and exact print pagination still need work.
- PDF/DOCX import is best-effort text parsing. Always review imported fields before using or sharing the CV. Legacy `.doc` files are not supported; use `.docx`.
- PDF export uses the browser's print dialog. Select **Save as PDF** and enable background graphics if you want coloured template bands.
- The job match is a simple offline keyword comparison, not a real ATS simulation. Scholarship timing is descriptive; verify current eligibility and deadlines on official programme pages.
- Bangla support is partial: navigation and selected labels are translated and speech uses the Bangla locale, but several editor panels and generated CV headings remain English. Full UI translation, bilingual job packs, and print QA using bundled Bangla fonts still need dedicated testing.
- AI writing and image-style suggestions use the official Anthropic SDK and require the user to bring an Anthropic API key and explicitly consent; direct browser API access is convenient for personal use but not recommended for a public production deployment. Encrypted portable share URLs and encrypted GitHub Gist backup are available, but there is no first-party hosted backend, cloud account, automatic multi-device sync, or server-side access/expiry enforcement. OCR, cover letters/SOPs and an application deadline calendar are included; scholarship deadlines are not live and must be verified on official sites.

## Privacy and data

People, CVs, versions, templates and application notes stay on the user's computer (browser storage or a chosen folder). Imported files are read in the app; nothing is uploaded. The app contains no analytics. The only thing sent anywhere is the email address asked for when the app is first opened on a device (with the user's consent, see below). The optional AI tab sends the text or image shown to Anthropic only after the user enters their own API key, ticks the consent box and presses an AI button. Imports and shared links are always added as new CVs, so nothing already saved is replaced; opening a backup adds its people and CVs to the library.

## Install list (who uses the app)

The first time the app is opened on a device it asks for an email address (any address) and a consent tick. The address is kept on the device and sent once, when online, to a small relay that adds it to `installs.csv` in a **private** GitHub repository: one row per new email (`first_seen_utc,email,device,install_id`); repeat installs with the same email are not added again. Sending retries by itself until it succeeds, so registering also works offline. The email can be corrected under **Settings**. The relay holds the GitHub token, so no secret is in the public app. Setup: [docs/INSTALL_LIST_SETUP.md](docs/INSTALL_LIST_SETUP.md).

## Deployment

Deployment is automatic: merging into `main` of `MHTutul/My-CV-Builder` publishes the app to https://mhtutul.github.io/My-CV-Builder/ (GitHub Pages, source: GitHub Actions). The relative base path in `vite.config.ts` lets the same build run from any folder.

**Releases:** raise `version` in `package.json` and add a `## <version>` section to [CHANGELOG.md](CHANGELOG.md). When that reaches `main`, the Release workflow publishes the GitHub release `v<version>` with those notes, then builds the Windows installer on a Windows machine and attaches it (with `latest.yml`, which installed apps read to update themselves). Merges that keep the version make no release.

**Windows app (`desktop/`):** an Electron window around the same built web app, served from its own `app://cv-studio` address so storage, folders and offline text recognition work as in Chrome. Data is kept in `%APPDATA%\CV Studio` (the folder keeps the app's earlier name, so data survives the rename) (or the folder the user chooses) and is not removed when the app is uninstalled. **Settings → Install update from file…** installs a downloaded `CV-Builder-Setup-<version>.exe`: it refuses other files and older versions, saves and backs up first, then runs the installer in update mode (`--updated /S --force-run`) after the window has closed; the installer replaces only the program files. Before the window closes the app writes unsaved changes and makes its closing backup. Local test: `npm run build`, then `cd desktop && npm install && npm start`.

## Designs

- **Design library:** 62 original designs grouped by purpose (simple/ATS, corporate and banking, tech, students and first job, academic, scholarship and admission, creative, executive, healthcare and teaching, trade and overseas). A design is only a look; the content always comes from the person's saved details, so switching designs never changes the details. Previews in the library use the person's own details.
- **Design panel:** layout (one column, sidebar left or right, two columns, sidebar width and which sections go there), colours (ready palettes, or a full readable palette made from one colour, with a readability warning), fonts and sizes, margins and spacing, header and heading styles, decorative shapes, photo shape and photo colour grading, date and skills styles.
- **Free-form designer (Pro):** move, resize and rotate elements with snapping, layers, alignment, 15 shapes (including star, arrow, ribbon), gradients and gradient presets, colour harmony, picture colour grading (brightness, contrast, saturation, warmth, colour shift, blur and one-click looks), tables, icons and QR codes. Paper: A4, US Letter, US Legal and A5.
- **Pages and exports:** the preview measures the real layout and marks where each printed page starts. PDF is made with the browser's print dialog; Word follows the design (colours, fonts, headings, header band, photo, sidebar as an editable table); PNG captures the rendered CV, one image per page.

## Backups

A backup of the whole library is made when the app opens, when it is closed or hidden, and every half hour while working. A backup identical to the previous one is not written, and images are shared, not copied, so each backup is a small text file. Old backups are thinned out (the newest five, then one per day for two weeks, one per week for two months and one per month for a year) within a size budget. Restore or download any backup under **People & data → Automatic backups**; a restore first backs up the current state. The app also asks the browser not to clear its storage when space runs low. For the strongest protection (it survives uninstalling the app or clearing the browser), keep the library in a folder.

## Remaining production work

1. **AI writing for everyone without their own key** needs a server-side proxy with rate limits.
2. **Bangla:** the main screens, the guided builder, People & data, the design tools and messages that appear often are translated; some advanced tools still show English.
3. **Import reconstruction** from PDF/Word/images is approximate: text is imported, and layout is only guessed.

## For developers (not needed to use the app)

Nothing in this section is needed to install or use CV Builder: users download the Windows installer or open the web app, and GitHub runs these steps automatically for every release. It is only for someone changing the source code.

The app is React + TypeScript + Vite. Every push to `main` in this repository (`MHTutul/My-CV-Builder`) is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`; pushes to other branches run `.github/workflows/ci.yml`. To work on it locally (Node.js 20.19+ or 22.12+):

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

The build (`npm run build`) also writes the list of files the offline app stores into `dist/sw.js` and ships the OCR engine and language data from `node_modules` (see `vite.config.ts`).

To try the Windows app from source: build the web app (`npm run build`), then in `desktop/` run `npm install` and `npm start`.
