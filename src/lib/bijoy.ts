// Converts Bangla typed with Bijoy-encoded fonts (SutonnyMJ and similar "MJ" fonts) to Unicode.
//
// Bijoy fonts draw Bangla glyphs over ordinary Latin/Windows-1252 code points, so "Avwg" is
// stored but "আমি" is shown. Vowel signs that appear before a consonant (ি ে ৈ) are stored
// before it, and the reph (র্) is stored after the consonant it sits on, so after mapping
// glyphs the text is reordered into Unicode logical order.

const REPH = ''; // temporary marker for the reph glyph until it is moved into place

/** Glyph sequences, matched longest-first. Values are Unicode text. */
const SEQUENCES: Record<string, string> = {
  // conjuncts drawn with a half form followed by another glyph
  'š—': 'ন্ত',
  šÍ: 'ন্ত',
  'š’': 'ন্থ',
  'š‘': 'ন্তু',
  '¯—': 'স্ত',
  '¯Í': 'স্ত',
  '¯’': 'স্থ',
  '¯Œ': 'স্ক্র',
  '”P': 'চ্চ',
  '”Q': 'চ্ছ',
  '•L': 'ঙ্খ',
  '•N': 'ঙ্ঘ',
  '•¶': 'ঙ্ক্ষ',
  '¤ú': 'ম্প',
  '¯ú': 'স্প',
  'i¨': 'র‌্য', // র + ZWNJ + য-ফলা, the usual Unicode spelling of র্য as in র‌্যাব
  // independent vowel written as অ + া
  Av: 'আ',
};

/** Single glyphs. */
const GLYPHS: Record<string, string> = {
  // independent vowels
  A: 'অ',
  B: 'ই',
  C: 'ঈ',
  D: 'উ',
  E: 'ঊ',
  F: 'ঋ',
  G: 'এ',
  H: 'ঐ',
  I: 'ও',
  J: 'ঔ',
  // consonants
  K: 'ক',
  L: 'খ',
  M: 'গ',
  N: 'ঘ',
  O: 'ঙ',
  P: 'চ',
  Q: 'ছ',
  R: 'জ',
  S: 'ঝ',
  T: 'ঞ',
  U: 'ট',
  V: 'ঠ',
  W: 'ড',
  X: 'ঢ',
  Y: 'ণ',
  Z: 'ত',
  _: 'থ',
  '`': 'দ',
  a: 'ধ',
  b: 'ন',
  c: 'প',
  d: 'ফ',
  e: 'ব',
  f: 'ভ',
  g: 'ম',
  h: 'য',
  i: 'র',
  j: 'ল',
  k: 'শ',
  l: 'ষ',
  m: 'স',
  n: 'হ',
  o: 'ড়',
  p: 'ঢ়',
  q: 'য়',
  r: 'ৎ',
  s: 'ং',
  t: 'ঃ',
  u: 'ঁ',
  // vowel signs
  v: 'া',
  w: 'ি',
  x: 'ী',
  y: 'ু',
  z: 'ু',
  '~': 'ূ',
  '„': 'ৃ',
  '…': 'ৃ',
  '‡': 'ে',
  '†': 'ে',
  ˆ: 'ৈ',
  '‰': 'ৈ',
  Š: 'ৗ',
  // signs and joining forms
  '&': '্',
  '|': '।',
  '¨': '্য',
  ª: '্র',
  Ö: '্র',
  '¡': '্ব',
  '^': '্ব',
  '¦': '্ব',
  '¥': '্ম',
  '¬': '্ল',
  '­': '্ল',
  œ: '্ন',
  Í: '্ত',
  '©': REPH,
  // half forms
  '¯': 'স্',
  '¤': 'ম্',
  š: 'ন্',
  '”': 'চ্',
  '•': 'ঙ্',
  // conjunct glyphs
  '°': 'ক্ক',
  '±': 'ক্ট',
  '³': 'ক্ত',
  µ: 'ক্র',
  '¶': 'ক্ষ',
  ÿ: 'ক্ষ',
  '·': 'ক্স',
  '¸': 'গু',
  '»': 'গ্ধ',
  '¼': 'ঙ্ক',
  '½': 'ঙ্গ',
  '¾': 'জ্জ',
  À: 'জ্ঝ',
  Á: 'জ্ঞ',
  Â: 'ঞ্চ',
  Ã: 'ঞ্ছ',
  Ä: 'ঞ্জ',
  Å: 'ঞ্ঝ',
  Æ: 'ট্ট',
  Ç: 'ড্ড',
  È: 'ণ্ট',
  É: 'ণ্ঠ',
  Ê: 'ণ্ড',
  Ë: 'ত্ত',
  Ì: 'ত্থ',
  Î: 'ত্র',
  Ï: 'দ্দ',
  '×': 'দ্ধ',
  Ø: 'দ্ব',
  Ù: 'দ্ম',
  Ú: 'ন্ঠ',
  Û: 'ন্ড',
  Ü: 'ন্ধ',
  Ý: 'ন্স',
  Þ: 'প্ট',
  ß: 'প্ত',
  à: 'প্প',
  á: 'প্স',
  â: 'ব্জ',
  ã: 'ব্দ',
  ä: 'ব্ধ',
  å: 'ভ্র',
  ç: 'ম্ফ',
  é: 'ল্ক',
  ê: 'ল্গ',
  ë: 'ল্ট',
  ì: 'ল্ড',
  í: 'ল্প',
  î: 'ল্ফ',
  ï: 'শু',
  ð: 'শ্চ',
  ñ: 'শ্ছ',
  ò: 'ষ্ক',
  ó: 'ষ্ট',
  ô: 'ষ্ঠ',
  õ: 'ষ্ফ',
  ö: 'স্খ',
  '÷': 'স্ট',
  ø: 'স্ন',
  ù: 'স্ফ',
  ú: 'প', // the প glyph that follows a half form, as in ম্প (¤ú) and স্প (¯ú)
  û: 'হু',
  ü: 'হৃ',
  ý: 'হ্ন',
  þ: 'হ্ম',
  // punctuation drawn on other code points in Bijoy fonts
  Ò: '“',
  Ó: '”',
  Ô: '‘',
  Õ: '’',
  // digits
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const SEQUENCE_KEYS = Object.keys(SEQUENCES).sort((a, b) => b.length - a.length);

// A consonant cluster: consonants joined by hasanta, e.g. ক, ক্ষ, স্ত্র, প্র.
// ড় ঢ় য় may be one code point or a letter plus nukta (়); both count as one consonant.
const C = '(?:[কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ]\u09BC?|[\u09DC\u09DD\u09DFৎ])';
const CLUSTER = `${C}(?:্${C})*`;
const PRE_KAR = new RegExp(`([িেৈ])(${CLUSTER})(া|ৗ)?`, 'g');
const REPH_AFTER = new RegExp(`(${CLUSTER})([ািীুূৃেৈোৌ]*)${REPH}`, 'g');

function mapGlyphs(text: string): string {
  let out = '';
  for (let index = 0; index < text.length;) {
    const sequence = SEQUENCE_KEYS.find((key) => text.startsWith(key, index));
    if (sequence) {
      out += SEQUENCES[sequence];
      index += sequence.length;
      continue;
    }
    const char = text[index];
    out += GLYPHS[char] ?? char;
    index += 1;
  }
  return out;
}

function reorder(text: string): string {
  return (
    text
      // A half form (স্) followed by a joining glyph (্ব) would otherwise give a double hasanta.
      .replaceAll('্্', '্')
      // Vowel signs stored before their consonant cluster move after it; ে…া and ে…ৗ become ো and ৌ.
      .replace(PRE_KAR, (_match, kar: string, cluster: string, tail = '') => {
        if (kar === 'ে' && tail === 'া') return `${cluster}ো`;
        if (kar === 'ে' && tail === 'ৗ') return `${cluster}ৌ`;
        return `${cluster}${kar}${tail}`;
      })
      // The reph is stored after the consonant it sits on; Unicode writes it as র্ before.
      .replace(REPH_AFTER, (_match, cluster: string, kars: string) => `র্${cluster}${kars}`)
      .replaceAll(REPH, 'র্')
      // A vowel sign typed before য-ফলা or র-ফলা belongs after it (ত + ু + ্য → ত্যু).
      .replace(/([ািীুূৃ])(্[যর])/g, '$2$1')
      .replaceAll('অা', 'আ')
      .normalize('NFC')
  );
}

/** Converts Bijoy-encoded text to Unicode Bangla. */
export function bijoyToUnicode(text: string): string {
  return reorder(mapGlyphs(text));
}

/** Font names that use the Bijoy encoding (SutonnyMJ, SolaimanLipiMJ, …MJ, Bijoy fonts). */
export function isBijoyFont(fontName: string | null | undefined): boolean {
  return Boolean(fontName && /(MJ\b|MJ[-_ ]|Sutonny|Bijoy)/i.test(fontName.replace(/^[A-Z]{6}\+/, '')));
}

// Code points that Bijoy fonts use for Bangla glyphs but that rarely appear in English text.
const BIJOY_MARKERS =
  /[‡†ˆ‰Š©¨ªÖ¡¥¬œÍ¯š¶µ³°±·¸»¼½¾ÀÁÂÃÄÅÆÇÈÉÊËÌÎÏ×ØÙÚÛÜÝÞßàáâãäåçéêëìíîïðñòóôõö÷øùúûüýþÿ„…]/g;
// Very common Bangla words as they look in Bijoy encoding.
const BIJOY_WORDS =
  /(?:^|\s)(?:Avwg|Avgvi|Ges|Rb¨|K‡i|nq|bvg|wcZvi|gvZvi|wVKvbv|Rb¥|wkÿv|AwfÁZv|‡dvb|‡gvevBj|ag©|RvZxqZv|‰eevwnK)(?=[\s,;:|.]|$)/g;

/**
 * Rough check for text that is Bijoy-encoded Bangla rather than English.
 * Used when the source file does not say which font the text uses.
 */
export function looksLikeBijoy(text: string): boolean {
  if (/[ঀ-৿]/.test(text)) return false; // already Unicode Bangla
  const letters = text.replace(/\s+/g, '').length;
  if (letters < 6) return false;
  const markers = text.match(BIJOY_MARKERS)?.length ?? 0;
  const words = text.match(BIJOY_WORDS)?.length ?? 0;
  return words >= 2 || markers / letters > 0.04 || (words >= 1 && markers >= 2);
}

// Mixed-case words that are ordinary English, not Bijoy.
const ENGLISH_MIXED_CASE = new Set(
  'linkedin github gitlab iphone ipad ios macos powerpoint youtube whatsapp paypal mcdonald javascript typescript nodejs mongodb mysql postgresql graphql devops'.split(
    ' ',
  ),
);

/** True when a single word has features typical of Bijoy-encoded Bangla. */
function bijoyishWord(word: string): boolean {
  if (ENGLISH_MIXED_CASE.has(word.toLowerCase())) return false;
  if (/^([A-Z][a-z]{2,})+$/.test(word)) return false; // CamelCase English such as "TypeScript"
  return (
    /[a-z`_][A-Z]/.test(word) || // a capital inside the word, as in "AvKZvi"
    /^w[A-Za-z`_]/.test(word) || // ি typed before its consonant, as in "wkÿv"
    /^Av/.test(word) || // আ
    /[A-Za-z`_]v$/.test(word) // ending in া, as in "XvKv"
  );
}

/**
 * Weaker check for short text with none of Bijoy's special symbols, such as a pasted name.
 * Too uncertain to convert automatically, so the app only offers to convert it.
 */
export function mightBeBijoy(text: string): boolean {
  if (/[ঀ-৿]/.test(text) || text.length > 300) return false;
  const words = text.split(/[\s,;:.|()]+/).filter((word) => /[A-Za-z]/.test(word));
  if (!words.length) return false;
  return words.filter(bijoyishWord).length / words.length >= 0.5;
}

/**
 * Words in converted text that still contain a glyph the converter does not know, such as a
 * rare conjunct. Only words that also contain Bangla are checked, so English words with
 * accents (José, café) are never reported.
 */
export function findUnconvertedWords(text: string): string[] {
  const words = text.split(/\s+/).filter(
    (word) =>
      /[ঀ-৿]/.test(word) &&
      // Anything other than Bangla, plain ASCII, joiners and ordinary punctuation is a leftover glyph.
      /[^ঀ-৿ -~‌‍“”‘’–—…•।]/.test(word),
  );
  return [...new Set(words)];
}

/** A short sentence naming words that may need retyping, or '' when there are none. */
export function unconvertedNote(text: string): string {
  const words = findUnconvertedWords(text);
  if (!words.length) return '';
  const shown = words.slice(0, 5).join(', ');
  return ` ${words.length === 1 ? 'One word' : `${words.length} words`} may contain letters that could not be converted (${shown}${words.length > 5 ? ', …' : ''}); please retype ${words.length === 1 ? 'it' : 'them'}.`;
}
