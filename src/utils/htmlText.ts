const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  bull: '•',
  rarr: '→',
  larr: '←',
};

/**
 * Decode common named and numeric HTML entities (handles double-encoded `&amp;amp;`).
 */
export function decodeHtmlEntities(input?: string | null): string {
  if (!input) return '';
  let out = input;
  // Two passes safely handle double-encoded entities (e.g. "&amp;amp;" -> "&")
  for (let pass = 0; pass < 2; pass++) {
    const next = out
      .replace(/&#(\d+);/g, (_m, dec) => {
        const cp = Number(dec);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : _m;
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
        const cp = parseInt(hex, 16);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : _m;
      })
      .replace(/&([a-zA-Z]+);/g, (m, name: string) => {
        const mapped = NAMED_ENTITIES[name.toLowerCase()];
        return mapped !== undefined ? mapped : m;
      });
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * Convert HTML notification strings (or plain strings containing HTML entities)
 * into clean, readable plain text for native alerts and plain-text fallbacks.
 */
export function cleanNotificationText(content?: string | null, preserveNewlines = false): string {
  if (!content) return '';
  let clean = content
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<img[^>]*>/gi, '');

  if (preserveNewlines) {
    clean = clean
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n')
      .replace(/<\/a>/gi, ' ')
      .replace(/<[^>]*>/g, ' ');
  } else {
    clean = clean.replace(/<[^>]*>/g, ' ');
  }

  clean = decodeHtmlEntities(clean);
  // Separate sentences smashed against CTA labels when HTML tags were stripped on the server (e.g. "Strategy.View Roadmap")
  clean = clean.replace(/([a-z0-9][.!?])([A-Z])/g, '$1 $2');

  if (preserveNewlines) {
    return clean
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  return clean.replace(/\s+/g, ' ').trim();
}
