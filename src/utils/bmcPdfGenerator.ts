/**
 * Pure TypeScript A4 Landscape Business Model Canvas PDF 1.4 generator.
 * Produces a valid, self-contained binary PDF with standard Helvetica fonts
 * and WinAnsiEncoding, requiring zero native dependencies or network calls.
 */

export type PdfBlockId = 'kp' | 'ka' | 'kr' | 'vp' | 'cr' | 'ch' | 'cs' | 'co' | 'rs';

export interface PdfBlockItem {
  text: string;
  isAssumption: boolean;
}

export interface PdfBlockSpec {
  id: PdfBlockId;
  number: number;
  name: string;
}

export interface GenerateBmcPdfOptions {
  ventureName: string;
  versionLabel: string;
  dateLabel?: string;
  blocks: Record<PdfBlockId, PdfBlockItem[]>;
  blockMeta: Record<PdfBlockId, PdfBlockSpec>;
}

// Convert UTF-8 string into pure-ASCII PDF literal string with WinAnsi octal escapes
function encodePdfText(input: string): string {
  const normalized = input
    .replace(/₹/g, 'Rs. ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...');

  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      // Escape '(', ')', '\'
      out += '\\' + normalized[i];
    } else if (code >= 0x20 && code <= 0x7e) {
      out += normalized[i];
    } else if (code === 0x2022) {
      // Bullet • in WinAnsi (0x95 = 0225)
      out += '\\225';
    } else if (code === 0x2014) {
      // Em dash — in WinAnsi (0x97 = 0227)
      out += '\\227';
    } else if (code === 0x2013) {
      // En dash – in WinAnsi (0x96 = 0226)
      out += '\\226';
    } else if (code === 0x00b7) {
      // Middle dot · in WinAnsi (0xB7 = 0267)
      out += '\\267';
    } else if (code >= 0xa0 && code <= 0xff) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else if (code === 0x0a || code === 0x0d || code === 0x09) {
      out += ' ';
    } else {
      out += ' ';
    }
  }
  return out;
}

// Estimate rendered width of text in Helvetica at given fontSize (in pt)
function approxTextWidth(text: string, fontSize: number, bold = false): number {
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ('ilIjtf.,:;!\'| '.includes(ch)) units += 0.28;
    else if ('mwMW@%'.includes(ch)) units += 0.78;
    else if (ch >= 'A' && ch <= 'Z') units += 0.66;
    else units += 0.52;
  }
  return units * fontSize * (bold ? 1.05 : 1.0);
}

// Word-wrap text into lines that fit maxWidth
function wrapText(text: string, maxWidth: number, fontSize: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (approxTextWidth(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // If single word exceeds maxWidth, hard split
      if (approxTextWidth(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (approxTextWidth(chunk + ch, fontSize) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function pdfRgbFill(r: number, g: number, b: number): string {
  return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`;
}

function pdfRgbStroke(r: number, g: number, b: number): string {
  return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`;
}

function asciiToBase64(ascii: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let i = 0;
  const len = ascii.length;
  while (i < len) {
    const b1 = ascii.charCodeAt(i++) & 0xff;
    if (i === len) {
      result += chars[b1 >> 2];
      result += chars[(b1 & 0x3) << 4];
      result += '==';
      break;
    }
    const b2 = ascii.charCodeAt(i++) & 0xff;
    if (i === len) {
      result += chars[b1 >> 2];
      result += chars[((b1 & 0x3) << 4) | ((b2 & 0xf0) >> 4)];
      result += chars[(b2 & 0xf) << 2];
      result += '=';
      break;
    }
    const b3 = ascii.charCodeAt(i++) & 0xff;
    result += chars[b1 >> 2];
    result += chars[((b1 & 0x3) << 4) | ((b2 & 0xf0) >> 4)];
    result += chars[((b2 & 0xf) << 2) | ((b3 & 0xc0) >> 6)];
    result += chars[b3 & 0x3f];
  }
  return result;
}

/**
 * Generates an A4 Landscape (842 x 595 pt) Business Model Canvas PDF
 * and returns its base64-encoded binary string.
 */
export function generateBmcPdfBase64(options: GenerateBmcPdfOptions): string {
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN_X = 24;
  const MARGIN_BOTTOM = 28;
  const CONTENT_W = PAGE_W - MARGIN_X * 2; // 794pt
  const GAP = 6;

  const ops: string[] = [];

  // White page background
  ops.push(pdfRgbFill(255, 255, 255));
  ops.push(`0 0 ${PAGE_W} ${PAGE_H} re f`);

  // Header
  const headerTitle = `${options.ventureName || 'Venture'} — Business Model Canvas`;
  const dateStr = options.dateLabel || new Date().toLocaleDateString();
  const headerMeta = `${options.versionLabel} · ${dateStr}`;

  ops.push('BT');
  ops.push('/F2 15.5 Tf');
  ops.push(pdfRgbFill(15, 23, 42));
  ops.push(`1 0 0 1 ${MARGIN_X} 556 Tm`);
  ops.push(`(${encodePdfText(headerTitle)}) Tj`);
  ops.push('ET');

  const metaWidth = approxTextWidth(headerMeta, 9.5);
  ops.push('BT');
  ops.push('/F1 9.5 Tf');
  ops.push(pdfRgbFill(71, 85, 105));
  ops.push(`1 0 0 1 ${(PAGE_W - MARGIN_X - metaWidth).toFixed(2)} 557 Tm`);
  ops.push(`(${encodePdfText(headerMeta)}) Tj`);
  ops.push('ET');

  // Blue accent line under header
  ops.push(pdfRgbStroke(15, 15, 189));
  ops.push('2.5 w');
  ops.push(`${MARGIN_X} 544 m ${PAGE_W - MARGIN_X} 544 l S`);

  // Osterwalder 9-block coordinates (PDF y is from bottom)
  const GRID_TOP = 534;
  const TOP_ROW_H = 160;
  const MID_ROW_H = 160;
  const TALL_H = TOP_ROW_H + GAP + MID_ROW_H; // 326
  const BOT_ROW_H = 154;

  const COL_W = (CONTENT_W - GAP * 4) / 5; // 154pt each
  const HALF_W = (CONTENT_W - GAP) / 2; // 394pt each

  const TOP_Y = GRID_TOP - TOP_ROW_H; // 374
  const MID_Y = TOP_Y - GAP - MID_ROW_H; // 208
  const BOT_Y = MID_Y - GAP - BOT_ROW_H; // 48

  const rects: Record<PdfBlockId, { x: number; y: number; w: number; h: number }> = {
    kp: { x: MARGIN_X, y: MID_Y, w: COL_W, h: TALL_H },
    ka: { x: MARGIN_X + (COL_W + GAP) * 1, y: TOP_Y, w: COL_W, h: TOP_ROW_H },
    kr: { x: MARGIN_X + (COL_W + GAP) * 1, y: MID_Y, w: COL_W, h: MID_ROW_H },
    vp: { x: MARGIN_X + (COL_W + GAP) * 2, y: MID_Y, w: COL_W, h: TALL_H },
    cr: { x: MARGIN_X + (COL_W + GAP) * 3, y: TOP_Y, w: COL_W, h: TOP_ROW_H },
    ch: { x: MARGIN_X + (COL_W + GAP) * 3, y: MID_Y, w: COL_W, h: MID_ROW_H },
    cs: { x: MARGIN_X + (COL_W + GAP) * 4, y: MID_Y, w: COL_W, h: TALL_H },
    co: { x: MARGIN_X, y: BOT_Y, w: HALF_W, h: BOT_ROW_H },
    rs: { x: MARGIN_X + HALF_W + GAP, y: BOT_Y, w: HALF_W, h: BOT_ROW_H },
  };

  const BLOCK_ORDER: PdfBlockId[] = ['kp', 'ka', 'kr', 'vp', 'cr', 'ch', 'cs', 'co', 'rs'];

  for (const id of BLOCK_ORDER) {
    const rect = rects[id];
    const meta = options.blockMeta[id];
    const items = options.blocks[id] || [];

    // Card background & border
    ops.push(pdfRgbFill(255, 255, 255));
    ops.push(pdfRgbStroke(203, 213, 225));
    ops.push('0.8 w');
    ops.push(`${rect.x.toFixed(2)} ${rect.y.toFixed(2)} ${rect.w.toFixed(2)} ${rect.h.toFixed(2)} re B`);

    const padX = 8;
    const headerY = rect.y + rect.h - 17;

    // Blue number pill
    const badgeW = 13;
    const badgeH = 11;
    const badgeY = headerY - 2;
    ops.push(pdfRgbFill(15, 15, 189));
    ops.push(`${(rect.x + padX).toFixed(2)} ${badgeY.toFixed(2)} ${badgeW} ${badgeH} re f`);

    const numStr = String(meta.number);
    ops.push('BT');
    ops.push('/F2 7.5 Tf');
    ops.push(pdfRgbFill(255, 255, 255));
    ops.push(`1 0 0 1 ${(rect.x + padX + 4.3).toFixed(2)} ${(headerY + 0.5).toFixed(2)} Tm`);
    ops.push(`(${numStr}) Tj`);
    ops.push('ET');

    // Block Title
    ops.push('BT');
    ops.push('/F2 8.5 Tf');
    ops.push(pdfRgbFill(15, 23, 42));
    ops.push(`1 0 0 1 ${(rect.x + padX + badgeW + 5).toFixed(2)} ${(headerY + 0.2).toFixed(2)} Tm`);
    ops.push(`(${encodePdfText(meta.name)}) Tj`);
    ops.push('ET');

    // Items List
    const fontSize = 7.6;
    const lineH = 10.2;
    const textMaxW = rect.w - padX * 2 - 8;
    let cursorY = headerY - 14;
    const minY = rect.y + 8;

    if (items.length === 0) {
      ops.push('BT');
      ops.push('/F1 7.4 Tf');
      ops.push(pdfRgbFill(148, 163, 184));
      ops.push(`1 0 0 1 ${(rect.x + padX).toFixed(2)} ${cursorY.toFixed(2)} Tm`);
      ops.push('(No items added yet) Tj');
      ops.push('ET');
    } else {
      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        const fullLine = item.isAssumption ? `${item.text} (assumption)` : item.text;
        const wrapped = wrapText(fullLine, textMaxW, fontSize);

        if (cursorY - wrapped.length * lineH < minY) {
          if (cursorY >= minY) {
            const remaining = items.length - idx;
            ops.push('BT');
            ops.push('/F3 7.2 Tf');
            ops.push(pdfRgbFill(100, 116, 139));
            ops.push(`1 0 0 1 ${(rect.x + padX).toFixed(2)} ${cursorY.toFixed(2)} Tm`);
            ops.push(`(${encodePdfText(`+ ${remaining} more item${remaining === 1 ? '' : 's'}`)}) Tj`);
            ops.push('ET');
          }
          break;
        }

        for (let l = 0; l < wrapped.length; l++) {
          const lineStr = wrapped[l];
          const isFirst = l === 0;

          if (isFirst) {
            ops.push('BT');
            ops.push('/F2 7.8 Tf');
            ops.push(pdfRgbFill(15, 23, 42));
            ops.push(`1 0 0 1 ${(rect.x + padX).toFixed(2)} ${cursorY.toFixed(2)} Tm`);
            ops.push('(\\225) Tj');
            ops.push('ET');
          }

          // Render "(assumption)" suffix in amber if present on this line
          const tag = ' (assumption)';
          if (item.isAssumption && lineStr.endsWith(tag)) {
            const mainPart = lineStr.slice(0, -tag.length);
            ops.push('BT');
            ops.push(`/F1 ${fontSize} Tf`);
            ops.push(pdfRgbFill(30, 41, 59));
            ops.push(`1 0 0 1 ${(rect.x + padX + 7).toFixed(2)} ${cursorY.toFixed(2)} Tm`);
            ops.push(`(${encodePdfText(mainPart)}) Tj`);
            ops.push('ET');

            const mainW = approxTextWidth(mainPart, fontSize);
            ops.push('BT');
            ops.push(`/F3 ${fontSize} Tf`);
            ops.push(pdfRgbFill(180, 83, 9));
            ops.push(`1 0 0 1 ${(rect.x + padX + 7 + mainW).toFixed(2)} ${cursorY.toFixed(2)} Tm`);
            ops.push(`(${encodePdfText(tag)}) Tj`);
            ops.push('ET');
          } else {
            ops.push('BT');
            ops.push(`/F1 ${fontSize} Tf`);
            ops.push(pdfRgbFill(30, 41, 59));
            ops.push(`1 0 0 1 ${(rect.x + padX + 7).toFixed(2)} ${cursorY.toFixed(2)} Tm`);
            ops.push(`(${encodePdfText(lineStr)}) Tj`);
            ops.push('ET');
          }

          cursorY -= lineH;
        }
        cursorY -= 2;
      }
    }
  }

  // Footer
  const footerText = 'Generated with StrideNex VentureLab';
  const footerW = approxTextWidth(footerText, 8);
  ops.push('BT');
  ops.push('/F1 8 Tf');
  ops.push(pdfRgbFill(100, 116, 139));
  ops.push(`1 0 0 1 ${(PAGE_W - MARGIN_X - footerW).toFixed(2)} ${MARGIN_BOTTOM} Tm`);
  ops.push(`(${encodePdfText(footerText)}) Tj`);
  ops.push('ET');

  // Faint diagonal brand watermark (5% opacity centered across A4 landscape page)
  ops.push('q');
  ops.push('/GSwm gs');
  ops.push('BT');
  ops.push('/F2 110 Tf');
  ops.push(pdfRgbFill(15, 15, 189));
  ops.push('0.866 0.500 -0.500 0.866 235 155 Tm');
  ops.push('(StrideNex) Tj');
  ops.push('ET');
  ops.push('Q');

  const contentStream = ops.join('\n');

  // Assemble PDF 1.4 objects with exact byte offsets
  const objects: string[] = [
    // 1: Catalog
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    // 2: Pages
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    // 3: Page (A4 Landscape 842 x 595)
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> /ExtGState << /GSwm << /Type /ExtGState /ca 0.05 /CA 0.05 >> >> >> /Contents 7 0 R >>\nendobj\n`,
    // 4: Helvetica Regular
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    // 5: Helvetica Bold
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    // 6: Helvetica Oblique
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>\nendobj\n',
    // 7: Page Content Stream
    `7 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return asciiToBase64(pdf);
}
