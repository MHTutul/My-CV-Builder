# CV Builder: System Requirements and Feature List

Status: **planning only, no code yet.** All open questions are answered (section 9). Coding starts when the owner says so.

Working name: **CV Builder** (can be renamed).

---

## 1. Background

### 1.1 What the reference site does

Reference: [Easy CV Builder](https://showrov16.github.io/easycvbuilder/), source at
`github.com/showrov16/easycvbuilder`. It is a static site that runs entirely in the browser, with no
server and no accounts. Its README says "All rights reserved", so **CV Builder will be written from
scratch**. We match its features and go further, but we do not copy its code, CSS or template designs.

| Area         | What it has                                                                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Templates    | 12 fixed templates: ATS classic, modern compact, one-page dense, academic (LaTeX-style), academic admissions, study-abroad, a job-focused one for Bangladesh, dark sidebar with photo, header band with two columns, skill bars, summary and skills grid, and plain with photo |
| Sections     | Summary, Education, Experience, Research Experience, Research Interests, Projects, Publications, Skills (grouped), Soft Skills, Certifications, Training & Workshops, Honors & Awards, Test Scores, Leadership & Activities, Volunteer, Languages, Hobbies, References         |
| Page         | A4 or US Letter; 1 page or up to 2 pages; auto-fit                                                                                                                                                                                                                             |
| Export       | PDF through the browser's print window (keeps text selectable); Word (.docx)                                                                                                                                                                                                   |
| Import       | Reads an old CV (PDF or DOCX) and sorts the text into fields using rules                                                                                                                                                                                                       |
| Saving       | Save a draft file and open it again; optional "remember on this device"                                                                                                                                                                                                        |
| CV check     | Compares the CV with a pasted job post (or a screenshot read with OCR); shows keyword match %, missing keywords and general tips                                                                                                                                               |
| Scholarships | A list of about 22 well-known scholarships (Chevening, Fulbright, DAAD, Erasmus Mundus, MEXT, GKS, and others), a deadline timeline, and "find scholarships that match my CV"                                                                                                  |
| Extras       | Job-site directory, company search, user testimonials, contact page, visit counter                                                                                                                                                                                             |
| Privacy      | Nothing is uploaded; everything stays on the device                                                                                                                                                                                                                            |

### 1.2 Where it falls short (our opportunity)

1. **Fixed templates.** Users cannot change colours, fonts, spacing or layout, or create their own design.
2. **No purpose awareness.** The same content is not reshaped for a job, an internship or a scholarship.
   The user has to pick a template and rewrite everything by hand.
3. **One CV per draft.** There are no versions per application and no link between versions.
4. **No writing help** beyond keyword matching.
5. **No cover letters, statements of purpose or application tracking.**

---

## 2. Product vision

> One master profile → many purpose-tailored CVs → any design, including ones you draw yourself.

The system has three separate layers. This separation is the core idea:

```
┌──────────────────┐   ┌──────────────────────┐   ┌───────────────────────┐
│  CONTENT         │   │  PURPOSE             │   │  DESIGN               │
│  Master profile  │ → │  Job / Internship /  │ → │  Built-in template or │
│  (all your data, │   │  Scholarship / PhD … │   │  your own design made │
│  written once)   │   │  rules: what to show,│   │  in the Designer      │
│                  │   │  order, length, tone │   │  (colours, shapes,    │
│                  │   │                      │   │  placeholders)        │
└──────────────────┘   └──────────────────────┘   └───────────────────────┘
                                   ↓
                      Rendered CV → PDF / DOCX / link
```

- **Content** is entered once and reused everywhere.
- **Purpose** decides which items appear, in what order, at what length, and with what emphasis.
- **Design** decides how it looks. Any design works with any purpose, because designs bind to
  placeholders rather than to fixed text.

### 2.1 Five ways to start

The home screen shows five big cards. Each card leads to a CV, and **every CV can be opened in every
other mode at any time**. Nothing is locked in.

| #   | Mode                | What you do                                                                                      | What you get                                                                                  |
| --- | ------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| 1   | **Quick CV**        | Type your details, or upload your old CV / LinkedIn file, then pick a purpose and a template     | A finished CV with a fixed, proven format in about 2 clicks                                   |
| 2   | **Restyle my CV**   | Open any rendered CV and change it directly on the page: drag, recolour, resize, swap the layout | The same CV with your own look                                                                |
| 3   | **Blank canvas**    | Start from an empty page and draw the layout yourself with shapes, text and placeholders         | A brand-new design of your own, reusable as a template                                        |
| 4   | **Use this look**   | Upload someone else's CV, a sample CV or a blank template (PDF, Word or image)                   | The app copies its **layout and style**, pours **your** info into it, and you edit everything |
| 5   | **Continue / open** | Open a saved CV, a project file or a shared template                                             | Pick up where you left off                                                                    |

In every mode you can **add, remove, hide, reorder or rename** any section or item, and change
any part of the design.

```
              ┌─────────────┐
   info  ───▶ │ 1 Quick CV  │──┐
              └─────────────┘  │       ┌──────────────────┐
              ┌─────────────┐  ├─────▶ │  Your CV         │ ◀──▶  2 Restyle (edit on page)
   blank ───▶ │ 3 Blank     │──┤       │  content + design│ ◀──▶  Designer (full control)
              └─────────────┘  │       │  + purpose       │ ◀──▶  Form view (edit text)
              ┌─────────────┐  │       └──────────────────┘
   file  ───▶ │ 4 Use look  │──┘                │
              └─────────────┘                   ▼
                                      PDF · Word · link · template
```

#### Mode 1: Quick CV (fill or upload → fixed format) [M]

1. Choose **"Type my info"** (a friendly step-by-step form, one section per screen) or **"Upload my
   old CV"** (PDF, Word, LinkedIn export, JSON Resume).
2. Choose a purpose: Job / Internship / Scholarship / Admission / Academic… (one click).
3. The app suggests 3 matching templates. Click one and the CV is done.
4. Download, or press **"Make it mine"** to go into Restyle mode.

- Smart defaults so nothing is blank: example bullets per field (shown greyed out), suggested
  skills by field of study, and sections pre-chosen by purpose.
- **Skip anything.** Only name and email are required; empty sections disappear from the CV.
- A progress bar shows how complete the CV is ("80 % – add a project to reach 100 %").

#### Mode 2: Restyle my CV (edit the rendered CV directly) [M]

The CV itself is the editor. No separate form is needed.

- **Click any text to edit it** in place. Press Enter in a bullet list to add a bullet.
- **Drag a section** (by its handle) to move it up, down or into the other column.
- **Hover a section** for a mini toolbar: ✚ add item · 👁 hide · ⧉ duplicate · 🗑 delete · ↔ move to sidebar.
- **"+" between sections** opens a menu of sections to add (Projects, Awards, Languages, custom…).
- Side drawer with big, simple controls:
  - **Colours**: palette swatches; click one and the whole CV changes. A "🎲 Shuffle" button tries a
    new palette.
  - **Fonts**: font pairs shown as "Aa" tiles.
  - **Layout**: thumbnails (one column, left sidebar, right sidebar, header band, timeline). Click to switch;
    content flows into the new layout automatically.
  - **Spacing**: one slider from "compact" to "airy".
  - **Photo**: on or off, with the frame shape (circle, rounded, hexagon).
  - **Decorations**: drag shapes, dividers and icons onto the page.
- **"Open in Designer"** for full control (layers, exact sizes, placeholders).
- Changes in Restyle mode update the **design** and the **content** separately, so a new purpose
  or a new template can still be applied later without losing work.

#### Mode 3: Blank canvas (start from scratch) [M]

- Choose a paper size, then either a completely empty page or an empty **layout skeleton** (columns only).
- Left panel = an **element tray** like a sticker book: Text, Your fields (name, photo, email…),
  Sections (Experience, Education…), Shapes, Icons, Lines, Skill bars, QR code, Images.
- **Drag from the tray onto the page.** Fields fill with your real data immediately, or with sample
  data if your profile is empty.
- Snapping, smart guides and alignment, so things line up without effort.
- When finished, press **"Save as my template"** to reuse it for other CVs and purposes.

#### Mode 4: Use this look (template from a file) [M for PDF/Word, V1 for images]

Upload a CV you like (a friend's, a sample from the internet, a university example) or a blank
template. The app **copies the design, not the person**.

1. **Upload** a PDF, Word file or image (PNG/JPG/screenshot), or paste an image.
2. **Analyse.** The app detects:
   - page size, margins and columns / regions
   - colours (background bands, heading colours, accent lines)
   - fonts (matched to the closest available open-licence font), sizes and weights
   - shapes, lines, dividers and the photo frame position
   - section headings and their style, and how each entry is laid out (title / org / date / bullets)
3. **Map.** A review screen shows the detected blocks with labels ("This looks like _Experience_").
   Drag a label to fix a wrong guess, or click **"Looks right"**.
4. **Remove their info.** All of the original person's text, photo and contact details are thrown
   away automatically. Only the layout and style are kept. Their data is never saved.
5. **Fill.** Your profile is poured into the new template. If you have more content than the original,
   sections grow or continue onto the next page; if you have less, empty parts disappear.
6. **Edit.** You land in Restyle mode with a fully editable template: change colours, shapes, and add
   or remove sections and info.

- How it works technically:
  - **PDF**: pdf.js gives text positions, fonts, sizes and colours, plus vector shapes and images
  - **Word**: page setup, styles, tables, columns and shapes are read from the file
  - **Image**: OCR (Tesseract.js) for text positions, plus colour-region detection for bands and
    shapes. This gives an approximate result, which the user can fine-tune
  - Optional AI vision (if AI is turned on) improves detection on complex designs
- Confidence meter ("We matched 90 % of this layout") with tips on what to fix by hand.
- Respect for others: the app shows a short note that it copies the _style only_, and that some paid
  or branded templates may not allow reuse.

#### Mode 5: Continue / open [M]

- Recent CVs shown as thumbnails on the home screen.
- Open a `.cvstudio.json` project file, a `.cvtemplate.json` template, or a JSON Resume file.

### 2.2 Switching between modes

- One CV, three views, switchable at any time with a toggle at the top: **Form** (text fields),
  **Page** (Restyle, edit on the CV) and **Designer** (full design control).
- **Change template / purpose** at any time; your content stays.
- **Save the current look as a template** from any mode.
- **Apply the look of one CV to another** ("copy style").

### 2.3 Ease of use: "as easy as a fun design app"

Rules every screen must follow:

1. **Two clicks to a first CV.** Choose a template and purpose, and the CV appears with your data (or sample data).
2. **Drag, don't type.** Sections, elements, colours (drag a swatch onto any element), photos
   (drop a file onto the frame) and files (drop anywhere to import).
3. **Everything is visible and clickable on the page.** No hidden menus for common actions.
4. **Instant preview.** Hovering a colour, font or layout previews it before you click.
5. **Undo is always one click away** (and Ctrl+Z). Mistakes are never permanent; there is a visible history.
6. **Smart helpers.** Auto-align, auto-fit to the page, auto-contrast for text on coloured shapes,
   and "Fix it" buttons on every warning.
7. **Fun touches.** Shuffle palette 🎲, "Surprise me" layout, sticker-style element tray,
   smooth animations, and a small celebration when the CV is 100 % complete.
8. **Big friendly targets** that work with touch on phones and tablets.
9. **Plain words.** "Add section", "Change colours", "Download" (not "Export artefact").
10. **Guided first visit**: a 3-step tour that can be skipped, and examples in empty states.

### 2.4 Made for everyone: from first-time phone users to experts

Research shows that the biggest barrier to using the internet in Bangladesh is **digital skills**,
followed by data cost and device cost. Smartphone ownership is much lower in rural areas and among
women (GSMA / World Bank / UNICEF, see sources). So the app must work for people who rarely use a
phone for more than calls or messaging, on cheap phones, with little data. It must still be powerful
for experienced users.

#### 2.4.1 Who we design for

| Level                              | Example person                                                                  | What they need                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **A. New to phones and computers** | Rural job seeker, factory worker, driver, older adult, someone who reads little | Bangla, pictures, voice, one question at a time, nothing to "break", a helper if needed |
| **B. Everyday phone user**         | Most students, people who use Facebook and messaging apps                       | Quick, guided, mobile-first; share by messaging app                                     |
| **C. Confident computer user**     | Graduates, office workers                                                       | Templates, purposes, tailoring, versions                                                |
| **D. Expert / designer**           | Designers, researchers, career counsellors                                      | Full designer, shortcuts, precise control, bulk work                                    |

#### 2.4.2 Three levels of the same app: Easy · Standard · Pro

The app asks once, with three picture cards: **"How do you want to make your CV?"**
🙂 _Make it for me (easy)_ · 👍 _Guide me (standard)_ · 🛠 _I'll do it myself (pro)_.
The level can be changed at any time from the top bar. It changes **how much is shown**, not what
is possible (progressive disclosure). The CV data is the same in all levels.

|                     | Easy                               | Standard                     | Pro                                   |
| ------------------- | ---------------------------------- | ---------------------------- | ------------------------------------- |
| Screens             | One question per screen            | Short sections               | Full editor, all panels               |
| Input               | Tap pictures, yes/no, voice        | Forms with examples          | Forms, in-page editing, paste, import |
| Design              | 3 ready looks, one tap             | Templates + colours + layout | Full Designer                         |
| Text size / buttons | Large (≥ 60 px buttons)            | Normal (≥ 48 px)             | Compact option                        |
| Words               | Very plain ("Work you have done")  | Plain                        | Standard CV terms                     |
| Help                | Read aloud + video on every screen | Tips                         | Shortcuts list                        |

#### 2.4.3 Easy mode in detail (level A)

**Language and reading**

- [M] **Bangla first** option on the very first screen (flag + spoken word), with English a tap away.
  Bangla numerals optional.
- [M] Every screen has **🔊 Listen**: the question is read aloud with the browser's speech feature
  (Bangla voice where the phone has one, otherwise English).
- [M] Icons + pictures + very short text on every choice. The same icon always means the same thing.
- [M] Short sentences, one instruction at a time (W3C cognitive accessibility patterns).

**Answering without typing**

- [M] **Pick, don't type.** Most answers are picture tiles or yes/no:
  "Which work have you done?" → tiles: Driver, Tailor / Sewing, Electrician, Shop / Sales, Cook,
  Security guard, Cleaner, Caregiver, Farmer, Delivery, Teacher / Tutor, Office helper, Mechanic, Other.
- [M] **Job starter packs.** Picking a role fills in typical skills and duty sentences. The person just
  ticks the ones that are true ("✔ I can drive a car", "✔ I have a driving licence").
- [M] **Answers are bilingual**: every ticked item has a ready Bangla and English version, so a person
  who answers in Bangla still gets a correct **English CV** (and a Bangla one).
- [M] **🎤 Speak instead of typing** for free text (name, address, "tell us about your work").
  It uses the browser's speech recognition where supported, and otherwise reminds the person that
  the phone keyboard's microphone works too. Bangla support depends on the phone and browser, so
  the app checks it and falls back gracefully.
- [M] Simple pickers: year wheels instead of calendars, number pad for phone numbers, country code
  pre-filled (+880).
- [V1] **Snap a photo** of an old CV, certificate or ID-style details to read text (OCR), with a
  confirm screen. No ID numbers are stored unless the person chooses.
- [V1] Optional AI (if turned on): "Tell me about yourself" by voice → the app turns it into CV sections.

**Photo**

- [M] Take a selfie in the app with a face guide, auto-crop, brighten and plain background option.

**Never lost, never broken**

- [M] Every answer saves instantly. Closing the app and coming back continues at the same question.
- [M] Big **Back** button on every screen; nothing is ever deleted without a clear "Are you sure?" with pictures.
- [M] No account, no password, no email needed.

**Finishing**

- [M] One big **"Get my CV"** screen with picture buttons:
  📲 _Send on WhatsApp / Messenger_ (uses the phone's share sheet), 💾 _Save to phone (PDF)_,
  🖼 _Save as picture_, 🖨 _Print at a shop_ (PDF plus a QR code a shop can scan to download it).
- [M] A spoken and written summary: "Your CV is ready. It has 1 page."

#### 2.4.4 "No experience? No problem." path (levels A and B)

- [M] The app never shows an empty "Experience" section. It asks gentle questions instead:
  "Have you ever helped in a family business?", "…volunteered?", "…tutored someone?",
  "…organised an event at school, mosque, temple or club?", "…played in a team?", "…looked after family?"
- [M] Each "yes" becomes a **transferable skill** with a ready sentence (for example responsibility,
  money handling, teamwork, customer service, time management).
- [M] A **skills-first CV** format is chosen automatically when work history is short.
- [M] Study projects, courses, certificates and training (for example government or NGO skills
  training) are given more space.
- [V1] Career-gap helper: suggests how to describe a break (study, family care, health, travel)
  briefly and positively, without forcing details.

#### 2.4.5 More purposes for everyone (added to the purpose engine, section 4.2)

| Purpose                                              | Notes                                                                                                                                         |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Skilled / trade job**                              | Skills and licences first; certificates; short and clear; photo common                                                                        |
| **Overseas employment** (Gulf, Malaysia, Singapore…) | Passport details (optional, shown only if the person chooses), trade skills, trade-test certificates, languages, previous countries worked in |
| **First job / school leaver**                        | Education, training, transferable skills                                                                                                      |
| **Part-time / tuition / freelance**                  | Subjects, availability, contact, short                                                                                                        |

#### 2.4.6 Helper mode (assisted use) — DROPPED (decision 9)

For UDC operators, teachers, NGO staff and career offices who make CVs for other people.

- Make and keep **several people's CVs** on one device, each in a separate folder.
- **Consent screen** read aloud to the person before starting.
- "Print and clear" button: prints or shares, then deletes that person's data from the device.
- Optional **kiosk mode**: data is cleared automatically after a set time.
- Share an unfinished CV with the person through a QR code or file, so they can finish it on their own phone.
- Simple printed guide and short videos for helpers.

#### 2.4.7 Pro tools for experienced users (level D)

- [V1] Command search (Ctrl + K): "add section", "change font", "export Word"…
- [V1] Keyboard shortcuts for everything, with a cheat sheet (press ?).
- [V1] Paste text or Markdown and have it split into entries automatically.
- [V1] Bulk edit (change date format everywhere, replace a word in all CVs).
- [V1] Precise designer values (mm/pt), alignment and distribution, and copy-paste styles.
- [L] Custom CSS for templates, and template variables for institutions.

#### 2.4.8 Cheap phones and little data

- [M] **Lite by default.** The first screen loads fast on a slow 3G connection and an entry-level
  Android phone (1–2 GB RAM). Budget: Easy mode loads ≤ 250 KB of compressed code on first visit;
  the Designer, OCR, PDF reader and AI parts load only when needed.
- [M] **Works offline** after the first visit (installable web app). A CV can be made without internet.
- [M] Fonts are subsetted (only needed characters) and cached; images in the template gallery load
  only when tapped in **Data saver** mode.
- [M] Shows the download size before loading a big optional part ("Designer – 1.2 MB, download?").
- [V1] Works in the browser apps commonly used on cheap phones (Chrome, Samsung Internet, Opera Mini
  fallback page with the basic form).

#### 2.4.9 Accessibility for all

- [M] WCAG 2.2 AA, plus W3C cognitive accessibility patterns (clear words, one instruction at a time,
  consistent help, easy error recovery).
- [M] Text size control (A / A+ / A++), high-contrast theme, dark theme, reduced-motion setting,
  and an easy-to-read font option.
- [M] Screen reader and keyboard support across the app; the produced PDF is tagged with a correct
  reading order where the PDF engine allows.
- [M] Touch targets at least 48 px (60 px in Easy mode), with simple gestures only (tap, drag) and
  no hidden swipe-only actions.
- [M] Colour is never the only signal (icons and words too).

#### 2.4.10 Trust and safety

- [M] One-line privacy promise with a lock icon on every screen: "Your CV stays on your phone."
- [M] The app never asks for money and shows a warning about job scams and fake agents
  ("Never pay to get a job", "Keep your NID and passport numbers private").
- [M] Sensitive details (NID, passport, religion, marital status) are **off by default** and only
  added if the person chooses, with a short note on when they are usually asked for.

#### 2.4.11 Measuring that it is easy

- Test with real people from each level (A–D and helpers) before each release, including rural and
  women users, on real cheap phones.
- Targets: a level-A user makes a first CV in **≤ 10 minutes** without help; ≥ 90 % of test users finish
  a CV; System Usability Scale score ≥ 80.
- Privacy-safe, anonymous counters only (for example how many CVs were finished per mode), no personal data.

---

## 3. Users and main use cases

| User                                           | Main need                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------- |
| Undergraduate student                          | First CV, internship applications, little experience                         |
| Fresh graduate                                 | Job applications, ATS-safe CV, many versions                                 |
| Master's or PhD applicant                      | Academic CV for scholarships and admissions (Chevening, DAAD, Fulbright…)    |
| Researcher                                     | Long academic CV with publications, grants and talks                         |
| Professional                                   | Tailored CV per job, cover letters, tracking                                 |
| Designer or creative                           | Visually distinctive CV, custom layout                                       |
| Career counsellor or university club           | Shared institution templates and branding                                    |
| Person new to phones / computers               | Bangla, pictures, voice, one question at a time (see 2.4)                    |
| Skilled or trade worker, overseas job seeker   | Short skills-first CV, licences and certificates, passport details by choice |
| Person with no work experience or a career gap | Transferable skills, skills-first format                                     |

Main use cases:

1. Build a CV from a built-in template in under 10 minutes.
2. Import an old CV (PDF, DOCX, LinkedIn export, JSON Resume) and fix the parsed fields.
3. Pick a purpose ("Scholarship – Master's") and get a restructured CV automatically.
4. Paste a job or scholarship post and get a tailored version with a match score.
5. Design a personal template: colours, fonts, shapes, icons, photo frame, and placeholders.
6. Save, duplicate and version CVs; export PDF and DOCX; share a link.
7. Write a matching cover letter or statement of purpose in the same style.

---

## 4. Functional requirements

Priority key: **[M]** = MVP (first release) · **[V1]** = version 1 · **[L]** = later.

### 4.1 Master profile (content)

- [M] Personal details: name, headline, email, phone, location, photo, links (LinkedIn, GitHub, Google
  Scholar, ORCID, portfolio, other) and date of birth or nationality where the region expects them.
- [M] Every section from the reference site (section 1.1) plus: Courses, Thesis, Conferences and Talks,
  Grants and Funding, Teaching Experience, Patents, Memberships, Extracurricular, Portfolio items.
- [M] **Custom sections** with any title and any fields.
- [M] Each entry has optional **tags** (for example `data-science`, `leadership`, `research`) and a
  **relevance per purpose** (always / job / scholarship / internship / hide). The purpose engine uses these.
- [M] Rich text for descriptions: bold, italic, links and bullet lists. No arbitrary HTML.
- [M] Several **variants per entry**: a short and a long version of a bullet, so one entry can fill a
  one-page job CV or a three-page academic CV.
- [M] Drag to reorder entries and sections.
- [M] Required-field checks (name, email, at least one education entry) and format checks (email,
  phone, URL, date ranges).
- [V1] Skill levels (optional), shown as text, dots or bars depending on the design.
- [V1] Multiple languages per profile, such as English and Bangla, with full Unicode and Bangla fonts.
- [L] Right-to-left support (Arabic, Urdu).

### 4.2 Purpose engine (redesign by purpose)

The user picks a **purpose profile**. The engine builds a tailored CV from the master profile. It is
rule-based and runs offline. AI is optional (section 4.6).

Built-in purpose profiles:

| Purpose                          | Section order (summary)                                                                                                         | Length                 | Notes                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------- |
| **Job – corporate**              | Summary → Experience → Skills → Projects → Education → Certifications                                                           | 1 page (2 if 8+ years) | ATS-strict: single column, standard headings, no photo by default |
| **Job – tech**                   | Summary → Skills → Experience → Projects → Education                                                                            | 1 page                 | Highlights GitHub and project links                               |
| **Internship**                   | Education (GPA, courses) → Projects → Experience → Skills → Activities                                                          | 1 page                 | Leads with education and transferable skills                      |
| **Scholarship – Master's**       | Education → Research or Academic Projects → Experience → Leadership & Community → Awards → Test Scores → Languages → References | 2 pages                | Leadership and impact matter (Chevening style); test scores shown |
| **Scholarship – PhD / research** | Research Interests → Education → Publications → Research Experience → Conferences → Grants → Teaching → Skills → References     | 2–5 pages              | Academic CV style; publications listed in a citation style        |
| **University admission**         | Education → Test Scores → Awards → Projects → Activities                                                                        | 1–2 pages              | Undergraduate and graduate variants                               |
| **Academic job / postdoc**       | Research → Publications → Teaching → Grants → Service                                                                           | No limit               |                                                                   |
| **Europass (EU)**                | Europass section order and language-skill grid (CEFR)                                                                           | 2 pages                | For Erasmus+ and EU applications                                  |
| **Creative / portfolio**         | Free order                                                                                                                      | 1 page                 | Visual designs allowed; ATS warning shown                         |
| **Government / NGO**             | Detailed experience with dates, duties and references                                                                           | 2+ pages               |                                                                   |
| **Custom**                       | User-defined rule set                                                                                                           |                        | Saved and reused                                                  |

What a purpose profile controls:

- [M] Which sections appear, their order, and their **heading names** (for example "Experience" vs
  "Professional Experience" vs "Research Experience").
- [M] Which entries appear (by tag or relevance) and how many per section (for example the 3 most recent jobs).
- [M] Which **variant** (short or long) of each bullet to use.
- [M] Target page count. **Auto-fit** shrinks spacing and font size within limits, then drops
  low-priority items, and tells the user what it dropped.
- [M] Photo on or off, date format, and whether to show date of birth or nationality (by region).
- [M] An **ATS strictness** level that limits which designs are suggested.
- [M] A **checklist** per purpose, for example: Scholarship – "Add test scores", "Add at least one
  leadership example", "Include 2 referees".
- [V1] **Target post**: paste a job or scholarship description. The engine extracts keywords and
  requirements, reorders and ranks entries by relevance, and shows a **match score** with missing keywords.
- [V1] **Region presets**: US (no photo, Letter, 1 page), UK and EU (A4, Europass option),
  Bangladesh and South Asia (photo common, more personal details), Japan, Germany (Lebenslauf style).
- [V1] **Side-by-side view**: the same profile shown as Job vs Scholarship, with differences highlighted.
- [L] Scholarship-specific presets (Chevening, DAAD, Fulbright, Erasmus Mundus, MEXT, GKS, Commonwealth)
  with their known requirements. Each preset is a rule set plus a checklist, kept as data that is easy to update.

### 4.3 Template Designer (design your own format)

This is the main new feature. Users build templates visually. A template is a JSON document, not code.

**Editor**

- [M] A page canvas at real size (A4 or Letter) with zoom, rulers, margins and a **grid with snapping**.
- [M] **Layout regions**: header, sidebar (left or right), main column, footer, and full-bleed
  background. Choose a preset layout (1 column, 2 columns 30/70, 2 columns 40/60, header band +
  2 columns…) and then adjust the region sizes by dragging.
- [M] **Elements** to add:
  - Text box (static text)
  - **Placeholder** (data-bound field, see below)
  - **Section block**: a repeating block that renders one CV section using an _entry style_
  - Shapes: rectangle, rounded rectangle, circle, line, divider, triangle and blob, with fill,
    stroke, opacity and corner radius
  - Icons (open-licence icon set) for contact details and section headings
  - Image or photo frame (circle, rounded, square, hexagon) with a border
  - Skill visuals: dots, bars, rings or chips
  - QR code (links to the portfolio or online CV)
- [M] Select, move, resize, rotate, align, distribute, bring forward or send back, group, lock and duplicate.
- [M] **Smart guides** (align to other elements and the page centre), undo and redo, and keyboard shortcuts.
- [M] **Layers panel** and **properties panel** (position, size, colours, borders, padding).
- [V1] Background patterns and gradients, and a header band with a curve or diagonal shape.
- [L] Free-form SVG import for logos and decorations.

**Placeholders (data binding)**

- [M] Placeholders are written like `{{name}}`, `{{headline}}`, `{{email}}`, `{{photo}}` and dropped
  from a "Fields" panel.
- [M] A **section block** binds to a section (for example `experience`) and repeats an **entry
  layout** for each item. The entry layout itself has placeholders: `{{role}}`, `{{org}}`,
  `{{start}}–{{end}}`, `{{location}}`, `{{bullets}}`.
- [M] Conditional display: hide an element when its field is empty (for example no photo, no LinkedIn).
- [M] **Flow sections**: section blocks inside a region flow top to bottom and continue onto the next
  page. Long CVs never overflow a fixed box.
- [V1] Format filters: `{{start | date:"MMM YYYY"}}`, `{{name | upper}}`, `{{skills | join:" · "}}`.
- [V1] **Section slots**: a template can say "main column gets whatever sections the purpose puts
  here", so one design works for every purpose.

**Theme and style**

- [M] **Theme tokens**: primary, secondary and accent colours, text, muted text, background, and
  heading style. Change a token and the whole design updates.
- [M] **Palette presets** and a colour picker. A built-in **contrast check** warns when text is hard to read.
- [M] Fonts: a curated list of open-licence fonts, bundled locally, including Bangla fonts. Choose
  heading and body fonts, sizes, line height and letter spacing.
- [M] Heading styles: underline, side bar, filled band, small caps, or with an icon.
- [M] Spacing presets (compact / normal / airy) and page margins.
- [V1] "Generate palette from one colour" and "pick colours from my photo or logo".

**Template management**

- [M] Save, rename, duplicate and delete templates. "Start from a built-in template" gives an editable copy.
- [M] Import and export a template as a `.cvtemplate.json` file to share with friends.
- [M] **ATS-safety indicator** on every template (green / amber / red) with the reasons, for example
  "two columns", "text inside shapes", "icons used as headings". A one-click **ATS twin** makes a
  plain single-column version with the same content.
- [L] Community template gallery with submission, rating and moderation.

### 4.4 Built-in templates

- [M] At least **15 original templates**, all made with the Designer so users can edit them:
  - ATS: Classic, Modern Minimal, Compact Dense, Tech
  - Academic: LaTeX-like, Research Long-form, Admissions
  - Scholarship: Leadership-focused, Study Abroad
  - Internship / Student: Fresh, Project-first
  - Visual: Sidebar Dark, Header Band, Timeline, Infographic (shapes and skill rings)
  - Regional: Europass-style, South Asia job format (photo, personal details)
- [M] Gallery with a live preview of **your own data**, not only sample text, plus filters (purpose,
  ATS-safe, 1 or 2 columns, photo).
- [M] "Show photo" and colour-variant toggles in the gallery.

### 4.5 Editing experience

- [M] Split screen: form on the left, **live preview** on the right. On phones, tabs (Edit / Preview).
- [M] **Click on the preview to edit** that field in place.
- [M] Page-break preview and an overflow warning ("4 lines over page 1").
- [M] Autosave to the device, with a status ("Saved 2 s ago").
- [M] Undo and redo across the whole document.
- [M] Spell check through the browser, plus a list of weak phrases ("responsible for", "helped with")
  with suggestions.
- [V1] Bullet helpers: action-verb suggestions, "add a number" hints, and a length warning.
- [V1] Section tips and examples for each purpose (what a good scholarship leadership bullet looks like).
- [V1] Keyboard-only use and screen-reader labels (see section 5.4).

### 4.6 Smart assistance

Two tiers. The rule-based tier works offline and for free. The AI tier is optional and turned on by the user.

**Rule-based (offline)**

- [M] **CV check**: completeness, length, page fit, date gaps, inconsistent date formats, missing
  contact details, overused words, bullets without numbers, passive voice hints, and file-name advice.
- [M] **Job or scholarship match**: keyword extraction from a pasted post, match %, found and
  missing keywords, and years of experience or degree required.
- [V1] OCR of a screenshot of a job post (Tesseract.js, loaded only when needed).

**AI (optional, the user opts in)**

- [V1] Rewrite a bullet (shorter, stronger, quantified, or in a scholarship tone).
- [V1] Write a summary or a research-interest statement from the profile.
- [V1] Tailor for a post: suggest which entries to emphasise and suggest reworded bullets. Changes are
  shown as a **diff** and the user accepts or rejects each one. Nothing changes without consent.
- [V1] Cover letter, motivation letter and statement of purpose drafts.
- [V1] Better import: AI-assisted parsing of messy PDFs.
- Privacy rule: text is sent to the AI only when the user presses an AI button, and the screen shows
  what will be sent. The user can also bring their own API key.

### 4.7 Import

- [M] Import PDF (text-based) and DOCX, parse into fields, and show a **review screen** before saving.
- [M] Import and export **JSON Resume** (the open standard), so data moves to and from other tools.
- [M] Import a CV Builder project file.
- [V1] LinkedIn data export (ZIP / CSV).
- [V1] Import from Europass XML.

### 4.8 Export and sharing

- [M] **PDF** with selectable, searchable text and clickable links. The PDF contains real text, not an
  image, so ATS can read it. Fonts are embedded.
- [M] **DOCX** for the ATS-safe layouts. For complex custom designs, warn that Word output is simplified.
- [M] Paper size A4 / Letter; file name helper (`Firstname_Lastname_CV_Purpose.pdf`).
- [M] **Plain-text preview** ("what an ATS sees") to check the reading order.
- [V1] PNG image (for social media) and Markdown or plain text.
- [V1] JSON Resume export.
- [L] **Share link** to an online CV page (needs the optional backend) with view counts, an expiry
  date and an optional password.
- [L] Personal one-page website generated from the profile.

### 4.9 Documents and versions

- [M] Several CVs per profile. Each one = purpose + design + overrides.
- [M] Duplicate a CV and name it, for example "Chevening 2027" or "Google SWE Intern".
- [M] **Overrides**: change a bullet only in this CV, without changing the master profile, or push the
  change back to the master.
- [V1] Version history with restore.
- [V1] **Cover letter / SOP builder** that uses the same theme as the CV.
- [V1] **Application tracker**: organisation, role or scholarship, deadline, status (planned → applied →
  interview → offer or rejected), which CV and letter were sent, notes and reminders.
- [V1] **Deadline calendar** for scholarships and jobs, with .ics export.

### 4.10 Opportunity directory (from the reference site, improved)

- [V1] Scholarship directory kept as editable data: name, country, level, typical requirements, usual
  deadline month, official link, and the matching purpose preset. Filters: level, country, field and
  funding (full or partial).
- [V1] "Scholarships that suit my profile" scoring, using level, GPA, test scores, experience years and field.
- [V1] Job-site and internship-site directory grouped by region and type.
- Safety notices: "never pay to apply" and "always check the official page".

### 4.11 Saving and accounts

- [M] **Local-first**: all data is kept in the browser (IndexedDB). It works offline and needs no account.
- [M] Save and open a **project file** (`.cvstudio.json`) as a backup or to move between devices.
- [M] "Clear all my data" button.
- [L] Optional account with cloud sync (end-to-end encrypted), for multiple devices and share links.

### 4.12 Internationalisation

- [M] Interface in English, built so that new languages can be added.
- [V1] Bangla interface, and Bangla CV content with correct fonts in the PDF.
- [V1] Localised section headings (the CV language can differ from the interface language).
- [L] RTL languages.

---

## 5. Non-functional requirements

### 5.1 Privacy and security

- No CV data leaves the device unless the user exports it, uses an AI feature, or uses a share link.
- No third-party trackers. If analytics are used, they are anonymous and cookieless.
- Imported files are parsed in the browser. Rich text is sanitised. Uploaded SVGs are sanitised.
- AI requests go through a small proxy that does not log, or straight to the provider with the user's own key.

### 5.2 Performance

- First load under 2 s on a mid-range phone over 4G (code-split; the designer, OCR and PDF parser load only when needed).
- Live preview updates in under 100 ms after typing.
- PDF export in under 3 s for a 2-page CV.

### 5.3 Output quality

- The PDF looks the same as the preview (same layout engine, bundled fonts).
- Text in the PDF is selectable, and the reading order is correct for ATS.
- Print-accurate units (mm / pt) inside the designer.

### 5.4 Accessibility and usability

- WCAG 2.2 AA for the app interface: keyboard navigation, focus states, labels and contrast.
- Works on phones (form and preview tabs; the designer has a simplified touch mode).
- First-run guide (3 steps) and empty states that explain what to do next.
- Clear, plain-language wording throughout.

### 5.5 Reliability

- Autosave with crash recovery.
- Project files carry a schema version, and older files migrate automatically.
- If an optional service (AI, OCR, counter) is down, everything else still works.

### 5.6 Maintainability

- TypeScript everywhere, with a strict data schema (validated on import).
- Templates, purposes and scholarships are **data files**, so adding one needs no code change.
- Unit tests for the purpose engine, auto-fit and import parsers; visual regression tests for templates.

---

## 6. Proposed architecture

### 6.1 Technology (proposal, open to change)

| Concern       | Choice                                                                                                                                           | Why                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language      | TypeScript                                                                                                                                       | Safety for a complex data model                                                                                                                                                         |
| UI            | React + Vite                                                                                                                                     | Large ecosystem, fast build                                                                                                                                                             |
| State         | Zustand + Immer, with undo history                                                                                                               | Simple, supports undo and redo                                                                                                                                                          |
| Styling (app) | Tailwind CSS + Radix UI primitives                                                                                                               | Accessible components                                                                                                                                                                   |
| Storage       | IndexedDB through Dexie                                                                                                                          | Local-first, large capacity                                                                                                                                                             |
| Designer      | **DOM / SVG-based editor** (react-moveable or a similar drag-resize-snap library)                                                                | The CV renders as real HTML and SVG, so the PDF keeps real, selectable text. Canvas libraries (Fabric.js, Konva) draw pixels, which would make text harder to export as selectable text |
| Rendering     | One renderer: template JSON + resolved content → HTML/CSS pages with paged layout                                                                | Preview and PDF are identical                                                                                                                                                           |
| PDF           | Browser print-to-PDF first (selectable text, embedded fonts); later a direct PDF engine (Paged.js or a headless renderer) for one-click download |                                                                                                                                                                                         |
| DOCX          | `docx` library, with ATS layouts mapped to Word styles                                                                                           |                                                                                                                                                                                         |
| Import        | pdf.js (PDF text), JSZip / mammoth (DOCX), Tesseract.js (OCR, lazy-loaded)                                                                       | All in the browser                                                                                                                                                                      |
| AI (optional) | Claude API through a tiny serverless proxy, or the user's own key                                                                                | Opt-in only                                                                                                                                                                             |
| Hosting       | Static hosting (GitHub Pages / Netlify / Vercel); optional serverless functions later                                                            | Free, simple                                                                                                                                                                            |
| PWA           | Service worker for offline use and install                                                                                                       | Works without internet                                                                                                                                                                  |

### 6.2 Main modules

```
app/
├─ profile/        Master profile editor and data schema
├─ purpose/        Purpose profiles, rule engine, match scoring, auto-fit
├─ designer/       Template editor (canvas, elements, layers, properties, themes)
├─ render/         Template + content → paged HTML (shared by preview and export)
├─ export/         PDF, DOCX, JSON Resume, PNG, plain text
├─ import/         PDF, DOCX, JSON Resume, LinkedIn parsers + review screen
├─ templatize/     "Use this look": detect layout, colours, fonts and shapes from a PDF / Word / image,
│                  strip the original person's data, build an editable template
├─ modes/          Home screen, Quick CV wizard, Restyle (edit-on-page), Blank canvas
├─ assist/         CV check (rules) and the optional AI client
├─ documents/      CV versions, cover letters, application tracker
├─ directory/      Scholarships and job sites (data-driven)
└─ storage/        IndexedDB, project files, schema migrations
```

### 6.3 Core data model (summary)

```text
Profile        { id, basics, sections[ Section ], languages[] }
Section        { id, type, title, entries[ Entry ], custom? }
Entry          { id, fields{}, bullets[ { short, long } ], tags[], relevance{ purpose → show/hide } }

Purpose        { id, name, sectionOrder[], headingNames{}, filters, maxPerSection{},
                 variant: short|long, pages, photo, dateFormat, atsLevel, checklist[] }

Template       { id, name, source: builtin|user|imported, page{ size, margins }, theme{ colors, fonts, spacing },
                 regions[ Region ], elements[ Element ], atsScore }
Element        { id, kind: text|placeholder|sectionBlock|shape|icon|image|skillVisual|qr,
                 frame{ x, y, w, h, rotate }, style{}, binding?, entryLayout?, showIf? }

CvDocument     { id, name, profileId, purposeId, templateId, overrides{}, targetPost?, history[] }
Application    { id, org, role, deadline, status, cvId, letterId, notes }
```

### 6.4 Render pipeline

```
Profile ──▶ Purpose engine ──▶ Resolved content ──▶ Template binding ──▶ Paged layout ──▶ Preview / PDF / DOCX
            (filter, order,     (exact sections      (placeholders,       (flow across
             variants, overrides) and bullets)         repeaters, theme)    pages, auto-fit)
```

---

## 7. Release plan

| Phase     | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MVP**   | Easy / Standard / Pro levels; Easy mode (Bangla, read aloud, voice input, picture tiles, job starter packs, bilingual answers, selfie photo, share / print screen); no-experience path; trade, overseas and first-job purposes; lite and offline; text size and high contrast; all five start modes (Quick CV, Restyle, Blank canvas, Use this look for PDF/Word, Continue); Form / Page / Designer view toggle; master profile, all sections plus custom ones; 6 purpose profiles (Job corporate, Job tech, Internship, Scholarship Master's, Scholarship PhD, Admission); 8 built-in templates; Designer with layouts, shapes, text, placeholders, section blocks, theme tokens, guides, undo; live preview; auto-fit; PDF + DOCX; JSON Resume and PDF/DOCX import; rule-based CV check and job match; local storage, project files; ATS indicator and ATS twin |
| **V1**    | Pro tools (command search, shortcuts, bulk edit, paste-to-split); snap a certificate (OCR); career-gap helper; Use this look for images and screenshots (OCR) and optional AI vision; all 15+ templates; target-post tailoring; region presets; side-by-side purpose view; optional AI features; cover letter / SOP; application tracker and deadline calendar; scholarship and job directories; version history; Bangla interface and content; PWA offline                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Later** | Share links with analytics, cloud sync, community template gallery, personal website, RTL, scholarship-specific presets, institution branding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

---

## 8. Feature checklist (quick view)

**Matches the reference site**

- [ ] Ready-made templates (12+ → we plan 15+)
- [ ] All standard and academic sections
- [ ] A4 / Letter, 1–2 pages, auto-fit
- [ ] PDF and Word export
- [ ] Import old CV (PDF / Word)
- [ ] Save / open drafts, remember on device
- [ ] CV check against a job post (with OCR)
- [ ] Scholarship list, deadlines, "matches my CV"
- [ ] Job-site directory
- [ ] Fully private, in-browser

**New in CV Builder**

- [ ] Easy / Standard / Pro levels, switchable at any time
- [ ] Easy mode: Bangla first, read aloud, speak instead of typing, picture tiles, yes/no questions
- [ ] Job starter packs (driver, tailor, electrician, sales…) with tick-to-add skills and duties
- [ ] Answer in Bangla, get an English CV too (bilingual pick lists)
- [ ] Selfie photo with auto-crop and plain background
- [ ] Share on WhatsApp / Messenger, save as picture, print at a shop with a QR code
- [ ] "No experience? No problem" path with transferable skills and skills-first format
- [ ] Trade job, overseas job, first job and part-time / tuition purposes
- [ ] Pro tools: command search, shortcuts, bulk edit, paste-to-split
- [ ] Lite and offline on cheap phones and slow data; data saver
- [ ] Text size, high contrast, easy-read font, screen reader and keyboard support
- [ ] Scam warnings; sensitive details off by default
- [ ] Five start modes: Quick CV · Restyle my CV · Blank canvas · Use this look · Continue
- [ ] Switch between Form, Page (edit on the CV) and Designer views at any time
- [ ] Click-to-edit text and drag-to-move sections directly on the CV
- [ ] Hover toolbar on each section: add, hide, duplicate, delete, move to sidebar
- [ ] One-click colour palettes, font pairs, layouts and spacing, with a shuffle button
- [ ] Sticker-style element tray; drag fields, sections, shapes and icons onto the page
- [ ] Upload any CV or blank template → copy its look → fill with your info → edit
- [ ] Original person's info removed automatically; only layout and style are kept
- [ ] Copy the style of one CV onto another; save any look as a template
- [ ] One master profile → many CVs
- [ ] Purpose engine: Job / Tech job / Internship / Scholarship (Master's, PhD) / Admission / Academic / Europass / Creative / Government / Custom
- [ ] Automatic restructure: section order, headings, entry selection, short or long bullets, page target
- [ ] Per-purpose checklists and tips
- [ ] Target-post tailoring with match score and ranking
- [ ] Region presets (US, UK/EU, Bangladesh/South Asia, Germany, Japan)
- [ ] Visual Template Designer: layouts, shapes, icons, photo frames, skill visuals, QR codes
- [ ] Placeholders and repeating section blocks, with conditions and filters
- [ ] Theme tokens, palettes, contrast check, fonts including Bangla
- [ ] Smart guides, layers, undo / redo, keyboard shortcuts
- [ ] Template import / export and sharing
- [ ] ATS-safety score and one-click ATS twin
- [ ] "What an ATS sees" plain-text view
- [ ] Click-to-edit on the preview
- [ ] Bullet variants and per-CV overrides
- [ ] Optional AI writing help with accept / reject diffs
- [ ] Cover letter and SOP builder in matching style
- [ ] Application tracker and deadline calendar
- [ ] JSON Resume and LinkedIn import
- [ ] Version history
- [ ] PWA offline mode, mobile-friendly, WCAG AA

---

## 9. Decisions (answered by the owner, 2026-10-21)

| #   | Question                                 | Decision                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Where to build                           | **A dedicated repository**: `MHTutul/My-CV-Builder` (deployed to https://mhtutul.github.io/My-CV-Builder/)                                                                                                                                                                                                                                                                                                           |
| 2   | Tech stack                               | **React + TypeScript + Vite**                                                                                                                                                                                                                                                                                                                                                                                        |
| 3   | AI features                              | **Offline first; opt-in AI added in V1**                                                                                                                                                                                                                                                                                                                                                                             |
| 4   | Accounts and data                        | **Device only** (no sign-up; backup by project file)                                                                                                                                                                                                                                                                                                                                                                 |
| 5   | Audience                                 | **Bangladesh first, built global-ready** (Bangla, local formats and scholarships first; other regions easy to add)                                                                                                                                                                                                                                                                                                   |
| 6   | Hosting                                  | **GitHub Pages**                                                                                                                                                                                                                                                                                                                                                                                                     |
| 7   | Use this look from images                | **PDF / Word in the MVP; approximate image copying in V1**                                                                                                                                                                                                                                                                                                                                                           |
| 8   | Easy mode job tiles (MVP)                | **All four groups**: trades and services (driver, electrician, mechanic, plumber, cook, security guard, cleaner, delivery); garments and factory (sewing operator, tailor, quality checker, helper, machine operator); shop, office and care (shop / sales, office helper, receptionist, caregiver, nurse aide, tutor / teacher); overseas work trades (construction, welding, housekeeping, hospitality, farm work) |
| 9   | Helper mode (UDCs, NGOs, career offices) | **Not a goal.** Section 2.4.6 is dropped from the plan                                                                                                                                                                                                                                                                                                                                                               |

## 10. Research sources

- Reference site: [Easy CV Builder](https://showrov16.github.io/easycvbuilder/) and its public README / source
- Resume builder market and features: [Geekflare – best resume builders 2026](https://geekflare.com/guides/best-resume-builders/), [Zety – best resume builders](https://zety.com/blog/best-resume-builders), [Recruitment.com – resume builders 2026](https://recruitment.com/recommendations/resume-builders-2026), [IBTimes – which tools help candidates get hired](https://ibtimes.com/best-resume-builders-2026-which-tools-actually-help-candidates-get-hired-3801914)
- Open source reference: [Reactive Resume](https://github.com/AmruthPillai/Reactive-Resume), [its JSON schema docs](https://docs.rxresu.me/guides/json-resume-schema)
- Academic CV and scholarships: [UW–Madison Writing Center – CV tips](https://writing.wisc.edu/handbook/cv/), [Ohio State – Resume or CV?](https://artsandsciences.osu.edu/sites/default/files/ResumeOrCV-WhichIsRightforMe-01-03-2018.pdf), [CSUMB – Academic resume and CV](https://csumb.edu/uroc/academic-resume-and-curriculum-vitae), [Techloy – CV for scholarship applications](https://www.techloy.com/how-to-write-an-academic-cv-or-resume-for-scholarship-applications-with-examples/)
- ATS formatting: [RecruitBPM – columns and ATS 2026](https://recruitbpm.com/?p=20244), [ATS Verification – format guide 2026](https://atsverification.com/blog/ats-friendly-resume-format-guide-2026/), [Hyring – ATS-friendly resume](https://hyring.com/jobseeker-toolkit/career-glossary/ats-friendly-resume)
- Europass and internships: [CV Genius – Europass CV](https://cvgenius.com/blog/cv-help/europass-cv), [Würzburg – tools for entering the labour market](https://www.hw.uni-wuerzburg.de/fileadmin/0603-intall/IO4_INTALL%40home/Employability/EMP_Tools_for_entering_the_labour_market_01.pdf)
- Editor libraries: [Konva FAQ](https://konvajs.org/docs/faq.html), [PkgPulse – Fabric vs Konva vs Pixi 2026](https://www.pkgpulse.com/guides/fabricjs-vs-konva-vs-pixijs-canvas-2d-graphics-2026)
- Tracking, cover letters, share links: [VisualCV review](https://dupple.com/reviews/visualcv), [Resumly – tracking applications](https://resumly.ai/blog/how-to-use-ai-tools-to-track-job-applications-effectively)
- Designing for everyone (low digital literacy, older adults, simple forms): [Dimagi – designing for low-literate users](https://dimagi.atlassian.net/wiki/x/-jPKfw), [Medhi et al. 2007 – text-free UIs](https://courses.cs.washington.edu/courses/cse490c/18au/readings/medhi-2007.pdf), [Making Sense – inclusive app for farmers](https://makingsense.com/blog/post/inclusive-design-app-case-study-for-farmers-in-emerging-markets), [Australian Government – inclusive design](https://www.digital.gov.au/search?page=66), [Leitão & Silva – touch targets for older adults](https://mural.maynoothuniversity.ie/6045), [Bentley UX Center – designing for seniors](https://www.bentley.edu/centers/user-experience-center/designing-mobile-experiences-seniors-mind), [GOV.UK – one thing per page](https://designnotes.blog.gov.uk/2015/07/03/one-thing-per-page/), [GOV.UK Design System – question pages](https://design-system.service.gov.uk/patterns/question-pages), [Nielsen – progressive disclosure](https://jakobnielsenphd.substack.com/p/progressive-disclosure), [W3C – Making content usable (cognitive accessibility)](https://www.w3.org/TR/2021/NOTE-coga-usable-20210429/)
- Bangladesh context: [TBS – GSMA report on smartphone and internet use](https://www.tbsnews.net/node/1013061), [Financial Express – bottom among 12 LMICs](https://thefinancialexpress.com.bd/national/bd-bottom-among-12-lmics-in-usage-of-phone-net), [Financial Express – data prices](https://thefinancialexpress.com.bd/views/columns/lowering-data-price-to-widen-internet-use), [UNICEF – digital mapping Bangladesh](https://clearinghouse.unicef.org/sites/ch/files/ch/teams-PD-C4D-Knowledge%20%20UNICEF-SAR%20Digital%20Mapping-BANGLADESH-2.0.pdf), [BIGD – Union Digital Centres](https://bigd.bracu.ac.bd/news/union-digital-centre-prioritising-governments-one-stop-rural-shop/)
- Voice and low-data tech: [MDN – Web Speech API](https://developer.mozilla.org/docs/Web/API/Web_Speech_API), [Bangla speech-to-text example](https://github.com/r-shafi/bangla-speech-to-text), [Twitter Lite PWA engineering](https://blog.x.com/engineering/en_us/topics/open-source/2017/how-we-built-twitter-lite), [BharatMatrimony low-bandwidth PWA](https://www.globaldatinginsights.com/news/bharatmatrimony-com-launches-new-progressive-web-app-for-low-bandwidth-areas/)
- Workers and people without experience: [Laborup – blue-collar resume prototype](https://nashville.aitinkerers.org/hackathons/h_qDGO8VLY8QE/entries/ht__3G4IgDJqcM), [WhatsApp resume chatbot](https://chatman.makerobos.com/pages/whatsapp-template-resume-chatbot), [Resume Genius – career gap example](https://resumegenius.com/resume-examples/stay-at-home-mom-resume-example), [Pongo – resume with no experience](https://www.pongoresume.com/blogPosts/290/writing-a-resume-when-you-have-no-experience.cfm)
