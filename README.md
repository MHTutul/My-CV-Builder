# CV Studio

CV Studio is a local-first CV and resume builder built with React, TypeScript and Vite. The project is designed around the product brief supplied for this build: one master profile, purpose-specific CV versions, editable visual themes, and privacy-first local storage.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```bash
npm run build
npm run preview
```

The app is configured for static hosting with a relative Vite base path, including GitHub Pages project sites. The production build registers a lightweight service worker so the app shell and same-origin assets can be cached for later offline visits.

You do not need to run anything locally to use the app: every push to `main` (or `Boss`) is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`. Enable it once under **Settings → Pages → Source: GitHub Actions**.

## Included in this build

- Five entry modes: Quick CV, Restyle my CV, Blank canvas, Use this look (content import), and Continue / open.
- Easy, Standard and Pro working levels. Easy mode includes a step-by-step flow, browser read-aloud, optional speech recognition, job starter packs, and a no-formal-experience path.
- A master profile with personal details, summary, education, work, research, projects, publications, skills, training, awards, languages, references, and custom sections.
- Purpose presets for corporate jobs, tech jobs, internships, Master's scholarships, PhD/research, admissions, academic jobs, creative roles, trade jobs, overseas work and first jobs.
- Twenty original CV looks, palette/font/spacing controls, A4/Letter selection, photo upload, a live CV preview with click-to-edit name, headline and summary, plus a content-preserving Auto-fit density control and approximate page-count estimate.
- A basic DOM-based template designer with movable elements, field/section bindings, colour and size properties, and reusable saved templates.
- PDF via the browser print dialog, a clean single-column DOCX export, JSON Resume export/import, CV Studio project backup/open, and best-effort text extraction from PDF and DOCX files.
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

Profile, CV versions, saved templates and application notes stay in browser storage. Use **Save project** to download a `.cvstudio.json` backup. Use **Settings \& data** to open a project, switch work level, reset to a blank profile or clear local data. Imported files are parsed in the browser. The app contains no analytics. The optional AI tab sends the text or image shown to Anthropic only after the user enters their own API key, ticks the consent box and presses an AI button. Importing a CV or a shared link over an existing profile first saves a restore point in **More tools → Versions**.

## Deployment

1. Push this folder to the `MehediHasanTutul/cv-studio` repository.
2. Run `npm install` and `npm run build` in CI or locally.
3. Publish the generated `dist/` folder with GitHub Pages. The relative base path is set in `vite.config.ts`.

If using a GitHub Actions Pages workflow, install dependencies, run `npm run build`, and upload `dist/` as the Pages artifact.

## Remaining production work

The most useful next steps before a public launch are:

1. Finish translating every interface string and all generated section headings into Bangla; validate Bangla font rendering and selectable text in real PDF exports.
2. Replace heuristic page estimation with measurement from the rendered print layout, then add reviewed content-priority controls for optional trimming. Auto-fit currently compresses spacing and estimates page count; it never silently deletes content.
3. Improve imported-template reconstruction. Image analysis estimates dominant colours and broad layout; AI vision can suggest a palette and layout category. Neither promises pixel-perfect reconstruction. PDF/DOCX import extracts content and uses only approximate layout inference.
4. For public AI use, add a secure server-side proxy with rate limits and a documented retention policy instead of exposing API keys in the browser.
5. Restrict sign-in to `@just.edu.bd` email addresses with at most two devices per account. This cannot be enforced by a static GitHub Pages site (anything checked only in the browser can be bypassed); it needs a hosted auth service such as Firebase Authentication or Supabase with a small server-side device registry.
