# Changelog

Each version gets a section headed `## <version>` (the version in `package.json`). When a new version reaches `main`, the release workflow publishes a GitHub release with that section as its notes.

## 2.3.0

**CV Studio is now CV Builder**, with a new logo. Download the Windows installer `CV-Builder-Setup-2.3.0.exe` below. If you already have the app, it updates itself and keeps all your CVs, settings and backups. To install by hand, double-click the downloaded installer; your data is kept. (In version 2.2.0, **Install update from file…** only recognises files named `CV-Studio-Setup-…`, so double-click the new installer instead. From 2.3.0 on, both names work.)

### New

- **Change the colours** of a CV yourself: main colour, accent, text and page, besides the ready palettes.
- **28 fonts** to choose from, each shown in its own font. Fonts marked "built in" come with the app and look the same on every computer, offline and in the PDF. The same choice is in the Designer, for the whole CV or one item.
- **Text size for the whole CV** (80% to 130%), for every template and design and in the Word file.
- **Style single words and sentences**: select words in the summary, a description or a bullet point to make them bold, italic, underlined, bigger, smaller or a colour (Ctrl+B, Ctrl+I, Ctrl+U also work). Shown on the page, in the PDF and in the Word file.
- **Check before importing**: after opening an existing CV, a check screen shows what was found and lets you choose where each part goes.

### Improved

- **Importing a PDF or Word CV** works with far more CV designs: text is read in the right order, headings are recognised by their words and by how they look (bold, larger, capitals), and the name, address and contact details are found at the top. The CV's own section names are kept.
- Text sizes in the Word file now match the printed CV (they were about a quarter too small).
- New logo throughout the app, the installed app and the Windows installer.

## 2.2.0

Download the Windows installer `CV-Studio-Setup-2.2.0.exe` below. If you already have CV Studio, it updates itself, or use **Settings → Install update from file…** with the downloaded installer. Your CVs and settings are kept.

### New

- **Install an update from a downloaded file** (Windows app): Settings → App version and updates. CV Studio checks the file, saves your work, makes a backup, installs and opens again. People, CVs, designs, backups and settings stay exactly as they were.
- **Draw your own shapes** in the Designer, corner by corner, and **reshape any shape**: drag corners, bend sides into curves, add or delete corners.
- **Colour inside shapes**: gradients across a shape or from its centre, an optional middle colour, and shading (soft light, gloss, darker bottom, darker edges).
- **62 designs**, at least six in every category. Choosing a category shows all its designs, with the ones that suit your CV first.
- **First-time tips** on every page, in English and Bangla, and a **user guide** built into the app (Help & guide) that works offline.
- **Download Word** next to Download PDF. In the Windows app, Download PDF saves a PDF file directly.
- Letters and statements of purpose can be downloaded as Word files.

### Improved

- **Printed CVs have proper text sizes.** Body text now prints at about 10 pt (it was 7 to 8 pt), and the PDF matches the Word file.
- The editor's page count matches the PDF exactly, and the preview shows where each page ends.
- Interface text is larger and easier to read throughout.
- Clear messages that say what went wrong and what to do; a "your work is saved, press Reload" screen instead of a blank page if something breaks.
- Add section lists every kind of section; custom sections are named right in the list.
- More tools are grouped (Write, Organise, Share and export, Import and AI).
- A smaller Windows installer (about 14 MB less).

### Fixed

- "Create custom section", saving a template and opening a password-protected link did nothing in the Windows app.
- Opening a CV from "Pick up where you left off" on Home did nothing.
- "Page 2 starts here" markers were printed into PDFs.
- Text that did not fit a Designer box was cut off without warning (now outlined in red with a message).
- Drafting a cover letter or statement of purpose replaced edited text without asking, and the statement of purpose appeared off-screen.
- Questions asked from Settings appeared behind it; the Help menu appeared behind the notice bar.
- Several smaller display problems: shape previews, cut-off dropdowns, an empty CV shown as two pages.

## 2.1.0

CV Studio now has a **Windows installer**: download `CV-Studio-Setup-2.1.0.exe` below and run it.

- Installs for the current user without administrator rights, with Start menu and desktop shortcuts; you can choose the folder.
- Works fully offline, including text recognition (OCR) in English and Bangla.
- Updates itself: new versions download in the background and the app offers **Update now**.
- Asks for an email address the first time it opens, like the web app.
- Saves unsaved changes and makes a backup every time the window is closed. Your CVs are kept when the app is uninstalled.
- Voice typing in the Windows app uses Windows' own voice typing (Windows key + H).

Windows may say "Windows protected your PC" because the installer is not code-signed. Choose **More info**, then **Run anyway**.

The web app shows a download link for the installer to visitors on Windows. Share links made in the Windows app open the web version, so anyone can view them.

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
