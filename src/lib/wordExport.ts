import { parseRich, plainText } from './richText';
import type { IParagraphOptions } from 'docx';
import { DEFAULT_THEME } from '../data';
import { withoutEmptyRows } from '../designStyles';
import { DEFAULT_SPEC, FONTS, type DesignSpec, type FontId } from '../designs/spec';
import { fontInfo } from '../fontCatalog';
import type { CVEntry, CVSection, CvDocument, DesignTable, PageSize, Profile, PurposeId } from '../types';
import { downloadBlob, getOrderedSections } from '../utils';

/** Word font name for a design font (Word substitutes a close one when it is missing). */
const wordFont = (id: FontId) => fontInfo(FONTS[id].family).word;
/** The design font matching a classic template's font. */
const themeFontId = (font: string): FontId =>
  (Object.keys(FONTS) as FontId[]).find((id) => FONTS[id].family === font) ?? 'inter';
/** Page sizes in twips (twentieths of a point). */
const PAGE_TWIPS: Record<PageSize, { width: number; height: number }> = {
  A4: { width: 11906, height: 16838 },
  Letter: { width: 12240, height: 15840 },
  Legal: { width: 12240, height: 20160 },
  A5: { width: 8391, height: 11906 },
};
const hex = (color: string) => color.replace('#', '').slice(0, 6).toUpperCase();
/** Points to Word half-points. Design sizes are points, as printed. */
const halfPoints = (pt: number) => Math.round(pt * 2);

/** The design a Word file follows: the CV's library design, or one matching a classic template. */
function wordDesign(document?: CvDocument): DesignSpec {
  if (document?.templateId === 'design' && document.design) return document.design;
  const theme = document?.theme ?? DEFAULT_THEME;
  const font = themeFontId(theme.font);
  return {
    ...DEFAULT_SPEC,
    layout: document?.templateId === 'sidebar-dark' ? 'sidebar-left' : 'single',
    header: document?.templateId === 'header-band' || document?.templateId === 'leadership' ? 'band' : 'left',
    photo: document?.showPhoto === false ? 'none' : 'circle',
    spacing: theme.spacing,
    fonts: { heading: font, body: font },
    colors: {
      ...DEFAULT_SPEC.colors,
      primary: theme.primary,
      accent: theme.accent,
      text: theme.text,
      muted: theme.muted,
      background: '#ffffff',
      sidebar: theme.primary,
      sidebarText: '#ffffff',
      header: theme.primary,
      headerText: '#ffffff',
    },
  };
}

async function imageRun(dataUrl: string, maxWidth: number) {
  const match = /^data:image\/(png|jpe?g|gif);base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;
  const data = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([data]));
  const scale = Math.min(1, maxWidth / bitmap.width);
  const size = { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) };
  bitmap.close();
  const type = match[1].toLowerCase() === 'png' ? 'png' : match[1].toLowerCase() === 'gif' ? 'gif' : 'jpg';
  return { type, data, transformation: size } as const;
}

/**
 * A Word document that follows the CV's design: colours, fonts, heading style, header band,
 * photo, and sidebar or two-column layouts (as a borderless table, so it stays editable).
 * Everything remains real, editable text.
 */
export async function exportDocx(
  profile: Profile,
  purposeId: PurposeId,
  pageSize: PageSize,
  filename: string,
  document?: CvDocument,
) {
  const docx = await import('docx');
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ImageRun,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableBorders,
    TableCell,
    TableRow,
    TabStopType,
    TextRun,
    WidthType,
  } = docx;
  type Block = InstanceType<typeof Paragraph> | InstanceType<typeof Table>;

  const designed = wordDesign(document);
  // The CV's text size setting applies to the Word file too.
  const scale = document?.textScale ?? 1;
  const spec = {
    ...designed,
    sizes: {
      name: designed.sizes.name * scale,
      heading: designed.sizes.heading * scale,
      body: designed.sizes.body * scale,
    },
  };
  const c = spec.colors;
  const headFont = wordFont(spec.fonts.heading);
  const bodyFont = wordFont(spec.fonts.body);
  const space = { compact: 0.7, normal: 1, airy: 1.3 }[spec.spacing];
  const page = PAGE_TWIPS[pageSize];
  const margin = Math.round(spec.margin * 15);
  const contentWidth = page.width - margin * 2;
  const twoColumns = spec.layout !== 'single';
  const sideWidth =
    spec.layout === 'split'
      ? Math.round(contentWidth * 0.38)
      : Math.round(contentWidth * (spec.sidebarWidth / 100));
  const mainWidth = twoColumns ? contentWidth - sideWidth : contentWidth;
  const sections = getOrderedSections(profile, purposeId, document);
  const side = twoColumns ? sections.filter((section) => spec.sidebarSections.includes(section.type)) : [];
  const main = sections.filter((section) => !side.includes(section));
  const contactInSide = twoColumns && spec.contact === 'sidebar' && spec.layout !== 'split';
  const sideIsDark = spec.layout !== 'split';
  const textColor = (inSide: boolean) => hex(inSide && sideIsDark ? c.sidebarText : c.text);
  const mutedColor = (inSide: boolean) => hex(inSide && sideIsDark ? c.sidebarText : c.muted);

  const run = (text: string, options: Record<string, unknown> = {}) =>
    new TextRun({ text, font: bodyFont, size: halfPoints(spec.sizes.body), ...options });
  /** CV text with its styled words (bold, italic, underline, colour, size) and line breaks. */
  const richRuns = (text: string, options: Record<string, unknown> = {}) => {
    const base = typeof options.size === 'number' ? options.size / 2 : spec.sizes.body;
    let lineBreak = false;
    const runs: InstanceType<typeof TextRun>[] = [];
    for (const piece of parseRich(text)) {
      if (piece.text === '\n') {
        lineBreak = true;
        continue;
      }
      runs.push(
        run(piece.text, {
          ...options,
          ...(piece.b ? { bold: true } : {}),
          ...(piece.i ? { italics: true } : {}),
          ...(piece.u ? { underline: {} } : {}),
          ...(piece.color ? { color: hex(piece.color) } : {}),
          ...(piece.size ? { size: halfPoints(base * piece.size) } : {}),
          ...(lineBreak ? { break: 1 } : {}),
        }),
      );
      lineBreak = false;
    }
    return runs;
  };
  const para = (
    children: InstanceType<typeof TextRun>[],
    options: Omit<IParagraphOptions, 'children'> = {},
  ) => new Paragraph({ children, spacing: { after: Math.round(40 * space) }, ...options });

  const heading = (title: string, inSide: boolean): InstanceType<typeof Paragraph> => {
    const onDark = inSide && sideIsDark;
    const color = onDark ? hex(c.sidebarText) : hex(c.primary);
    const filled = spec.heading === 'band' || spec.heading === 'pill';
    const runOptions = {
      bold: true,
      font: headFont,
      size: halfPoints(spec.sizes.heading),
      color: filled ? (onDark ? hex(c.sidebar) : 'FFFFFF') : color,
      allCaps: spec.heading === 'caps' || spec.heading === 'side-rule',
    };
    const line = {
      style: BorderStyle.SINGLE,
      size: 8,
      color: onDark ? hex(c.sidebarText) : hex(spec.heading === 'underline' ? c.primary : c.accent),
      space: 2,
    };
    return new Paragraph({
      children: [
        ...(spec.heading === 'dot'
          ? [
              new TextRun({
                text: '● ',
                color: hex(c.accent),
                font: headFont,
                size: halfPoints(spec.sizes.heading),
              }),
            ]
          : []),
        new TextRun({ text: title, ...runOptions }),
      ],
      keepNext: true,
      spacing: { before: Math.round(200 * space), after: Math.round(90 * space) },
      ...(filled
        ? {
            shading: {
              type: ShadingType.CLEAR,
              color: 'auto',
              fill: onDark ? hex(c.sidebarText) : hex(spec.heading === 'pill' ? c.accent : c.primary),
            },
          }
        : {}),
      ...(spec.heading === 'underline' || spec.heading === 'side-rule' || spec.heading === 'short-bar'
        ? { border: { bottom: line } }
        : {}),
      ...(spec.heading === 'left-bar'
        ? { border: { left: { ...line, size: 24 } }, indent: { left: 120 } }
        : {}),
      ...(spec.heading === 'boxed' ? { border: { top: line, bottom: line, left: line, right: line } } : {}),
    });
  };

  const table = (data: DesignTable, width: number) => {
    const line = { style: BorderStyle.SINGLE, size: 4, color: 'C9CFDB' };
    const rows = withoutEmptyRows(data).rows;
    const columns = Math.max(...rows.map((row) => row.length), 1);
    return new Table({
      width: { size: width, type: WidthType.DXA },
      columnWidths: Array.from({ length: columns }, () => Math.floor(width / columns)),
      borders: {
        top: line,
        bottom: line,
        left: line,
        right: line,
        insideHorizontal: line,
        insideVertical: line,
      },
      rows: rows.map(
        (row, rowIndex) =>
          new TableRow({
            tableHeader: data.header !== false && rowIndex === 0,
            children: row.map(
              (cell) =>
                new TableCell({
                  children: [
                    para([run(cell || ' ', { bold: data.header !== false && rowIndex === 0 })], {
                      spacing: { after: 0 },
                    }),
                  ],
                }),
            ),
          }),
      ),
    });
  };

  const entry = (item: CVEntry, inSide: boolean, width: number): InstanceType<typeof Paragraph>[] => {
    const dates = [item.start, item.end].filter((value) => value.trim()).join(' – ');
    const meta = [item.org, item.location].filter((value) => value.trim()).join(' · ');
    const blocks: InstanceType<typeof Paragraph>[] = [];
    const datesRight = spec.dates === 'right' && dates && !inSide;
    if (item.title || datesRight)
      blocks.push(
        para(
          [
            run(item.title, {
              bold: true,
              color: textColor(inSide),
              size: halfPoints(spec.sizes.body * 1.08),
            }),
            ...(datesRight
              ? [run(`\t${dates}`, { color: mutedColor(inSide), size: halfPoints(spec.sizes.body * 0.92) })]
              : []),
          ],
          {
            keepNext: true,
            spacing: { before: Math.round(70 * space), after: 10 },
            tabStops: [{ type: TabStopType.RIGHT, position: width - 200 }],
          },
        ),
      );
    if (meta)
      blocks.push(
        para([run(meta, { italics: true, color: mutedColor(inSide) })], {
          keepNext: true,
          spacing: { after: 10 },
        }),
      );
    if (dates && !datesRight)
      blocks.push(
        para([run(dates, { color: mutedColor(inSide), size: halfPoints(spec.sizes.body * 0.92) })], {
          spacing: { after: 10 },
        }),
      );
    if (item.description) blocks.push(para(richRuns(item.description, { color: textColor(inSide) })));
    for (const bullet of item.bullets.filter((value) => value.trim()))
      blocks.push(
        para(richRuns(bullet, { color: textColor(inSide) }), {
          bullet: { level: 0 },
          spacing: { after: 20 },
        }),
      );
    return blocks;
  };

  const sectionBlocks = async (section: CVSection, inSide: boolean, width: number): Promise<Block[]> => {
    const blocks: Block[] = [heading(section.title, inSide)];
    if (section.table) blocks.push(table(section.table, width));
    for (const picture of section.pictures ?? []) {
      const image = await imageRun(picture.dataUrl, 180);
      if (image)
        blocks.push(new Paragraph({ children: [new ImageRun(image)], spacing: { before: 60, after: 20 } }));
      if (picture.caption) blocks.push(para([run(picture.caption, { color: mutedColor(inSide) })]));
    }
    const chips =
      spec.skills === 'chips' && ['skills', 'softSkills', 'languages', 'hobbies'].includes(section.type);
    if (chips) {
      const items = section.entries.flatMap((item) => {
        const parts = plainText(item.description || item.bullets.join(','))
          .split(/[,;\n]/)
          .map((part) => part.trim())
          .filter(Boolean);
        return parts.length ? parts : [[item.title, item.org].filter(Boolean).join(' · ')].filter(Boolean);
      });
      blocks.push(para([run(items.join('  ·  '), { color: textColor(inSide) })]));
    } else for (const item of section.entries) blocks.push(...entry(item, inSide, width));
    return blocks;
  };

  const contacts = [
    profile.basics.email,
    profile.basics.phone,
    profile.basics.location,
    profile.basics.linkedin,
    profile.basics.website,
  ].filter((value) => value.trim());
  const photo =
    spec.photo !== 'none' && document?.showPhoto !== false && profile.basics.photoDataUrl
      ? await imageRun(profile.basics.photoDataUrl, contactInSide ? 150 : 110)
      : null;
  const band = spec.header === 'band';
  const headColor = band ? hex(c.headerText) : hex(c.primary);
  const headerBlocks: Block[] = [];
  if (photo && !contactInSide)
    headerBlocks.push(
      new Paragraph({
        children: [new ImageRun(photo)],
        spacing: { after: 80 },
        alignment: spec.header === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
      }),
    );
  const align = spec.header === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT;
  if (profile.basics.name.trim())
    headerBlocks.push(
      para(
        [
          new TextRun({
            text: profile.basics.name,
            bold: true,
            font: headFont,
            size: halfPoints(spec.sizes.name),
            color: headColor,
          }),
        ],
        { alignment: align, spacing: { after: 60 } },
      ),
    );
  if (profile.basics.headline.trim())
    headerBlocks.push(
      para(
        [
          run(profile.basics.headline, {
            color: band ? hex(c.headerText) : hex(c.muted),
            size: halfPoints(spec.sizes.body * 1.22),
          }),
        ],
        { alignment: align },
      ),
    );
  if (!contactInSide && contacts.length)
    headerBlocks.push(
      para([run(contacts.join('  |  '), { color: band ? hex(c.headerText) : hex(c.muted) })], {
        alignment: align,
        spacing: { after: 120 },
      }),
    );
  const noBorders = TableBorders.NONE;
  const header: Block[] = band
    ? [
        new Table({
          width: { size: contentWidth, type: WidthType.DXA },
          columnWidths: [contentWidth],
          borders: noBorders,
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  children: headerBlocks as InstanceType<typeof Paragraph>[],
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: hex(c.header) },
                  margins: { top: 200, bottom: 200, left: 240, right: 240 },
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ children: [], spacing: { after: 120 } }),
      ]
    : headerBlocks;
  if (spec.header === 'underline' && !band)
    header.push(
      new Paragraph({
        children: [],
        border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: hex(c.accent), space: 1 } },
        spacing: { after: 160 },
      }),
    );

  const summary: Block[] = profile.summary.trim()
    ? [heading('Profile', false), para(richRuns(profile.summary, { color: hex(c.text) }))]
    : [];
  const mainBlocks: Block[] = [];
  for (const section of main)
    mainBlocks.push(...(await sectionBlocks(section, false, twoColumns ? mainWidth : contentWidth)));
  const sideBlocks: Block[] = [];
  if (contactInSide) {
    if (photo) sideBlocks.push(new Paragraph({ children: [new ImageRun(photo)], spacing: { after: 120 } }));
    if (contacts.length) {
      sideBlocks.push(heading('Contact', true));
      for (const item of contacts)
        sideBlocks.push(para([run(item, { color: textColor(true) })], { spacing: { after: 30 } }));
    }
  }
  for (const section of side) sideBlocks.push(...(await sectionBlocks(section, true, sideWidth)));

  let body: Block[];
  if (!twoColumns) body = [...header, ...summary, ...mainBlocks];
  else {
    const cell = (children: Block[], width: number, sideCell: boolean) =>
      new TableCell({
        children: children.length ? children : [new Paragraph({ children: [] })],
        width: { size: width, type: WidthType.DXA },
        margins: { top: 120, bottom: 120, left: 200, right: 200 },
        ...(sideCell && sideIsDark
          ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: hex(c.sidebar) } }
          : {}),
      });
    const mainCell = spec.layout === 'split' ? mainBlocks : [...header, ...summary, ...mainBlocks];
    const cells =
      spec.layout === 'sidebar-left'
        ? [cell(sideBlocks, sideWidth, true), cell(mainCell, mainWidth, false)]
        : [cell(mainCell, mainWidth, false), cell(sideBlocks, sideWidth, true)];
    const columns = new Table({
      width: { size: contentWidth, type: WidthType.DXA },
      columnWidths: spec.layout === 'sidebar-left' ? [sideWidth, mainWidth] : [mainWidth, sideWidth],
      borders: noBorders,
      rows: [new TableRow({ children: cells })],
    });
    body = spec.layout === 'split' ? [...header, ...summary, columns] : [columns];
  }

  const file = new Document({
    styles: {
      default: {
        // Bangla is a "complex script" in Word and uses the cs font, so it never shows as boxes.
        document: {
          run: {
            font: { ascii: bodyFont, hAnsi: bodyFont, eastAsia: bodyFont, cs: 'Nirmala UI' },
            color: hex(c.text),
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: { size: page, margin: { top: margin, right: margin, bottom: margin, left: margin } },
        },
        children: body,
      },
    ],
  });
  downloadBlob(await Packer.toBlob(file), filename);
}

/** A plain letter (cover letter, statement of purpose) as an editable Word file. */
export async function exportLetterDocx(text: string, filename: string, pageSize: PageSize = 'A4') {
  const { Document, Packer, Paragraph, TextRun } = await import('docx');
  const mm = (value: number) => Math.round((value / 25.4) * 1440);
  const size =
    pageSize === 'Letter'
      ? { width: mm(215.9), height: mm(279.4) }
      : pageSize === 'Legal'
        ? { width: mm(215.9), height: mm(355.6) }
        : pageSize === 'A5'
          ? { width: mm(148), height: mm(210) }
          : { width: mm(210), height: mm(297) };
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(
      (block) =>
        new Paragraph({
          spacing: { after: 200, line: 300 },
          children: block
            .split('\n')
            .map((line, index) => new TextRun({ text: line, break: index > 0 ? 1 : 0 })),
        }),
    );
  const letter = new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [
      {
        properties: { page: { size, margin: { top: mm(25), bottom: mm(25), left: mm(25), right: mm(25) } } },
        children: paragraphs,
      },
    ],
  });
  downloadBlob(await Packer.toBlob(letter), filename);
}
