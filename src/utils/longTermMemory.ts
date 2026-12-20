import type {
  AutoMemoryBookEntry,
  CanonFactsState,
  CanonNpcKnowledgeGroup,
  CharacterStateSnapshot,
  CoreJournalState,
  DynamicNpcDossier,
  LongTermMemoryShard,
  LongTermShardImportance,
  LyricArchiveEntry,
  MacroJournalEntry,
  MemoryArcStatus,
  MemoryEntry,
  MemoryEntryCategory,
  MemoryEntrySource,
  MemoryImportance,
  MemoryManagerConfig,
  MicroJournalEntry,
  NpcDossierSnapshot,
  StoryClockState,
  Turn,
  WorkingScratchpadState,
  WorldGenreId,
  WorldInfo,
} from '../types/ark';
import {
  cleanAndDeduplicateCharacterStates,
  normalizeCharacterKey,
} from './characterUtils';

export const DEFAULT_MEMORY_ARC = 'Mạch truyện chính';
export const DEFAULT_MEMORY_TOKEN_BUDGET = 14000;
export const MIN_MEMORY_TOKEN_BUDGET = 6000;
export const MAX_MEMORY_TOKEN_BUDGET = 24000;
export const MAX_LONG_TERM_ENTRIES = 240;
export const MAX_PINNED_ENTRIES = 80;
export const MAX_CHARACTER_STATES = 64;
export const MAX_ROLLING_SUMMARY_CHARS = 16000;
export const MAX_ENTRY_TITLE_CHARS = 120;
export const MAX_ENTRY_CONTENT_CHARS = 600;
export const MAX_ENTITIES_PER_ENTRY = 8;
export const MAX_WITNESSES_PER_ENTRY = 16;
export const MAX_KEYWORDS_PER_ENTRY = 10;

export const MEMORY_CATEGORY_LABELS: Record<MemoryEntryCategory, string> = {
  event: 'Sự kiện',
  relationship: 'Quan hệ',
  promise: 'Lời hứa / Bí mật',
  timeline: 'Mốc thời gian',
  detail: 'Chi tiết cốt lõi',
};

const STOP_WORDS = new Set([
  'cua', 'nhung', 'trong', 'duoc', 'mot', 'nguoi', 'voi', 'nhung', 'rang',
  'dang', 'cung', 'van', 'nay', 'kia', 'han', 'nang', 'co', 'anh', 'toi',
  'ta', 'nguoi', 'chang', 'chi', 'vao', 'ra', 'len', 'xuong', 'tren', 'duoi',
  'giua', 'nhu', 'khi', 'luc', 'sau', 'truoc', 'da', 'se', 'bang', 'tu',
  'den', 've', 'lai', 'thi', 'ma', 'boi', 'vi', 'neu', 'tuy', 'rat', 'qua',
  'that', 'khe', 'nhe', 'lang', 'buoc', 'nhin', 'noi', 'cuoi', 'tieng',
  'anh', 'mat', 'tay', 'gio', 'dem', 'troi', 'long', 'hoi', 'tho', 'dung',
  'ngoi', 'quay', 'nghe', 'thay', 'biet', 'muon', 'phai', 'con', 'deu',
  'chua', 'tung', 'theo', 'noi', 'ben', 'ngoai', 'cua', 'chiec', 'khong',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about',
  'trang', 'luot', 'truyen', 'canh', 'hien', 'tai', 'vua', 'moi', 'hay',
  'hoac', 'day', 'kia', 'nen', 'cu', 'chang', 'dung', 'nua', 'roi', 'xong',
  'cho', 'de', 'lam', 'di', 'toi', 'mot', 'hai', 'ba', 'bon', 'nam', 'nhieu',
]);

export function normalizeMemoryTextKey(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lookbehind-free sentence splitter compatible with all browsers (including older Safari/iOS WebViews).
 */
export function splitSentencesSafe(text: string): string[] {
  const clean = String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  const matches = clean.match(/[^.!?…]+(?:[.!?…]+["”’»)\]]*|$)/g);
  if (!matches) return [clean];
  return matches.map((s) => s.trim()).filter(Boolean);
}

function trimClean(text: string, maxLen: number): string {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSentencePunct = Math.max(
    sliced.lastIndexOf('. '),
    sliced.lastIndexOf('! '),
    sliced.lastIndexOf('? '),
    sliced.lastIndexOf('… '),
  );
  if (lastSentencePunct >= Math.floor(maxLen * 0.45)) {
    return sliced.slice(0, lastSentencePunct + 1).trim();
  }
  const rest = clean.slice(maxLen, maxLen + 220);
  const nextPunct = rest.search(/[.!?…](?:\s|$)/);
  if (nextPunct >= 0) {
    return clean.slice(0, maxLen + nextPunct + 1).trim();
  }
  const lastSoftPunct = Math.max(
    sliced.lastIndexOf('; '),
    sliced.lastIndexOf(', '),
  );
  if (lastSoftPunct >= Math.floor(maxLen * 0.58)) {
    return sliced.slice(0, lastSoftPunct + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace >= Math.floor(maxLen * 0.65)
    ? sliced.slice(0, lastSpace)
    : sliced
  ).trim();
}

function trimCleanMultiline(text: string, maxLen: number): string {
  const normalized = String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen);
  const lastSentencePunct = Math.max(
    sliced.lastIndexOf('. '),
    sliced.lastIndexOf('.\n'),
    sliced.lastIndexOf('! '),
    sliced.lastIndexOf('!\n'),
    sliced.lastIndexOf('? '),
    sliced.lastIndexOf('?\n'),
    sliced.lastIndexOf('… '),
    sliced.lastIndexOf('…\n'),
  );
  if (lastSentencePunct >= Math.floor(maxLen * 0.45)) {
    return sliced.slice(0, lastSentencePunct + 1).trim();
  }
  const rest = normalized.slice(maxLen, maxLen + 260);
  const nextPunct = rest.search(/[.!?…](?:\s|$)/);
  if (nextPunct >= 0) {
    return normalized.slice(0, maxLen + nextPunct + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace >= Math.floor(maxLen * 0.65)
    ? sliced.slice(0, lastSpace)
    : sliced
  ).trim();
}

const COMMON_CAPITALIZED_STARTERS = new Set([
  'hanh', 'dong', 'dien', 'bien', 'trang', 'chuong', 'tuyen', 'nhan', 'vat',
  'chinh', 'phu', 'canh', 'cat', 'goc', 'nhin', 'the', 'gioi', 'song',
  'khi', 'luc', 'sau', 'truoc', 'trong', 'ngoai', 'tren', 'duoi', 'giua',
  'neu', 'boi', 'vi', 'voi', 'cua', 'tai', 'ben', 'phia', 'sang', 'qua',
  'han', 'nang', 'anh', 'co', 'toi', 'ta', 'nguoi', 'chang', 'no', 'ho',
  'moi', 'mot', 'hai', 'ba', 'bon', 'nam', 'nhung', 'cac', 'day', 'do',
  'kia', 'nay', 'va', 'roi', 'nhung', 'tuy', 'con', 'cung', 'van', 'da',
  'dang', 'se', 'phai', 'can', 'muon', 'thay', 'nghe', 'nhin', 'buoc',
  'noi', 'cuoi', 'hoi', 'dap', 'khong', 'chua', 'tung', 'theo', 'vua',
  'tu', 'den', 've', 'lai', 'thi', 'ma', 'cho', 'de', 'lam', 'di', 'rat',
  'qua', 'that', 'khe', 'nhe', 'lang', 'bong', 'chot', 'ngay', 'lap', 'tuc',
  'tiep', 'tuc', 'bat', 'dau', 'ket', 'thuc', 'xuat', 'hien', 'chuyen',
  'dung', 'ngoi', 'quay', 'mo', 'dong', 'lay', 'cam', 'rut', 'tra', 'ban',
  'tien', 'hanh', 'hien', 'nay', 'hom', 'dem', 'chieu', 'trua', 'mai',
]);

const BLOCKED_GARBAGE_KEYWORDS = new Set([
  'nghiep',
  'that nghiep',
  'nghe nghiep',
  'than phan',
  'chuc nghiep',
  'cong viec',
  'khong ro',
  'chua ro',
  'khong ro dia diem',
  'chua xac dinh',
  'dia diem',
  'vi tri',
  'khong co',
  // RPG stats, currencies, rarities, generic UI/HUD terms & single-syllable garbage
  'loi', 'bac', 'vang', 'dong', 'xu', 'hang', 'nho', 'dai', 'thu', 'cap',
  'phan', 'kinh', 'ten', 'lop', 'mui', 'doi', 'luu', 'tong', 'nhanh', 'tri',
  'khon', 'thuong', 'hiem', 'exp', 'str', 'agi', 'vit', 'int', 'wis', 'dex',
  'luk', 'cha', 'con', 'atk', 'def', 'hp', 'mp', 'sp', 'lv', 'lvl', 'level',
  'ign', 'npc', 'boss', 'quai', 'mach', 'mau', 'nang', 'luong', 'diem',
  'ben', 'tien', 'te', 'danh', 'tieng', 'trang', 'chuong', 'vat', 'pham',
  'tinh', 'thanh', 'mon', 'phai', 'khau', 'cao', 'thap', 'trung', 'sieu',
  'cuc', 'tuyet', 'binh', 'thuoc', 'cuon', 'sach', 'ngay', 'gio', 'phut',
  'giay', 'nam', 'thang', 'tuan', 'chi', 'so', 'thong', 'bao', 'bang',
  'muc', 'tieu', 'ket', 'qua', 'bien', 'su', 'kien', 'thoai', 'cam', 'hinh',
  'thuc', 'chuc', 'vu', 'khi', 'ty', 'le', 'sat', 'phong', 'ngu', 'toc',
  'kich', 'ne', 'tranh', 'chinh', 'xac', 'hoi', 'phuc', 'dung', 'nhan',
  'hoan', 'hoat', 'khoa', 'tang', 'giam', 'cong', 'tru', 'full', 'max',
  'min', 'crit', 'dps', 'mvp', 'pvp', 'pve', 'buff', 'debuff', 'quest',
  'item', 'skill', 'stat', 'stats', 'status', 'hud', 'mvu', 'log', 'system',
  'info', 'note', 'summary', 'common', 'uncommon', 'rare', 'epic', 'legendary',
  'mythic', 'unique', 'normal', 'tan', 'phu', 'an', 'bi', 'mat', 'nguy',
  'toan', 'tu', 'ban', 'ren', 'luyen', 'che', 'tao', 'giao', 'dich', 'mua',
  'tra', 'gui', 'xem', 'doc', 'viet', 'he', 'luc', 'the', 'do', 've',
  'so luong', 'so du', 'tai san', 'ngan luong', 'linh thach',
  'phan thuong', 'phan thuong nhan duoc', 'kinh nghiem', 'diem kinh nghiem',
  'tien te', 'danh tieng', 'danh vong', 'uy danh', 'do ben', 'do ben vu khi',
  'do ben trang bi', 'binh mau', 'binh mau nho', 'binh mau vua', 'binh mau lon',
  'binh mana', 'binh mana nho', 'binh hoi phuc', 'boss nho', 'boss thuong',
  'quai nho', 'quai thuong', 'tan thu', 'nhan vat', 'nhan vat chinh',
  'nguoi choi', 'chi so', 'bang chi so', 'thong so', 'bang thong so',
  'trang thai', 'trang thai hien tai', 'tinh hinh hien tai', 'trang bi',
  'vat pham', 'vat pham nhan duoc', 'trang bi nhan duoc', 'ky nang',
  'nhiem vu', 'nhiem vu chinh', 'nhiem vu phu', 'he thong', 'thong bao',
  'thong bao he thong', 'hanh dong', 'dien bien', 'loi thoai', 'cam ket',
  'muc tieu', 'suc manh', 'nhanh nhen', 'the luc', 'tri tue', 'tri khon',
  'khon ngoan', 'may man', 'me luc', 'phong thu', 'tan cong', 'sat thuong',
  'toc do', 'bao kich', 'chi mang', 'hoi phuc', 'nang luong', 'cap do',
  'hang muc', 'pham cap', 'do hiem', 'cap thuong', 'cap hiem', 'loai thuong',
  'tong cong', 'tong ket', 'lop nhan vat', 'danh hieu', 'canh gioi', 'tu vi',
  'chien luc', 'hao cam', 'do hao cam', 'quan he', 'thoi gian', 'khu vuc',
  'luu y', 'ghi chu', 'tom tat', 'dong vang', 'dong bac', 'tien vang',
  'tien bac', 'xu vang', 'xu bac', 'doi giay', 'mui ten', 'mui kiem',
  'luoi kiem', 'ban tay', 'anh mat', 'nu cuoi', 'buoc chan', 'khuon mat',
  'doi mat', 'khong khi', 'bau troi', 'mat dat', 'anh sang', 'bong toi',
  'buoi sang', 'buoi chieu', 'buoi toi', 'hom nay', 'ngay mai', 'hom qua',
  'hien tai', 'qua khu', 'tuong lai', 'binh thuong', 'hiem co', 'pho thong',
]);

const VIETNAMESE_VOWEL_RE =
  /[aàáảãạăằắẳẵặâầấẩẫậeèéẻẽẹêềếểễệiìíỉĩịoòóỏõọôồốổỗộơờớởỡợuùúủũụưừứửữựyỳýỷỹỵ]/i;

const VALID_ROMAN_NUMERAL_RE = /^(?:I{1,3}|IV|V|VI{1,3}|IX|X)$/;

const PURE_ASCII_LATIN_WORD_RE = /^[A-Za-z][A-Za-z0-9'_-]*$/;

/**
 * Detects truncated Vietnamese word fragments caused by ASCII `\b` or fixed-length slicing
 * (e.g. "Tân Th", "Thủ Vệ Tinh Th", "Bình Máu Nh", "Boss Nh").
 */
export function hasTruncatedVietnameseToken(raw: string): boolean {
  const words = String(raw || '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);
  if (!words.length) return false;
  for (const w of words) {
    if (/^\d+$/.test(w)) continue;
    if (VALID_ROMAN_NUMERAL_RE.test(w)) continue;
    // Any alphabetic token with NO vowel (e.g. "Th", "Nh", "Ch", "Ph", "Kh", "Tr", "Ng", "Ngh", "Gi", "Qu", "T", "N")
    // unless it is a recognized 2–3 letter all-caps acronym (e.g. "VR", "FBI", "CIA", "SCP")
    if (!VIETNAMESE_VOWEL_RE.test(w)) {
      const isShortAllCapsAcronym = /^[A-Z]{2,3}$/.test(w);
      if (!isShortAllCapsAcronym) return true;
    }
  }
  return false;
}

function trimKeywordWholeWords(raw: string, maxLen = 64): string {
  const clean = String(raw || '')
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  // Never slice mid-word; keep intact leading words within maxLen
  const words = clean.split(' ');
  const kept: string[] = [];
  let len = 0;
  for (const w of words) {
    const nextLen = len ? len + 1 + w.length : w.length;
    if (nextLen > maxLen) break;
    kept.push(w);
    len = nextLen;
  }
  return kept.join(' ').trim();
}

function isValidProperKeywordCandidate(
  raw: string,
  options?: { allowKnownEntity?: boolean },
): boolean {
  const clean = String(raw || '')
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length < 2 || clean.length > 64) return false;
  if (/^\d+(?:[.,/+-]\d+)*$/.test(clean)) return false;
  if (/^[+\-]\s*\d/.test(clean)) return false;
  if (hasTruncatedVietnameseToken(clean)) return false;

  const norm = normalizeMemoryTextKey(clean);
  if (!norm || norm.length < 2) return false;
  if (BLOCKED_GARBAGE_KEYWORDS.has(norm)) return false;

  const tokens = norm.split(' ').filter(Boolean);
  if (!tokens.length || tokens.length > 6) return false;
  if (
    tokens.every(
      (t) =>
        BLOCKED_GARBAGE_KEYWORDS.has(t) ||
        COMMON_CAPITALIZED_STARTERS.has(t) ||
        STOP_WORDS.has(t),
    )
  ) {
    return false;
  }

  // Reject RPG stat/currency/level label patterns like "Lv 5", "EXP +200", "STR 12", "Bạc 50", "Hạng C"
  if (
    /^(?:lv\.?|level|cap|hang|tang|trang|chuong|phan|muc|str|agi|vit|int|wis|dex|luk|hp|mp|sp|exp)\s*[:：+\-]?\s*[a-z0-9]+$/i.test(
      norm,
    )
  ) {
    return false;
  }

  const hasSpaces = clean.includes(' ');
  const startsUpper = /^\p{Lu}/u.test(clean);
  const hasMixedUpper = /\p{Lu}/u.test(clean.slice(1));
  if (!hasSpaces) {
    if (!startsUpper && !hasMixedUpper) return false;
    if (
      COMMON_CAPITALIZED_STARTERS.has(tokens[0]) ||
      STOP_WORDS.has(tokens[0]) ||
      BLOCKED_GARBAGE_KEYWORDS.has(tokens[0])
    ) {
      return false;
    }
    // Single-word entities explicitly passed from known NPC/character rosters are allowed (>= 2 chars)
    if (options?.allowKnownEntity) {
      return clean.length >= 2;
    }
    // For single words extracted from free prose:
    // Reject single Vietnamese accented/short syllables (almost always generic nouns/starters like "Lợi", "Bạc", "Mạch", "Thủ", "Nhỏ", "Hạng");
    // Allow only distinct non-stopword foreign/IGN proper nouns (pure Latin ASCII, >= 4 chars, not ALL-CAPS stat code)
    if (!PURE_ASCII_LATIN_WORD_RE.test(clean)) {
      return false;
    }
    if (/^[A-Z]{2,5}$/.test(clean)) {
      return false;
    }
    return clean.length >= 4;
  }

  // For multi-word phrases, ensure not every word is a generic starter/stopword/stat word
  const meaningfulTokens = tokens.filter(
    (t) =>
      !COMMON_CAPITALIZED_STARTERS.has(t) &&
      !STOP_WORDS.has(t) &&
      !BLOCKED_GARBAGE_KEYWORDS.has(t),
  );
  if (meaningfulTokens.length === 0) return false;
  // Require at least one capitalized word in multi-word phrases
  if (!/\p{Lu}/u.test(clean)) return false;
  return true;
}

function expandParenthesizedNameVariants(rawName: string): string[] {
  const clean = String(rawName || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const out = new Set<string>([clean]);
  const parenMatch = clean.match(/^([^(（]+?)\s*[(（]\s*([^)）]+?)\s*[)）]\s*$/);
  if (parenMatch) {
    const outer = parenMatch[1].trim();
    const inner = parenMatch[2].trim();
    if (outer) out.add(outer);
    if (inner) out.add(inner);
  }
  const strippedParen = clean
    .replace(/\s*[(（][^()（）]{1,40}[)）]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (strippedParen) out.add(strippedParen);
  return Array.from(out);
}

export function buildMcAliasKeySet(
  mcName?: string,
  mcAliases?: string[],
): Set<string> {
  const keys = new Set<string>();
  const addVariant = (raw?: string) => {
    for (const v of expandParenthesizedNameVariants(String(raw || ''))) {
      const nk = normalizeMemoryTextKey(v);
      if (nk && nk.length >= 2) {
        keys.add(nk);
      }
    }
  };
  addVariant(mcName);
  for (const a of mcAliases || []) {
    addVariant(a);
  }
  return keys;
}

export function isKeywordMatchingMcAlias(
  keyword: string,
  mcAliasKeys: Set<string>,
): boolean {
  if (!mcAliasKeys || mcAliasKeys.size === 0) return false;
  const variants = expandParenthesizedNameVariants(keyword);
  for (const v of variants) {
    const nk = normalizeMemoryTextKey(v);
    if (!nk) continue;
    if (mcAliasKeys.has(nk)) return true;
    // Also detect near-identical single-word IGN variants (e.g. Wavy vs Wabyss sharing >= 3-char prefix when same short IGN style)
    if (!nk.includes(' ') && nk.length >= 4) {
      for (const mk of mcAliasKeys) {
        if (!mk.includes(' ') && mk.length >= 4) {
          if (nk === mk) return true;
          if (
            (nk.startsWith(mk) || mk.startsWith(nk)) &&
            Math.min(nk.length, mk.length) >= 4
          ) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

export function filterAndDeduplicateShardKeywords(
  rawKeywords: string[],
  options?: {
    knownEntities?: string[];
    mcName?: string;
    mcAliases?: string[];
    isCutaway?: boolean;
    maxKeywords?: number;
  },
): string[] {
  const maxKeywords = options?.maxKeywords ?? 6;
  const mcAliasKeys = buildMcAliasKeySet(options?.mcName, options?.mcAliases);
  const knownEntityKeys = new Set(
    (options?.knownEntities || [])
      .flatMap((e) => expandParenthesizedNameVariants(e))
      .map((e) => normalizeMemoryTextKey(e))
      .filter(Boolean),
  );

  // Pick a clean canonical display name for MC (prefer outer/clean name without duplicated parentheses)
  const canonicalMcDisplay = (() => {
    const firstRaw = String(options?.mcName || options?.mcAliases?.[0] || '').trim();
    if (!firstRaw) return '';
    const variants = expandParenthesizedNameVariants(firstRaw);
    const nonParen = variants.find((v) => !/[()（）]/.test(v) && v.length >= 2);
    return trimKeywordWholeWords(nonParen || firstRaw, 48);
  })();

  const nonMcResults: string[] = [];
  const mcCandidates: string[] = [];
  const seenKeys = new Set<string>();

  for (const raw of rawKeywords || []) {
    const trimmed = trimKeywordWholeWords(raw, 64);
    if (!trimmed) continue;
    const isKnown = knownEntityKeys.has(normalizeMemoryTextKey(trimmed));
    if (!isValidProperKeywordCandidate(trimmed, { allowKnownEntity: isKnown })) {
      continue;
    }

    // Check if this keyword is the MC or an MC alias/parenthesized pair
    if (isKeywordMatchingMcAlias(trimmed, mcAliasKeys)) {
      mcCandidates.push(trimmed);
      continue;
    }

    // Deduplicate parenthesized forms like "A ( B )" vs "A" / "B"
    const variants = expandParenthesizedNameVariants(trimmed);
    const variantKeys = variants.map((v) => normalizeMemoryTextKey(v)).filter(Boolean);
    if (variantKeys.some((vk) => seenKeys.has(vk))) continue;

    // Clean display form: prefer form without redundant inner spaces inside parentheses
    const cleanDisplay = trimmed.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
    for (const vk of variantKeys) seenKeys.add(vk);
    nonMcResults.push(cleanDisplay);
    if (nonMcResults.length >= maxKeywords) break;
  }

  // Collapse all MC variants into AT MOST 1 tag, or omit MC tag when >= 2 real non-MC tags already exist
  // (since non-cutaway shards default to being about the MC)
  if (nonMcResults.length >= 2) {
    return nonMcResults.slice(0, maxKeywords);
  }
  if (mcCandidates.length > 0 && nonMcResults.length < maxKeywords) {
    const pickedMc =
      canonicalMcDisplay &&
      isValidProperKeywordCandidate(canonicalMcDisplay, { allowKnownEntity: true })
        ? canonicalMcDisplay
        : mcCandidates
            .map((c) => {
              const noParen = expandParenthesizedNameVariants(c).find(
                (v) => !/[()（）]/.test(v) && v.length >= 2,
              );
              return trimKeywordWholeWords(noParen || c, 48);
            })
            .find((c) =>
              isValidProperKeywordCandidate(c, { allowKnownEntity: true }),
            ) || '';
    if (pickedMc) {
      const pk = normalizeMemoryTextKey(pickedMc);
      if (pk && !seenKeys.has(pk)) {
        nonMcResults.push(pickedMc);
      }
    }
  }
  return nonMcResults.slice(0, maxKeywords);
}

export function extractProperNounKeywords(
  text: string,
  entities?: string[],
  maxKeywords = 6,
  options?: {
    mcName?: string;
    mcAliases?: string[];
    isCutaway?: boolean;
  },
): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();
  const pushCandidate = (raw: string, allowKnownEntity = false) => {
    const clean = trimKeywordWholeWords(raw, 64);
    if (!isValidProperKeywordCandidate(clean, { allowKnownEntity })) return;
    const norm = normalizeMemoryTextKey(clean);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    candidates.push(clean);
  };

  for (const ent of entities || []) {
    pushCandidate(ent, true);
  }

  // Strip MVU/HUD/reward clutter BEFORE scanning prose for proper nouns
  const cleanedText = stripMvuHudAndRewardBlocks(String(text || ''))
    .replace(/\[(?:Tuyến NPC|Trang|Chương|Thế giới song song)[^\]]*\]/gi, ' ')
    .replace(/(?:^|\n|\s)(?:Hành động(?:\s+người\s+chơi)?|Diễn biến|Nhân vật|Địa điểm)\s*:/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1) Multi-word capitalized proper noun phrases using Unicode-safe boundaries (NEVER ASCII \b which breaks Vietnamese diacritics!)
  const multiWordRe =
    /(?:^|[^\p{L}\p{N}'_-])(\p{Lu}[\p{L}\p{N}'_-]{1,22}(?:[ \t]+\p{Lu}[\p{L}\p{N}'_-]{1,22}){1,4})(?=$|[^\p{L}\p{N}'_-])/gu;
  let multiMatch: RegExpExecArray | null;
  while ((multiMatch = multiWordRe.exec(cleanedText)) !== null) {
    const rawPhrase = multiMatch[1];
    if (!rawPhrase) continue;
    const words = rawPhrase.trim().split(/\s+/);
    while (words.length > 1) {
      const firstRawLower = words[0].trim().toLowerCase();
      const firstNorm = normalizeMemoryTextKey(words[0]);
      if (
        firstRawLower !== 'thất' &&
        (COMMON_CAPITALIZED_STARTERS.has(firstNorm) ||
          STOP_WORDS.has(firstNorm) ||
          BLOCKED_GARBAGE_KEYWORDS.has(firstNorm))
      ) {
        words.shift();
      } else {
        break;
      }
    }
    if (words.length >= 2) {
      pushCandidate(words.join(' '), false);
    } else if (words.length === 1) {
      pushCandidate(words[0], false);
    }
    if (candidates.length >= maxKeywords * 3) break;
  }

  // 2) Single foreign/IGN proper nouns appearing mid-sentence (lookbehind-free for full Safari/iOS compatibility)
  const midSentenceRe =
    /(?:[^\n.!?:;…]\s)(\p{Lu}[\p{L}\p{N}'_-]{3,22})(?=$|[^\p{L}\p{N}'_-])/gu;
  let midMatch: RegExpExecArray | null;
  while ((midMatch = midSentenceRe.exec(cleanedText)) !== null) {
    const word = midMatch[1];
    if (!word) continue;
    const norm = normalizeMemoryTextKey(word);
    const coveredByPhrase = candidates.some((r) =>
      ` ${normalizeMemoryTextKey(r)} `.includes(` ${norm} `),
    );
    if (coveredByPhrase) continue;
    pushCandidate(word, false);
    if (candidates.length >= maxKeywords * 3) break;
  }

  return filterAndDeduplicateShardKeywords(candidates, {
    knownEntities: entities,
    mcName: options?.mcName,
    mcAliases: options?.mcAliases,
    isCutaway: options?.isCutaway,
    maxKeywords,
  });
}

function tokenizeKeywords(text: string): string[] {
  const norm = normalizeMemoryTextKey(text);
  if (!norm) return [];
  const rawTokens = norm.split(' ');
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tok of rawTokens) {
    if (tok.length < 3 || STOP_WORDS.has(tok) || /^\d+$/.test(tok)) continue;
    if (!seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
    }
  }
  return out;
}

export function extractMemoryKeywords(
  title: string,
  content: string,
  entities?: string[],
): string[] {
  return extractProperNounKeywords(
    [title, content].filter(Boolean).join(' '),
    entities,
    6,
  );
}

export function countWordsForMemory(text: string): number {
  const clean = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 0;
  return clean.split(' ').filter(Boolean).length;
}

export const EXTENDED_VR_MEMORY_GENRE_IDS = [
  'xianxia_vrmmo',
  'eidolon_vrmmo',
] as const;

export const EXTENDED_VR_MEMORY_BADGE_LABEL =
  '[Chế độ VRMMO: Trí nhớ mở rộng x2]';

const EXTENDED_VR_LEGACY_WORLD_PATTERNS = [
  'thai so linh gioi',
  'tu tien vrmmo',
  'eidolon: royal road',
  'eidolon royal road',
  'royal road',
  'con duong de vuong',
  'luc dia versailles',
];

export interface ExtendedVrMemoryProfile {
  enabled: boolean;
  badgeLabel: string;
  maxOutputTokens: number;
  hybridRagTopK: number;
  hybridRagMaxChars: number;
  hybridRagShardMaxChars: number;
  vectorRagTopK: number;
  autoBooksMaxMatches: number;
  journalPromptMaxChars: number;
  microMaxBullets: number;
  dossierPromptMaxChars: number;
  dossierMaxActive: number;
  backfillRawMemoryCap: number;
  assistantSliceForPageExtract: number;
  assistantSliceForBackfillPage: number;
}

/**
 * Tự động kích hoạt Chế độ Trí Nhớ Mở Rộng Chuyên Sâu (Extended VR Memory Profile)
 * CHỈ cho 2 thế giới: Tu Tiên VRMMO (`xianxia_vrmmo`) và Royal Road (`eidolon_vrmmo`).
 */
export function isExtendedVrMemoryWorld(
  world?: Partial<WorldInfo> | null,
  explicitGenre?: WorldGenreId | null,
): boolean {
  const genre = explicitGenre ?? world?.genre;
  if (genre === 'xianxia_vrmmo' || genre === 'eidolon_vrmmo') {
    return true;
  }
  if (genre) {
    return false;
  }
  const normName = normalizeMemoryTextKey(world?.name || '');
  if (!normName) return false;
  return EXTENDED_VR_LEGACY_WORLD_PATTERNS.some((pat) =>
    normName.includes(pat),
  );
}

export interface MemoryCompartmentBudgets {
  tokenBudget: number;
  totalChars: number;
  npcCompartmentChars: number;
  plotCompartmentChars: number;
  longTermContextMaxChars: number;
  hybridRagMaxChars: number;
  journalPromptMaxChars: number;
  vectorRagMaxItems: number;
  hybridRagTopK: number;
}

export function clampMemoryTokenBudget(raw?: number | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_MEMORY_TOKEN_BUDGET;
  }
  return Math.min(
    MAX_MEMORY_TOKEN_BUDGET,
    Math.max(MIN_MEMORY_TOKEN_BUDGET, Math.round(raw)),
  );
}

export function resolveCompartmentCharBudgets(
  memory?: Partial<MemoryManagerConfig> | null,
  extendedVrMode = false,
): MemoryCompartmentBudgets {
  const tokenBudget = clampMemoryTokenBudget(memory?.memoryTokenBudget);
  const multiplier = extendedVrMode ? 4.5 : 4.4;
  const totalChars = Math.round(tokenBudget * multiplier);
  // Ngăn 1 (Hồ sơ Nhân vật - NPC) luôn có ngân sách ưu tiên cố định, không bao giờ bị sự kiện/địa điểm đẩy mất
  const npcCompartmentChars = Math.max(18000, Math.round(totalChars * 0.34));
  // Ngăn 2 (Sự kiện Cốt truyện & Nhật ký dài) dùng ngân sách dồi dào chung cho TẤT CẢ các thế giới
  const plotCompartmentChars = Math.max(38000, totalChars - npcCompartmentChars);
  return {
    tokenBudget,
    totalChars,
    npcCompartmentChars,
    plotCompartmentChars,
    longTermContextMaxChars: Math.max(
      16000,
      Math.round(plotCompartmentChars * 0.42),
    ),
    hybridRagMaxChars: Math.max(28000, Math.round(plotCompartmentChars * 0.62)),
    journalPromptMaxChars: Math.max(
      52000,
      Math.round(plotCompartmentChars * 0.95),
    ),
    vectorRagMaxItems: 15,
    hybridRagTopK: 15,
  };
}

export function resolveExtendedVrMemoryProfile(
  world?: Partial<WorldInfo> | null,
  explicitGenre?: WorldGenreId | null,
  memoryTokenBudget?: number | null,
): ExtendedVrMemoryProfile {
  const enabled = isExtendedVrMemoryWorld(world, explicitGenre);
  const budgets = resolveCompartmentCharBudgets(
    typeof memoryTokenBudget === 'number' ? { memoryTokenBudget } : null,
    enabled,
  );
  // Áp dụng cấu hình trí nhớ dài & đầy đủ thống nhất cho TẤT CẢ các thế giới (không phân biệt VRMMO hay thể loại khác)
  return {
    enabled,
    badgeLabel: EXTENDED_VR_MEMORY_BADGE_LABEL,
    maxOutputTokens: 10240,
    hybridRagTopK: budgets.hybridRagTopK,
    hybridRagMaxChars: budgets.hybridRagMaxChars,
    hybridRagShardMaxChars: 4800,
    vectorRagTopK: budgets.vectorRagMaxItems,
    autoBooksMaxMatches: 16,
    journalPromptMaxChars: budgets.journalPromptMaxChars,
    microMaxBullets: 32,
    dossierPromptMaxChars: budgets.npcCompartmentChars,
    dossierMaxActive: 100,
    backfillRawMemoryCap: 64,
    assistantSliceForPageExtract: 24000,
    assistantSliceForBackfillPage: 12000,
  };
}

export function resolveTargetShardRangeForPage(
  text: string,
  _options?: { extendedVrMode?: boolean },
): {
  wordCount: number;
  minShards: number;
  maxShards: number;
  targetWordsPerShard: number;
} {
  // Đếm từ trên văn bản cốt truyện sạch (đã lọc MVU/HUD/Phần thưởng) để chia mảnh chuẩn xác cho mọi thế giới
  const cleanStory = cleanNarrativePreserveParagraphs(text);
  const wordCount = countWordsForMemory(cleanStory || text);
  let targetShards: number;
  if (wordCount < 950) {
    targetShards = 1;
  } else if (wordCount < 1650) {
    // Trang ngắn/vừa ~1.000–1.649 chữ -> chia đều 2 mảnh (~500–820 chữ/mảnh)
    targetShards = 2;
  } else if (wordCount < 2350) {
    // Trang vừa ~1.650–2.349 chữ -> chia đều 3 mảnh (~550–780 chữ/mảnh)
    targetShards = 3;
  } else if (wordCount < 2950) {
    // Trang khá dài ~2.350–2.949 chữ -> chia đều 4 mảnh (~590–740 chữ/mảnh)
    targetShards = 4;
  } else if (wordCount <= 4300) {
    // Trang dài ~2.950–4.300 chữ -> mục tiêu chuẩn 5 mảnh (600–800+ chữ/mảnh)
    targetShards = 5;
  } else {
    targetShards = Math.min(8, Math.max(5, Math.round(wordCount / 700)));
  }
  const targetWordsPerShard = Math.max(
    1,
    Math.round(wordCount / Math.max(1, targetShards)),
  );
  return {
    wordCount,
    minShards: targetShards,
    maxShards: targetShards,
    targetWordsPerShard,
  };
}

const PRESET_UI_AND_META_TAG_NAMES_SRC =
  '(?:lk_stamp|lk_paper|lk_status|lk_cot|lk_mind|wave_mind|lk_parallel|wave_parallel|lk_choices|lk_review|lk_ruby|lkstatus|lkparallel|lkstamp|lkpaper|lkcot|lkmind|UpdateVariable|mvu_state|JSONPatch|initvar|scene_audit|visual_memory|story_image_prompts|image_prompts|fate_ui|status_panel|thinking|thought|reasoning|analysis|plan|outline|scratchpad)';

const TECHNICAL_META_BLOCK_RE = new RegExp(
  `<(${PRESET_UI_AND_META_TAG_NAMES_SRC})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`,
  'gi',
);

const UNCLOSED_PRESET_UI_TAIL_RE = new RegExp(
  `<${PRESET_UI_AND_META_TAG_NAMES_SRC}\\b[^>]*>[\\s\\S]*$`,
  'gi',
);

const STRAY_PRESET_UI_SINGLE_TAG_RE = new RegExp(
  `<\\/?${PRESET_UI_AND_META_TAG_NAMES_SRC}\\b[^>]*>?`,
  'gi',
);

const BROKEN_LK_OR_META_FRAGMENT_RE =
  /<\/?(?:lk_[a-zA-Z0-9_-]*|lk\b[a-zA-Z0-9_-]*|wave_[a-zA-Z0-9_-]*|UpdateVariable|mvu_state|JSONPatch|initvar|thinking|thought|reasoning|scene_audit)[^>]*>?/gi;

const MANGLED_TAGLESS_PRESET_TOKEN_RE =
  /\b(?:lk_?(?:status|parallel|stamp|paper|cot|mind|choices|review|ruby)|wave_?(?:mind|parallel)|UpdateVariable|mvu_state|JSONPatch)\b/gi;

const BROKEN_HTML_TAG_RE =
  /<\/?(?:div|span|p|br|hr|table|tr|td|th|thead|tbody|details|summary|section|article|aside|header|footer|ul|ol|li|pre|code|blockquote|font|style|script|svg|img|b|i|u|s|em|strong|small|sub|sup|h[1-6])(?:\s[^>\n]*)?>?/gi;

const DANGLING_OPEN_XML_TAIL_RE = /<[a-zA-Z_][a-zA-Z0-9_:-]{1,32}(?:[\s=][^>\n]*)?$/gm;
const DANGLING_CLOSE_XML_HEAD_RE = /<\/[a-zA-Z_][a-zA-Z0-9_:-]{1,32}\s*>?/g;

const POLLUTED_PRESET_UI_DETECT_RE = new RegExp(
  `<\\/?${PRESET_UI_AND_META_TAG_NAMES_SRC}\\b`,
  'i',
);

/**
 * Phát hiện các thẻ XML/HTML bị vỡ, chưa đóng hoặc sót dấu hiệu preset/meta
 * (<lk_, </lk, lkstatus, lkparallel, UpdateVariable, <thinking, <div>...).
 */
export function containsBrokenOrPollutedPresetXml(text: string): boolean {
  const s = String(text || '');
  if (!s) return false;
  if (
    /<\/?(?:lk_?|wave_)/i.test(s) ||
    MANGLED_TAGLESS_PRESET_TOKEN_RE.test(s) ||
    /<\/?(?:thinking|thought|reasoning|UpdateVariable|mvu_state|JSONPatch|initvar|scene_audit|fate_ui|status_panel|visual_memory|story_image_prompts)\b/i.test(
      s,
    ) ||
    /\b(?:thinking|thought|reasoning)\s*>/i.test(s) ||
    /<\/(?:div|span|p|table|tr|td|th|details|summary|section|article|font|style|script|ul|ol|li|pre|code|blockquote)\b/i.test(
      s,
    ) ||
    /<(?:div|span|table|tr|td|details|summary|style|script|font)\b(?:\s[^>\n]*)?>?/i.test(
      s,
    )
  ) {
    MANGLED_TAGLESS_PRESET_TOKEN_RE.lastIndex = 0;
    return true;
  }
  MANGLED_TAGLESS_PRESET_TOKEN_RE.lastIndex = 0;
  // Unclosed `<tag` without closing `>` (ignore math comparison `< 10` or `<5`)
  if (/<\/?[a-zA-Z_][a-zA-Z0-9_:-]{1,28}(?:\s+[^>\n]*)?$/m.test(s)) {
    return true;
  }
  // Orphan closing XML tag like `</tag` or `</tag>`
  if (/<\/[a-zA-Z_][a-zA-Z0-9_:-]{1,28}>?/i.test(s)) {
    return true;
  }
  return false;
}

/**
 * BẮT BUỘC gọi hàm này trước MỌI quy trình trích xuất thực thể, tạo từ khóa,
 * tóm tắt hay lập chỉ mục Vector RAG để loại bỏ hoàn toàn nội dung thẻ giao diện
 * Preset Kính Giới (<lk_stamp>, <lk_paper>, <lk_status>, <UpdateVariable>, <thinking>...).
 */
export function stripPresetUiAndMetaTagsForMemory(rawText: string): string {
  let out = String(rawText || '').replace(/\r\n?/g, '\n');
  if (!out) return '';
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out.replace(TECHNICAL_META_BLOCK_RE, '\n');
    if (next === out) break;
    out = next;
  }
  out = out
    .replace(UNCLOSED_PRESET_UI_TAIL_RE, '\n')
    .replace(STRAY_PRESET_UI_SINGLE_TAG_RE, '\n')
    .replace(BROKEN_LK_OR_META_FRAGMENT_RE, ' ')
    .replace(MANGLED_TAGLESS_PRESET_TOKEN_RE, ' ')
    .replace(BROKEN_HTML_TAG_RE, ' ')
    .replace(/<\/?(?:novel_chapter|content)\b[^>]*>?/gi, '\n')
    .replace(DANGLING_OPEN_XML_TAIL_RE, '')
    .replace(DANGLING_CLOSE_XML_HEAD_RE, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return out;
}

export function containsPollutedPresetUiTag(text: string): boolean {
  const s = String(text || '');
  if (!s) return false;
  return (
    POLLUTED_PRESET_UI_DETECT_RE.test(s) ||
    containsBrokenOrPollutedPresetXml(s) ||
    /(?:^|\n)[ \t]*:{3,}[ \t]*(?:status|dashboard|hud|panel|system|meta|hau[-_ ]?dai)/im.test(s) ||
    /📊\s*(?:Hậu\s*Đài|Bảng\s*(?:Thông\s*Số|Trạng\s*Thái))/iu.test(s)
  );
}

const RECEIPT_OR_BILL_DUMP_RE =
  /\b(?:hóa\s*đơn|biên\s*lai|phiếu\s*(?:tính\s*tiền|thanh\s*toán|thu\s*chi)|tạm\s*tính|tổng\s*(?:tiền|cộng\s*thanh\s*toán|hóa\s*đơn)|tiền\s*(?:thừa|thối)|thuế\s*vat|phí\s*phục\s*vụ|quét\s*mã\s*(?:qr)?\s*thanh\s*toán|đã\s*thanh\s*toán\s*\d|số\s*dư\s*(?:tài\s*khoản|còn\s*lại)|chuyển\s*khoản\s*(?:số\s*tiền|qua|thành\s*công))\b/iu;

const MENU_OR_FOOD_ORDER_RE =
  /\b(?:thực\s*đơn|menu|bảng\s*giá|gọi\s*món|món\s*khai\s*vị|món\s*tráng\s*miệng|đơn\s*hàng\s*(?:giao|đồ\s*ăn)|combo\s*(?:tiết\s*kiệm|trưa|tối)|giá\s*niêm\s*yết)\b/iu;

const SMALL_RETAIL_PURCHASE_RE =
  /\b(?:mua|gọi|đặt|order|thanh\s*toán|chi\s*trả|trả\s*tiền|tốn|hết|mặc\s*cả|giá)\b[^.!?\n]{0,68}(?:\d[\d.,]*\s*(?:k|nghìn|ngàn|trăm|đồng|vnđ|vnd|tệ|nhân\s*dân\s*tệ|yên|won|đô(?:\s*la)?|usd|\$|xu|bạc|lượng|đồng\s*vàng|beli|berry))\b/iu;

const ORDINARY_SHOP_ADDRESS_RE =
  /(?:\b(?:địa\s*chỉ(?:\s*quán|\s*cửa\s*hàng)?|quán\s*(?:ăn|cà\s*phê|trà\s*sữa|phở|bún|cơm|nhậu|bar|nước|lẩu|nướng)|nhà\s*hàng|tiệm\s*(?:bánh|cà\s*phê|tạp\s*hóa|thuốc|sách|tóc|giặt)|cửa\s*hàng|siêu\s*thị|trung\s*tâm\s*thương\s*mại)\b[^.!?\n]{0,75}\b(?:địa\s*chỉ|nằm\s*(?:ở|tại|trên)|tọa\s*lạc|số\s*(?:nhà\s*)?\d+|đường\s+\p{Lu}|phố\s+\p{Lu}|ngõ\s+\d+|hẻm\s+\d+|khu\s*phố|phường\s+\p{Lu}|quận\s+\p{Lu}))|(?:^\s*(?:[-*•]\s*)?📍?\s*địa\s*chỉ\s*[:：])/imu;

const MAJOR_PLOT_EXEMPTION_RE =
  /\b(?:căn\s*cứ\s*bí\s*mật|mật\s*thất|tổng\s*bộ|ám\s*sát|phục\s*kích|phản\s*bội|giao\s*ước|huyết\s*thệ|lời\s*thề|lời\s*hứa|tín\s*vật|bảo\s*vật|cổ\s*vật|di\s*vật|đột\s*phá|bí\s*mật|chân\s*tướng|manh\s*mối|tỏ\s*tình|đính\s*ước|uy\s*hiếp|trọng\s*thương|tử\s*chiến)\b/iu;

const TURNING_POINT_MAJOR_ASSET_RE =
  /(?:\b(?:mua|tậu|chốt\s*đơn|sở\s*hữu|đứng\s*tên|sang\s*tên|bàn\s*giao|nhận\s*nhà|mua\s*đứt)\b[^.!?\n]{0,42}\b(?:nhà|căn\s*hộ|penthouse|biệt\s*thự|villa|chung\s*cư|mảnh\s*đất|lô\s*đất|bất\s*động\s*sản|tòa\s*nhà|xe(?:\s*(?:hơi|sang|thể\s*thao|mô\s*tô|bmw|mercedes|porsche|ferrari|lamborghini|rolls|audi|lexus|maybach|g63|bentley|mclaren))?|siêu\s*xe|studio|công\s*ty|doanh\s*nghiệp|cổ\s*phần|thương\s*hiệu|du\s*thuyền|bảo\s*vật|pháp\s*bảo|sổ\s*đỏ)\b)|(?:\b(?:mua\s*(?:biệt\s*thự|penthouse|căn\s*hộ|nhà|siêu\s*xe|xe\s*sang|công\s*ty|studio)|tậu\s*(?:nhà|xe|siêu\s*xe|biệt\s*thự|căn\s*hộ)|sang\s*tên\s*(?:sổ\s*đỏ|nhà|xe|căn\s*hộ))\b)/iu;

const TURNING_POINT_CONTRACT_DEAL_RE =
  /\b(?:ký(?:\s*kết)?\s*(?:hợp\s*đồng|thỏa\s*thuận|văn\s*bản|biên\s*bản|độc\s*quyền|chuyển\s*nhượng|ghi\s*nhớ)|hợp\s*đồng\s*(?:độc\s*quyền|nghệ\s*sĩ|quảng\s*cáo|đại\s*diện|thu\s*âm|chuyển\s*nhượng|tỷ|triệu)|đầu\s*tư\s*(?:vào|dự\s*án|công\s*ty|\d)|góp\s*vốn|sáng\s*lập|thành\s*lập\s*(?:công\s*ty|studio|hãng|bang\s*hội)|chốt\s*(?:hợp\s*đồng|thương\s*vụ|đầu\s*tư)|chuyển\s*khoản\s*(?:\d[\d.,]*\s*(?:tỷ|triệu\s*(?:đô|usd|vnđ|đồng))))\b/iu;

const TURNING_POINT_RELATIONSHIP_SECRET_RE =
  /\b(?:tỏ\s*tình|đính\s*ước|cầu\s*hôn|kết\s*hôn|ly\s*hôn|chia\s*tay|từ\s*mặt|phản\s*bội|trở\s*mặt|hòa\s*giải|bái\s*sư|nhận\s*đệ\s*tử|kết\s*nghĩa|kết\s*đồng\s*minh|liên\s*minh|tuyên\s*chiến|ám\s*sát|phục\s*kích|cứu\s*mạng|lộ\s*thân\s*phận|thân\s*phận\s*thật|tiết\s*lộ\s*bí\s*mật|huyết\s*thệ|giao\s*ước|mật\s*ước|lần\s*đầu\s*(?:gặp|chạm\s*trán|hợp\s*tác|tới\s*nhà|đến\s*căn\s*hộ)|bảo\s*lưu\s*(?:kết\s*quả|học\s*tập)?|thôi\s*học|nhập\s*học|tốt\s*nghiệp|thăng\s*chức|bổ\s*nhiệm|sa\s*thải|vén\s*màn|chân\s*tướng|tín\s*vật|di\s*vật)\b/iu;

const TURNING_POINT_WORK_DEBUT_RE =
  /\b(?:ra\s*mắt|phát\s*hành|công\s*bố|debut|trình\s*làng|lên\s*sóng|đoạt\s*giải|quán\s*quân|á\s*quân|vô\s*địch|bảng\s*xếp\s*hạng|top\s*1\b|cháy\s*vé|concert|live\s*show|album\s*(?:đầu\s*tay|mới)|ep\s+đầu\s*tay|single\s*(?:đầu\s*tay|mới)|mv\s*(?:mới|đầu\s*tay)|tác\s*phẩm\s*(?:đầu\s*tay|mới)|xuất\s*bản|đăng\s*tải\s*tác\s*phẩm|đột\s*phá\s*(?:cảnh\s*giới|tu\s*vi)|thăng\s*cấp)\b/iu;

/**
 * Kiểm tra xem văn bản có chứa sự kiện bước ngoặt cốt truyện thực sự hay không:
 * mua tài sản lớn, ký hợp đồng/đầu tư, gặp gỡ/thay đổi quan hệ NPC quan trọng, ra mắt tác phẩm.
 */
export function hasMajorTurningPointMilestone(text: string): boolean {
  const clean = stripPresetUiAndMetaTagsForMemory(text)
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length < 18) return false;
  return (
    TURNING_POINT_MAJOR_ASSET_RE.test(clean) ||
    TURNING_POINT_CONTRACT_DEAL_RE.test(clean) ||
    TURNING_POINT_RELATIONSHIP_SECRET_RE.test(clean) ||
    TURNING_POINT_WORK_DEBUT_RE.test(clean)
  );
}

const LYRIC_SECTION_TAG_RE =
  /\[(?:verse|chorus|pre-?chorus|hook|bridge|intro|outro|drop|rap|beat|instrumental|melodic|refrain|ver\s*\d*)[^\]]*\]/iu;

const LYRIC_NOTE_OR_LABEL_RE =
  /(?:[♪🎵🎶]|^\s*(?:lời\s*bài\s*hát|lyric|câu\s*rap|đoạn\s*rap|điệp\s*khúc)\s*[:：]|\b(?:nhẩm\s*hát|ngâm\s*nga|cất\s*giọng\s*hát|ngân\s*nga|hát\s*theo\s*nhịp)\b)/iu;

const LYRIC_BAR_TERMS_RE =
  /\b(?:4-bar|8-bar|16-bar|ver\s*\d+|pre-?chorus|beat\s*drop|freestyle|flow\s*rap|punchline|fast\s*flow)\b/iu;

const LYRIC_SLASH_LINES_RE = /[^\n/]{4,58}\s+\/\s+[^\n/]{4,58}/u;

/**
 * Phát hiện các đoạn trích lời bài hát rời rạc (câu rap, hook, điệp khúc, bar cắt vụn)
 * không thuộc về Lyric Vault nguyên văn.
 */
export function isFragmentedLyricGarbage(text: string): boolean {
  const raw = String(text || '').trim();
  if (!raw) return false;
  const clean = stripPresetUiAndMetaTagsForMemory(raw).replace(/\s+/g, ' ').trim();
  if (!clean) return false;

  const isMilestoneSummary =
    hasMajorTurningPointMilestone(clean) && clean.length >= 120;
  if (LYRIC_SECTION_TAG_RE.test(raw) && !isMilestoneSummary) return true;
  if (LYRIC_BAR_TERMS_RE.test(clean) && !isMilestoneSummary) return true;
  if (LYRIC_SLASH_LINES_RE.test(clean) && !isMilestoneSummary) return true;
  if (LYRIC_NOTE_OR_LABEL_RE.test(clean) && !isMilestoneSummary) return true;
  return false;
}

const TRIVIAL_GAMING_CHITCHAT_RE =
  /\b(?:chơi\s*(?:liên\s*minh|lmht|lol|liên\s*quân|tft|đấu\s*trường\s*chân\s*lý|valorant|pubg|csgo|dota|fifa|genshin|game)|leo\s*rank|vào\s*trận|cày\s*rank|chơi\s*nốt\s*ván|rủ\s*(?:nhau\s*)?chơi\s*game|đánh\s*(?:liên\s*minh|lmht|lol|rank|ván))\b/iu;

const TRIVIAL_EATING_ROUTINE_RE =
  /\b(?:ăn\s*(?:cơm|sáng|trưa|tối|khuya|mì(?:\s*tôm|\s*gói)?|phở|bún|cháo|bánh\s*mì|vặt|lẩu|nướng)|uống\s*(?:nước|cà\s*phê|trà\s*sữa|bia|rượu|sữa)|pha\s*(?:mì|cà\s*phê|trà)|nấu\s*(?:cơm|ăn|mì)|gọi\s*(?:cơm|đồ\s*ăn|món)|đi\s*(?:ăn\s*cơm|uống\s*nước|ăn\s*trưa|ăn\s*tối|ăn\s*sáng)|rửa\s*bát|dọn\s*mâm)\b/iu;

const TRIVIAL_HEADPHONE_SCREEN_RE =
  /\b(?:đeo\s*(?:tai\s*nghe|headphone|airpods)|tháo\s*tai\s*nghe|cắm\s*tai\s*nghe|bật\s*nhạc|nghe\s*nhạc|lướt\s*(?:điện\s*thoại|tiktok|facebook|instagram|mạng|tin\s*nhắn|diễn\s*đàn)|cầm\s*điện\s*thoại|xem\s*(?:phim|youtube|clip|livestream)|check\s*tin\s*nhắn)\b/iu;

const TRIVIAL_SLEEP_HYGIENE_RE =
  /\b(?:ngủ\s*(?:trưa|gục|nướng|sớm|muộn|ngon|say)|đi\s*ngủ|chợp\s*mắt|đánh\s*một\s*giấc|thức\s*dậy|tỉnh\s*giấc|vươn\s*vai|ngáp|đánh\s*răng|rửa\s*mặt|tắm\s*rửa|thay\s*(?:quần\s*áo|đồ)|nằm\s*(?:nghỉ|dài|trên\s*giường)|nghỉ\s*ngơi)\b/iu;

const TRIVIAL_SMALLTALK_FILLER_RE =
  /\b(?:tám\s*chuyện|nói\s*phiếm|cười\s*đùa|trêu\s*(?:chọc|đùa)|hỏi\s*thăm\s*sức\s*khỏe|rủ\s*nhau\s*đi\s*dạo|đi\s*dạo|ngồi\s*chờ|ngồi\s*im|nhìn\s*ra\s*cửa\s*sổ|chào\s*buổi\s*sáng|chúc\s*ngủ\s*ngon)\b/iu;

/**
 * Phát hiện các mục rác sinh hoạt vụn vặt (chơi Liên Minh, ăn cơm, đeo tai nghe, ngủ trưa...),
 * câu thoại tán gẫu ngẫu nhiên hoặc đoạn trích lời bài hát rời rạc.
 */
export function isTrivialDailyLifeOrLyricGarbage(text: string): boolean {
  const raw = String(text || '').trim();
  if (!raw) return true;
  if (isFragmentedLyricGarbage(raw)) return true;

  const clean = stripPresetUiAndMetaTagsForMemory(raw)
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length < 14) return true;
  if (hasMajorTurningPointMilestone(clean) || MAJOR_PLOT_EXEMPTION_RE.test(clean)) {
    return false;
  }

  // Bảo vệ mảnh ký ức truyện dài (600–800 chữ / >= 420 ký tự): KHÔNG bao giờ xóa cả đoạn truyện chỉ vì một câu nhắc tới ăn uống/nghỉ ngơi/chờ đợi
  if (clean.length >= 420) {
    return false;
  }

  if (
    TRIVIAL_GAMING_CHITCHAT_RE.test(clean) ||
    TRIVIAL_EATING_ROUTINE_RE.test(clean) ||
    TRIVIAL_HEADPHONE_SCREEN_RE.test(clean) ||
    TRIVIAL_SLEEP_HYGIENE_RE.test(clean) ||
    TRIVIAL_SMALLTALK_FILLER_RE.test(clean)
  ) {
    return true;
  }

  // Câu thoại ngắn thuần tán gẫu bị cắt từ giữa trang
  const trimmed = clean.trim();
  if (
    trimmed.length < 180 &&
    (/^["“「–—-]/.test(trimmed) ||
      (/["”」]/.test(trimmed) &&
        !/\b(?:hợp\s*đồng|tài\s*sản|mua|ký|ra\s*mắt|phát\s*hành|tỏ\s*tình|phản\s*bội|bí\s*mật|nhiệm\s*vụ|chiến\s*đấu|đột\s*phá|ám\s*sát)\b/iu.test(
          trimmed,
        )))
  ) {
    return true;
  }

  return false;
}

/**
 * Phát hiện rác giao dịch tiền lẻ, hóa đơn mua sắm, thực đơn quán ăn hoặc địa chỉ cửa hàng thông thường.
 * Các biến tiền/tài sản do MVU quản lý riêng, tuyệt đối KHÔNG đưa vào Sổ Ký Ức & Lorebook động.
 */
export function isTrivialTransactionOrAddressClutter(text: string): boolean {
  const clean = stripPresetUiAndMetaTagsForMemory(text)
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return false;
  if (clean.length < 550 && (RECEIPT_OR_BILL_DUMP_RE.test(clean) || MENU_OR_FOOD_ORDER_RE.test(clean))) {
    return true;
  }
  if (hasMajorTurningPointMilestone(clean) || MAJOR_PLOT_EXEMPTION_RE.test(clean)) {
    return false;
  }
  // Bảo vệ mảnh truyện dài: chỉ loại bỏ giao dịch tiền lẻ nếu đó là mảnh ngắn chuyên ghi hóa đơn/mua lẻ
  if (clean.length <= 420 && SMALL_RETAIL_PURCHASE_RE.test(clean)) {
    return true;
  }
  if (ORDINARY_SHOP_ADDRESS_RE.test(clean) && clean.length <= 420) {
    return true;
  }
  return false;
}

const FENCED_STATUS_CONTAINER_RE =
  /(?:^|\n)[ \t]*:{3,}[ \t]*(?:status|dashboard|hud|stats?|panel|system|summary|meta|info|author|character|inventory|quest|world|mvu|backend|hau[-_ ]?dai)\b[\s\S]*?(?:\n[ \t]*:{3,}[ \t]*(?=\n|$)|$)/gim;

const TRAILING_DASHBOARD_HEADER_RE =
  /(?:^|\n)[ \t]*(?:#{1,6}[ \t]*|[*_>`•\-–—| \t]*)*(?:[📊📍🧭📌]\s*)?(?:Hậu\s*Đài(?:\s*[&và/+\-]\s*Thông\s*Số)?|Bảng\s*(?:Thông\s*Số|Trạng\s*Thái|Hậu\s*Đài)|Thông\s*Số\s*(?:Nhân\s*Vật|Hiện\s*Tại|Hậu\s*Đài))(?:\s*[:：\-—])?[\s\S]*$/iu;

const INLINE_DASHBOARD_MARKER_RE =
  /(?:^|\s)(?::{3,}\s*)?📊\s*(?:Hậu\s*Đài(?:\s*[&và/+\-]\s*Thông\s*Số)?|Bảng\s*(?:Thông\s*Số|Trạng\s*Thái)|Thông\s*Số|Trạng\s*Thái)[\s\S]*$/iu;

const CURRENT_STATUS_HEADING_LINE_RE =
  /^\s*(?:#{1,6}\s*|[*_>`•\-–—| \t]*)*(?:[📊📍🧭📌🗺️📋⚔️]\s*)?(?:Tình\s*Hình\s*Hiện\s*Tại|Trạng\s*Thái\s*Hiện\s*Tại|Tình\s*Trạng\s*Hiện\s*Tại)(?:\s*[—–\-:：][\s\S]*)?$/iu;

const INLINE_CURRENT_STATUS_SNIPPET_RE =
  /(?:^|\s)(?:#{1,6}\s*|\*\*|__)?(?:[📊📍🧭📌🗺️📋⚔️]\s*)?(?:Tình\s*Hình\s*Hiện\s*Tại|Trạng\s*Thái\s*Hiện\s*Tại|Tình\s*Trạng\s*Hiện\s*Tại)\s*[—–\-:：][^\n]*(?:\*\*|__)?/giu;

const TRAILING_STAT_BULLET_LINE_RE =
  /^\s*(?:[-*•▪▫▸►]\s*)?(?:[🎮⛰️📊🗡️🛡️👥💰🎒📍⏳📅❤️⚡💠🔥✨📌🔖🏆💎📜⚖️🧭🔔💬]\s*)?(?:\*\*|__)?(?:Mức\s*truy\s*nã|Truy\s*nã|Tiền\s*truy\s*nã|Tài\s*sản|Ngân\s*lượng|Linh\s*thạch|Tiền\s*mặt|Số\s*dư|Cảnh\s*giới|Tu\s*vi|Cấp\s*độ|Level|HP|MP|Thể\s*lực|Linh\s*lực|Nội\s*lực|Sức\s*mạnh|Danh\s*vọng|Uy\s*danh|Hảo\s*cảm|Quan\s*hệ|Nhiệm\s*vụ(?:\s*hiện\s*tại)?|Vị\s*trí(?:\s*hiện\s*tại)?|Địa\s*điểm|Thời\s*gian|Ngày(?:\s*giờ)?|Trang\s*bị|Vật\s*phẩm|Kỹ\s*năng|Công\s*pháp|Trạng\s*thái(?:\s*hiện\s*tại)?|Lượt\s*đọc|Sưu\s*tầm|Đề\s*cử|Nhuận\s*bút|Nhiệt\s*độ|Bình\s*luận|Tiến\s*độ|Chỉ\s*số|Thông\s*số|Hậu\s*đài)\s*(?:\*\*|__)?\s*[:：]/iu;

const INLINE_TRAILING_STAT_SNIPPET_RE =
  /(?:\s*[-•]\s*(?:\*\*|__)?(?:Mức\s*truy\s*nã|Tài\s*sản|Ngân\s*lượng|Linh\s*thạch|Danh\s*vọng|Cảnh\s*giới|Trạng\s*thái|Vị\s*trí|Thời\s*gian)\s*(?:\*\*|__)?\s*[:：][\s\S]*)$/iu;

const FENCE_MARKER_LINE_RE = /^\s*:{3,}\s*[a-zA-Z0-9_-]*\s*$/;

const DIALOGUE_QUOTE_RE =
  /["“”「」『』«»]|(?:^|\n)\s*[–—-]\s+[\p{Lu}]/u;

const CHARACTER_INTERACTION_VERB_RE =
  /\b(?:nói|đáp|hỏi|cười|mỉm\s*cười|khẽ\s*cười|gọi|quát|bảo|thì\s*thầm|gầm|hét|trả\s*lời|lên\s*tiếng|nhíu\s*mày|cau\s*mày|trừng|liếc|bước\s*(?:tới|vào|ra|lên|xuống|đi|lại)|xông\s*(?:tới|vào|lên)|lao\s*(?:tới|vào|ra|lên)|rút\s*(?:ra|kiếm|đao|vũ\s*khí|súng|thẻ)|vung\s*(?:kiếm|đao|tay|gậy|trượng)?|chém|đấm|đá|né\s*(?:tránh|đòn)?|đỡ\s*(?:đòn)?|thi\s*triển|vận\s*công|tế\s*ra|cầm\s*(?:lấy|chặt)?|nắm\s*(?:chặt|lấy)?|trao|nhận\s*(?:lấy|được|nhiệm\s*vụ|thưởng)?|đưa\s*(?:tay|ra|cho)?|mở\s*(?:cửa|khóa|hộp|túi|bảng|máy|miệng)|gõ\s*(?:cửa|phím)|ký\s*(?:hợp\s*đồng|tên)|hẹn|thỏa\s*thuận|đồng\s*ý|từ\s*chối|quyết\s*định|phát\s*hiện|kiểm\s*tra|đăng\s*nhập|đăng\s*xuất|nhìn\s*(?:thấy|về\s*phía|chằm\s*chằm|sang|xuống|lên)|quay\s*(?:lại|đầu|người|sang)|đứng\s*(?:dậy|trước|lên)|ngồi\s*(?:xuống|tại|vào)|gật\s*đầu|lắc\s*đầu|thở\s*dài|lạnh\s*giọng|cắt\s*ngang|chặn\s*(?:lại|đường)?|đuổi\s*(?:theo)?|tấn\s*công|phản\s*công|kích\s*hoạt|đột\s*phá|luyện|chế\s*tạo|nhắn\s*tin|bình\s*luận|ngẩng\s*đầu|cúi\s*đầu|giơ\s*tay|vẫy\s*tay|ôm|giật\s*(?:mình|lấy)?|phi\s*thân|tuyên\s*bố|cảnh\s*cáo|uy\s*hiếp|đe\s*dọa|thương\s*lượng|chốt\s*kèo|giao\s*kèo|hứa|thề|cam\s*kết|rời\s*khỏi)\b/iu;

const OPENING_SPACE_SETTING_RE =
  /^(?:(?:bên\s*trong|trong|ngoài|trên|dưới|giữa|tại|khắp|phía\s*(?:trước|sau|xa|trên|dưới)|dọc\s*theo|từ\s*xa)\s+(?:đại\s*sảnh|sảnh|đại\s*điện|căn\s*phòng|phòng|hành\s*lang|không\s*gian|tầng\s*không|bầu\s*trời|boong\s*tàu|mạn\s*tàu|mặt\s*biển|biển\s*cả|bến\s*cảng|con\s*phố|khu\s*phố|quảng\s*trường|khu\s*rừng|rừng\s*rậm|thung\s*lũng|đỉnh\s*núi|sơn\s*đỉnh|thành\s*trì|tòa\s*tháp|lâu\s*đài|quán\s*trà|tửu\s*lâu|khách\s*điếm|sân\s*tập|lôi\s*đài|văn\s*phòng|phòng\s*khách|cửa\s*hàng|khu\s*chợ|đấu\s*giá\s*trường|phó\s*bản|bí\s*cảnh|động\s*phủ|bầu\s*không\s*khí|khung\s*cảnh)|(?:gió(?:\s*biển|\s*lạnh|\s*đêm|\s*chiều|\s*núi)?|cơn\s*gió|làn\s*gió|nắng|ánh\s*(?:nắng|sáng|trăng|đèn|hoàng\s*hôn|bình\s*minh|chiều|ban\s*mai)|mây|bầu\s*trời|trời|mưa|cơn\s*mưa|sương|sóng(?:\s*biển)?|mặt\s*(?:biển|nước|hồ|sông|trời)|hoàng\s*hôn|bình\s*minh|bóng\s*đêm|màn\s*đêm|đêm(?:\s*khuya|\s*xuống|\s*tối)?|buổi\s*(?:sáng|trưa|chiều|tối)|chiều\s*tà|rạng\s*đông|không\s*khí|bầu\s*không\s*khí|khung\s*cảnh|cảnh\s*sắc|tiếng\s*(?:sóng|gió|mưa|chim|ồn|xì\s*xào)|mùi\s*(?:biển|hương|gỗ|cỏ|đất|khói|rượu|trà|mặn)|những\s*(?:tia\s*nắng|đám\s*mây|cơn\s*gió|ngọn\s*đèn|hạt\s*mưa)|từng\s*(?:đợt\s*sóng|cơn\s*gió|tia\s*nắng|hạt\s*mưa|làn\s*khói)))\b/iu;

const PURE_SCENERY_WEATHER_RE =
  /\b(?:gió(?:\s*biển)?|nắng|ánh\s*(?:nắng|sáng|trăng|đèn|hoàng\s*hôn|bình\s*minh|chiều|ban\s*mai)|mây|bầu\s*trời|trời\s*(?:xanh|âm\s*u|quang|mưa|tối|sáng|nắng|chiều|đêm|lạnh|nóng|se\s*lạnh)|cơn\s*mưa|mưa\s*(?:phùn|rào|rơi|lất\s*phất|nặng\s*hạt)|sương\s*(?:mù|sớm|lạnh|khói|giăng)|sóng\s*(?:biển|vỗ|lăn\s*tăn|dập\s*dờn)|mặt\s*(?:biển|nước|hồ|sông|trăng|trời)|tầng\s*không|đại\s*sảnh|hoàng\s*hôn|bình\s*minh|bóng\s*đêm|màn\s*đêm|không\s*khí|khung\s*cảnh|cảnh\s*sắc|tiết\s*trời|mùa\s*(?:xuân|hạ|thu|đông)|tán\s*cây|lá\s*(?:cây|rơi|xào\s*xạc|vàng)|cơn\s*gió|làn\s*gió|hơi\s*mặn|mùi\s*(?:biển|đất|cỏ|mưa|gỗ|khói|hương)|tiếng\s*(?:sóng|gió|mưa|chim|côn\s*trùng|ve|nước\s*chảy)|tĩnh\s*lặng|vắng\s*lặng|mờ\s*ảo|se\s*lạnh|oi\s*bức|ẩm\s*ướt|nhuộm\s*(?:vàng|đỏ|cam|tím)|phủ\s*(?:đầy|kín|một\s*lớp)|trải\s*dài|lững\s*lờ|dịu\s*nhẹ|rực\s*rỡ|bảng\s*lảng|rộng\s*lớn|trang\s*nghiêm|lộng\s*lẫy|uy\s*nghiêm)\b/iu;

const HUMAN_ACTOR_PRONOUN_RE =
  /\b(?:hắn|nàng|y|gã|anh|cô|ông|bà|cậu|chị|em|tôi|ta|ngươi|họ|chàng|thiếu\s*niên|thiếu\s*nữ|lão|nhân\s*vật|độc\s*giả|biên\s*tập|người\s*chơi|đồng\s*đội|đối\s*thủ|sư\s*phụ|sư\s*huynh|sư\s*tỷ|sư\s*muội|sư\s*đệ|trưởng\s*lão|tông\s*chủ|bang\s*chủ|chủ\s*quán|chưởng\s*quỹ|quản\s*gia|thuyền\s*trưởng)\b/iu;

const PLOT_CONFRONTATION_RE =
  /\b(?:tấn\s*công|phản\s*công|chém|đấm|đá|tranh\s*cãi|cãi|uy\s*hiếp|đe\s*dọa|cảnh\s*cáo|trừng|bạo\s*phát|đối\s*đầu|giao\s*thủ|quyết\s*đấu|phục\s*kich|phục\s*kích|ám\s*sát|truy\s*sát|đụng\s*độ|xung\s*đột|khiêu\s*khích|phản\s*bội|bẫy|vây\s*công|sát\s*ý|đánh\s*bại|trọng\s*thương)\b/iu;

const PLOT_DEAL_AGREEMENT_RE =
  /\b(?:thỏa\s*thuận|đồng\s*ý|chốt\s*kèo|giao\s*kèo|ký\s*hợp\s*đồng|hợp\s*đồng|hứa|cam\s*kết|đấu\s*giá|nhận\s*thưởng|phần\s*thưởng|hợp\s*tác|liên\s*minh|tổ\s*đội|bang\s*hội|chia\s*chác|điều\s*kiện|lời\s*mời|đề\s*nghị|thương\s*lượng)\b/iu;

const PLOT_SKILL_ITEM_QUEST_RE =
  /\b(?:kỹ\s*năng|công\s*pháp|chiêu\s*thức|pháp\s*bảo|trang\s*bị|vũ\s*khí|vật\s*phẩm|đan\s*dược|bí\s*kíp|nhiệm\s*vụ|nhiệm\s*vụ\s*ẩn|đột\s*phá|thăng\s*cấp|cảnh\s*giới|kích\s*hoạt|thi\s*triển|tế\s*ra|rút\s*ra|lĩnh\s*ngộ|phẩm\s*cấp|truyền\s*thừa|bảo\s*vật|tuyệt\s*học|nội\s*công|danh\s*vọng|xếp\s*hạng|bảng\s*xếp\s*hạng|đăng\s*chương|bản\s*thảo)\b/iu;

const PLOT_MOVEMENT_TURN_RE =
  /\b(?:phát\s*hiện|bất\s*ngờ|đột\s*nhiên|tiết\s*lộ|bí\s*mật|manh\s*mối|chân\s*tướng|di\s*chuyển|rời\s*khỏi|tiến\s*vào|đặt\s*chân|xuất\s*hiện|chạm\s*trán|quyết\s*định|chuyển\s*hướng|đăng\s*nhập|đăng\s*xuất|bùng\s*nổ|biến\s*cố|bước\s*ngoặt|manh\s*nha|khởi\s*hành|lên\s*đường)\b/iu;

const MVU_REWARD_OR_STATUS_BLOCK_HEADING_RE =
  /^\s*(?:#{1,6}\s*|[*_>`•\-–—|\[\]【】 \t]*)*(?:[🎁🏆💰🪙⚔️🛡️📊📋✨💎🔔📌📈🎮]\s*)?(?:\*\*|__)?(?:Phần\s*thưởng\s*nhận\s*được|Phần\s*thưởng(?:\s*nhiệm\s*vụ|\s*chiến\s*đấu|\s*phó\s*bản)?|Chiến\s*lợi\s*phẩm(?:\s*nhận\s*được)?|Tổng\s*kết\s*(?:phần\s*thưởng|chiến\s*lợi\s*phẩm|trận\s*đấu|chỉ\s*số)|Bảng\s*(?:chỉ\s*số|thông\s*số|trạng\s*thái|thuộc\s*tính)|Thông\s*số\s*(?:nhân\s*vật|hiện\s*tại|chiến\s*đấu)|Trạng\s*thái\s*(?:nhân\s*vật|hiện\s*tại)|Cập\s*nhật\s*(?:trạng\s*thái|chỉ\s*số|tài\s*sản)|Biến\s*động\s*(?:chỉ\s*số|tài\s*sản))\s*(?:\*\*|__)?\s*[\]】]?\s*(?:[:：\-—].*)?$/iu;

const MVU_HUD_IGN_OR_HEADER_LINE_RE =
  /^\s*(?:[-*•—–]\s*)?(?:[⚔️🗡️🛡️🎮📊👤🪪]\s*)+(?:\*\*|__)?(?:Nhân\s*vật(?:\s*\(\s*IGN\s*\))?|IGN|Người\s*chơi|Player|Tên\s*nhân\s*vật)\b/iu;

const MVU_DASH_REWARD_OR_STAT_LINE_RE =
  /^\s*(?:[—–\-*•▪▫▸►+]\s*)+(?:[🪙💰💵💎✨⚡💙💚❤️🛡️⚔️📈🏆🎁🔧🧪🎒]\s*)?(?:\*\*|__)?(?:Kinh\s*nghiệm|Điểm\s*kinh\s*nghiệm|EXP|Tiền\s*tệ|Danh\s*tiếng|Danh\s*vọng|Uy\s*danh|Vàng|Bạc|Đồng|Xu|Ngân\s*lượng|Linh\s*thạch|Beli|Belly|Độ\s*bền(?:\s*(?:vũ\s*khí|trang\s*bị|giáp))?|Phần\s*thưởng|Vật\s*phẩm(?:\s*nhận\s*được)?|Trang\s*bị(?:\s*nhận\s*được)?|HP|MP|SP|Lv\.?|Level|Cấp\s*độ|Chỉ\s*số|Thuộc\s*tính|Sức\s*mạnh|Nhanh\s*nhẹn|Thể\s*lực|Trí\s*tuệ|Trí\s*khôn|May\s*mắn|STR|AGI|VIT|INT|WIS|DEX|LUK|CHA|CON|ATK|DEF)\s*(?:\*\*|__)?\s*(?:[:：]|[+\-]\s*\d)/iu;

const MVU_INLINE_MULTI_STAT_LINE_RE =
  /(?:\b(?:STR|AGI|VIT|INT|WIS|DEX|LUK|CHA|CON|ATK|DEF|HP|MP|SP|EXP|Lv\.?)\s*[:：=+\-/]?\s*\d+[\d.,/%]*[\s|·•,/;-]+){2,}/i;

const MVU_VITALS_OR_DURABILITY_LINE_RE =
  /^\s*(?:[-*•—–]\s*)?(?:[❤️💙💚🛡️⚔️🔧📊✨]\s*)?(?:(?:HP|MP|SP|Thể\s*lực|Năng\s*lượng|Độ\s*bền(?:\s*(?:vũ\s*khí|trang\s*bị))?)\s*[:：]\s*\d+\s*\/\s*\d+|(?:Lv\.?|Level|Cấp)\s*[:：]?\s*\d+\b.*(?:EXP|HP|MP|STR|AGI|VIT|INT|WIS))/iu;

const MVU_PURE_DELTA_LINE_RE =
  /^\s*(?:[—–\-*•▪▫▸►]\s*)?(?:[🪙💰💎✨📈🏆🎁]\s*)?[+\-]\s*\d[\d.,]*\s*(?:EXP|điểm\s*kinh\s*nghiệm|kinh\s*nghiệm|bạc|vàng|đồng|xu|danh\s*tiếng|danh\s*vọng|linh\s*thạch|ngân\s*lượng|beli|belly|hp|mp|sp|str|agi|vit|int|wis|dex|luk|độ\s*bền)\b[^"“”]{0,80}$/iu;

const HUD_EMOJI_PREFIX_RE =
  /^[🎮⛰️📊🗡️⚔️🛡️👥💰🪙🎒📍⏳📅❤️💙💚⚡💠🔥✨📌🔖🏆🎁📈🔧]+/u;

export function isMvuHudOrStatLine(rawLine: string): boolean {
  const line = String(rawLine || '').trim();
  if (!line) return false;
  if (FENCE_MARKER_LINE_RE.test(line)) return true;
  if (CURRENT_STATUS_HEADING_LINE_RE.test(line)) return true;
  if (MVU_REWARD_OR_STATUS_BLOCK_HEADING_RE.test(line)) return true;
  if (MVU_HUD_IGN_OR_HEADER_LINE_RE.test(line)) return true;
  if (MVU_DASH_REWARD_OR_STAT_LINE_RE.test(line)) return true;
  if (MVU_VITALS_OR_DURABILITY_LINE_RE.test(line)) return true;
  if (MVU_PURE_DELTA_LINE_RE.test(line)) return true;
  if (HUD_EMOJI_PREFIX_RE.test(line)) return true;
  if (TRAILING_STAT_BULLET_LINE_RE.test(line)) return true;
  // Multi-stat numeric HUD bar (only strip if no quoted dialogue prose)
  if (
    MVU_INLINE_MULTI_STAT_LINE_RE.test(line) &&
    !DIALOGUE_QUOTE_RE.test(line) &&
    line.length < 280
  ) {
    return true;
  }
  return false;
}

/**
 * Strips multi-line `[Phần thưởng nhận được]`, `⚔️ Nhân vật (IGN)...`, `— Kinh nghiệm: +...`,
 * `— Tiền tệ: +...`, `— Danh Tiếng: +...`, stat/durability/HUD blocks while keeping 100% of real story prose & dialogues.
 */
export function stripMvuHudAndRewardBlocks(rawText: string): string {
  const text = String(rawText || '');
  if (!text) return '';
  const lines = text.split('\n');
  const out: string[] = [];
  let inRewardOrStatBlock = false;

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      inRewardOrStatBlock = false;
      out.push('');
      continue;
    }

    if (MVU_REWARD_OR_STATUS_BLOCK_HEADING_RE.test(trimmed)) {
      inRewardOrStatBlock = true;
      continue;
    }

    if (inRewardOrStatBlock) {
      // Continue skipping indented / bulleted / reward / stat / divider items belonging to the reward/HUD block
      const looksLikeBlockItem =
        isMvuHudOrStatLine(trimmed) ||
        /^(?:[—–\-*•▪▫▸►+]\s+|\d+[.)]\s+|\[[^\]]+\]\s*$|[x×]\s*\d+\b)/i.test(trimmed) ||
        /^[-=─━═_*~•·]{3,}$/.test(trimmed) ||
        (/\b(?:x\d+|×\d+|\+\d+|-\d+|độ\s*bền|phẩm\s*chất|hiếm|thường|bạc|vàng|đồng|xu|exp|kinh\s*nghiệm|danh\s*tiếng)\b/iu.test(
          trimmed,
        ) &&
          !DIALOGUE_QUOTE_RE.test(trimmed) &&
          trimmed.length < 180);
      if (looksLikeBlockItem && !/^["“「]/.test(trimmed)) {
        continue;
      }
      inRewardOrStatBlock = false;
    }

    if (isMvuHudOrStatLine(trimmed)) {
      continue;
    }

    // Remove inline `[Phần thưởng nhận được: ...]` snippets inside otherwise normal lines
    const cleanedLine = raw
      .replace(/\[Phần\s*thưởng\s*nhận\s*được[^\]]*\]/giu, ' ')
      .replace(/\s*\|\s*(?:HP|MP|SP|EXP|Lv\.?|STR|AGI|VIT|INT|WIS|Độ\s*bền)\s*[:：][^|\n]*/giu, '');

    if (cleanedLine.trim()) {
      out.push(cleanedLine);
    }
  }

  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Strips preset UI XML blocks (`<lk_stamp>`, `<lk_paper>`, `<lk_status>`, `<UpdateVariable>`, `<thinking>`...),
 * trailing status dashboards (`📊 Hậu Đài & Thông Số`, `**Tình Hình Hiện Tại — ...**`, `:::status`),
 * `[Phần thưởng nhận được]`, `⚔️ Nhân vật (IGN)...`, and HUD stat lines while preserving intact narrative paragraphs across all worlds.
 */
export function stripTrailingStatusDashboardAndFences(rawText: string): string {
  const withoutBlocks = stripMvuHudAndRewardBlocks(
    stripPresetUiAndMetaTagsForMemory(rawText)
      .replace(/^[ \t]*:{3,}[ \t]*(?:novel|chapter|story|prose)\b[^\n]*$/gim, '\n')
      .replace(FENCED_STATUS_CONTAINER_RE, '\n')
      .replace(/```[\s\S]*?```/g, '\n')
      .replace(/\[Thế giới song song\][\s\S]*$/i, '')
      .replace(TRAILING_DASHBOARD_HEADER_RE, '')
      .replace(INLINE_DASHBOARD_MARKER_RE, ''),
  );

  const rawLines = withoutBlocks.split('\n');

  // If a `**Tình Hình Hiện Tại — ...**` block or 2+ stat-bullet lines appear in the final 45% of the page, cut from there down
  const tailScanStart = Math.floor(rawLines.length * 0.55);
  let cutIndex = rawLines.length;
  for (let i = tailScanStart; i < rawLines.length; i += 1) {
    const line = rawLines[i].trim();
    if (!line) continue;
    if (CURRENT_STATUS_HEADING_LINE_RE.test(line)) {
      cutIndex = i;
      break;
    }
    if (!TRAILING_STAT_BULLET_LINE_RE.test(line)) continue;
    let statCount = 1;
    for (let j = i + 1; j < Math.min(rawLines.length, i + 6); j += 1) {
      const nextLine = rawLines[j].trim();
      if (!nextLine || FENCE_MARKER_LINE_RE.test(nextLine)) continue;
      if (TRAILING_STAT_BULLET_LINE_RE.test(nextLine)) {
        statCount += 1;
      } else {
        break;
      }
    }
    if (statCount >= 2) {
      cutIndex = i;
      break;
    }
  }

  // Also strip any standalone `**Tình Hình Hiện Tại — ...**` heading lines appearing anywhere in the kept lines
  const keptLines = rawLines
    .slice(0, cutIndex)
    .filter((l) => !CURRENT_STATUS_HEADING_LINE_RE.test(l.trim()));

  // Trim any remaining trailing status/fence/divider/stat-bullet lines from the bottom up
  while (keptLines.length > 0) {
    const tail = keptLines[keptLines.length - 1].trim();
    if (
      !tail ||
      FENCE_MARKER_LINE_RE.test(tail) ||
      CURRENT_STATUS_HEADING_LINE_RE.test(tail) ||
      /^[-=─━═_*~•·]{3,}$/.test(tail) ||
      HUD_EMOJI_PREFIX_RE.test(tail) ||
      isMvuHudOrStatLine(tail) ||
      /^(?:#{1,6}\s*|[*_> ]*)(?:📊|Hậu\s*Đài|Thông\s*Số|Bảng\s*Trạng\s*Thái|Tình\s*Hình\s*Hiện\s*Tại|Trạng\s*Thái\s*Hiện\s*Tại)/iu.test(tail)
    ) {
      keptLines.pop();
    } else {
      break;
    }
  }

  return keptLines.join('\n').trim();
}

/**
 * Cleans any leftover `<lk_*>`, `<UpdateVariable>`, `:::`, `📊 Hậu Đài & Thông Số`,
 * `[Phần thưởng nhận được]`, or stat-bullet artifacts out of already-generated summary bullets / chapter summaries / shards.
 */
export function cleanJournalSummaryArtifactText(rawText: string): string {
  const cleaned = stripMvuHudAndRewardBlocks(
    stripPresetUiAndMetaTagsForMemory(rawText)
      .replace(FENCED_STATUS_CONTAINER_RE, '\n')
      .replace(TRAILING_DASHBOARD_HEADER_RE, '')
      .replace(INLINE_DASHBOARD_MARKER_RE, '')
      .replace(INLINE_CURRENT_STATUS_SNIPPET_RE, ' ')
      .replace(INLINE_TRAILING_STAT_SNIPPET_RE, '')
      .replace(/\s*:{3,}[a-zA-Z0-9_-]*\s*/g, ' '),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const kept = cleaned
    .split('\n')
    .filter((l) => {
      const t = l.trim();
      if (!t) return true;
      if (isMvuHudOrStatLine(t)) return false;
      if (/^📊/.test(t)) return false;
      return true;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return kept;
}

/**
 * Strip ONLY technical/XML/HUD/dashboard/reward/MVU stat lines & trailing stat panels while strictly
 * preserving intact narrative paragraphs (`\n`). NEVER removes individual prose sentences via regex.
 */
export function cleanNarrativePreserveParagraphs(rawText: string): string {
  const withoutDashboards = stripTrailingStatusDashboardAndFences(rawText);

  const cleanedLines: string[] = [];
  for (const rawLine of withoutDashboards.split('\n')) {
    let line = rawLine
      .replace(INLINE_CURRENT_STATUS_SNIPPET_RE, ' ')
      .replace(/\s*:{3,}[a-zA-Z0-9_-]*\s*/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .trim();
    if (!line) {
      cleanedLines.push('');
      continue;
    }
    if (isMvuHudOrStatLine(line)) {
      continue;
    }
    if (/^[-=─━═_*~•·]{3,}$/.test(line)) {
      continue;
    }
    if (/^<\/?[a-z_][a-z0-9_-]*\b[^>]*>$/i.test(line)) {
      continue;
    }
    line = line
      .replace(/^(?:Hành động(?:\s+người\s+chơi)?|Diễn biến)\s*:\s*/i, '')
      .trim();
    if (line) {
      cleanedLines.push(line);
    }
  }

  return cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitCleanParagraphs(rawText: string): string[] {
  const cleaned = cleanNarrativePreserveParagraphs(rawText);
  if (!cleaned) return [];
  return cleaned
    .split(/\n+/)
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter((p) => p.length >= 12 || DIALOGUE_QUOTE_RE.test(p));
}

/**
 * Detects whether an opening paragraph is purely external scenery / weather / lighting / space description
 * (e.g. "Gió biển trên tầng không...", "Ánh nắng ban mai...", "Bên trong đại sảnh...")
 * with NO dialogue and NO genuine character action/interaction.
 */
export function isPureSceneryOpeningParagraph(
  paragraph: string,
  knownNames: string[] = [],
): boolean {
  const p = String(paragraph || '').trim();
  if (!p) return true;
  if (DIALOGUE_QUOTE_RE.test(p)) return false;

  const hasActor =
    HUMAN_ACTOR_PRONOUN_RE.test(p) ||
    (knownNames.length > 0 && detectMentionedEntities(p, knownNames, 1).length > 0);
  const hasStrongAction =
    CHARACTER_INTERACTION_VERB_RE.test(p) ||
    PLOT_CONFRONTATION_RE.test(p) ||
    PLOT_DEAL_AGREEMENT_RE.test(p);

  if (hasActor && hasStrongAction) return false;
  if (OPENING_SPACE_SETTING_RE.test(p)) return true;
  if (PURE_SCENERY_WEATHER_RE.test(p) && !hasStrongAction) return true;
  if (!hasActor && !hasStrongAction && p.length < 420) return true;
  return false;
}

/**
 * Strips trailing status dashboards/fences AND skips leading pure-scenery/weather/space opening paragraphs
 * so both AI and local 5-page / 25-page summary pipelines start directly from character action or dialogue.
 */
export function stripLeadingSceneryParagraphsForSummary(
  rawText: string,
  knownNames: string[] = [],
): string {
  const paragraphs = splitCleanParagraphs(rawText);
  if (!paragraphs.length) return '';
  let startIdx = 0;
  const maxSkip = Math.min(4, paragraphs.length - 1);
  while (
    startIdx < maxSkip &&
    isPureSceneryOpeningParagraph(paragraphs[startIdx], knownNames)
  ) {
    startIdx += 1;
  }
  return paragraphs.slice(startIdx).join('\n\n').trim();
}

export interface SemanticNarrativeBlock {
  blockIndex: number;
  startParaIdx: number;
  endParaIdx: number;
  paragraphs: string[];
  text: string;
  score: number;
}

export function scoreSemanticNarrativeBlock(
  text: string,
  options: {
    blockIndex: number;
    paragraphs: string[];
    knownNames?: string[];
  },
): number {
  const clean = String(text || '').trim();
  if (!clean) return -10;
  const knownNames = options.knownNames || [];
  let score = 0;

  // 1) High bonus for dialogue quotes ("...", “...”, 「...」, dash dialogue)
  const quoteMatches =
    clean.match(/["“「『«][^"”」』»\n]{4,}["”」』»]/g) || [];
  const dashDialogueMatches =
    clean.match(/(?:^|\n)\s*[–—-]\s+[\p{Lu}]/gu) || [];
  const dialogueTurns = quoteMatches.length + dashDialogueMatches.length;
  if (dialogueTurns > 0) {
    score += 4.5 + Math.min(6.5, (dialogueTurns - 1) * 1.8);
  }

  // 2) High bonus for known character / NPC names and capitalized proper nouns
  const mentionedKnown =
    knownNames.length > 0 ? detectMentionedEntities(clean, knownNames, 8) : [];
  score += Math.min(12, mentionedKnown.length * 3.0);

  const properNouns = extractProperNounKeywords(clean, [], 6);
  score += Math.min(6, properNouns.length * 1.1);

  // 3) High bonus for plot-driving actions (confrontation, deals, skills/items, turning points)
  if (PLOT_CONFRONTATION_RE.test(clean)) score += 4.5;
  if (PLOT_DEAL_AGREEMENT_RE.test(clean)) score += 4.5;
  if (PLOT_SKILL_ITEM_QUEST_RE.test(clean)) score += 4.0;
  if (PLOT_MOVEMENT_TURN_RE.test(clean)) score += 3.0;
  if (CHARACTER_INTERACTION_VERB_RE.test(clean)) score += 2.0;

  if (isTrivialTransactionOrAddressClutter(clean)) {
    score -= 24;
  }

  // 4) Ideal self-contained context length bonus (280–620 chars)
  if (clean.length >= 280 && clean.length <= 650) {
    score += 1.5;
  } else if (clean.length < 180) {
    score -= 1.5;
  }

  // 5) Mild penalty for pure opening scenery / weather / lighting with no character interaction
  const allScenery =
    options.paragraphs.length > 0 &&
    options.paragraphs.every((p) => isPureSceneryOpeningParagraph(p, knownNames));
  if (allScenery) {
    score -= options.blockIndex === 0 ? 6.5 : 3.5;
  } else if (
    options.blockIndex === 0 &&
    dialogueTurns === 0 &&
    mentionedKnown.length === 0 &&
    PURE_SCENERY_WEATHER_RE.test(clean) &&
    !PLOT_CONFRONTATION_RE.test(clean) &&
    !PLOT_DEAL_AGREEMENT_RE.test(clean)
  ) {
    score -= 3.0;
  }

  return score;
}

/**
 * Groups consecutive intact paragraphs into contiguous Semantic Blocks of 2–3 adjacent paragraphs
 * (~300–500 chars; min 280–450 chars when page has enough text), merging short trailing stubs so
 * every block preserves coherent narrative context without ever chopping isolated sentences.
 */
export function buildSemanticBlocksFromParagraphs(
  paragraphs: string[],
  options: {
    minChars?: number;
    maxChars?: number;
    knownNames?: string[];
  } = {},
): SemanticNarrativeBlock[] {
  const minChars = options.minChars ?? 190;
  const maxChars = options.maxChars ?? 390;
  const knownNames = options.knownNames || [];

  const cleanParas = paragraphs.map((p) => p.trim()).filter(Boolean);
  if (!cleanParas.length) return [];

  // Edge case: page is a single unbroken wall of text (1 giant paragraph > 1.4x maxChars)
  let workingParas = cleanParas;
  if (cleanParas.length === 1 && cleanParas[0].length > Math.round(maxChars * 1.4)) {
    const sentences = splitSentencesSafe(cleanParas[0]).filter((s) => s.length >= 8);
    if (sentences.length >= 4) {
      const grouped: string[] = [];
      let acc = '';
      let count = 0;
      for (const s of sentences) {
        const next = acc ? `${acc} ${s}` : s;
        if (acc && count >= 2 && next.length > maxChars && acc.length >= minChars) {
          grouped.push(acc);
          acc = s;
          count = 1;
        } else {
          acc = next;
          count += 1;
        }
      }
      if (acc) grouped.push(acc);
      if (grouped.length >= 2) {
        workingParas = grouped;
      }
    }
  }

  const rawGroups: Array<{
    startParaIdx: number;
    endParaIdx: number;
    paragraphs: string[];
  }> = [];

  let curStart = 0;
  let curParas: string[] = [];
  let curLen = 0;

  for (let i = 0; i < workingParas.length; i += 1) {
    const p = workingParas[i];
    const addedLen = curParas.length > 0 ? curLen + 2 + p.length : p.length;

    if (curParas.length === 0) {
      curStart = i;
      curParas = [p];
      curLen = p.length;
      continue;
    }

    const belowMin = curLen < minChars;
    const fitsThreeParas = curParas.length < 3 && addedLen <= maxChars;
    const fitsSecondParaWithSoftCap =
      curParas.length === 1 && (belowMin || addedLen <= maxChars + 60);

    if (fitsThreeParas || fitsSecondParaWithSoftCap || (belowMin && curParas.length < 4 && addedLen <= maxChars + 140)) {
      curParas.push(p);
      curLen = addedLen;
    } else {
      rawGroups.push({
        startParaIdx: curStart,
        endParaIdx: i - 1,
        paragraphs: curParas,
      });
      curStart = i;
      curParas = [p];
      curLen = p.length;
    }
  }
  if (curParas.length > 0) {
    rawGroups.push({
      startParaIdx: curStart,
      endParaIdx: workingParas.length - 1,
      paragraphs: curParas,
    });
  }

  // Merge stubby trailing or orphan fragments (< 130 chars) into adjacent neighbor so context never breaks
  const minStubChars = Math.min(130, Math.floor(minChars * 0.7));
  let idx = rawGroups.length - 1;
  while (idx > 0 && rawGroups.length >= 2) {
    const g = rawGroups[idx];
    const gLen = g.paragraphs.join('\n\n').length;
    if (gLen < minStubChars) {
      const prev = rawGroups[idx - 1];
      prev.paragraphs = [...prev.paragraphs, ...g.paragraphs];
      prev.endParaIdx = g.endParaIdx;
      rawGroups.splice(idx, 1);
    }
    idx -= 1;
  }

  return rawGroups.map((g, blockIndex) => {
    const text = g.paragraphs.join('\n\n').trim();
    const score = scoreSemanticNarrativeBlock(text, {
      blockIndex,
      paragraphs: g.paragraphs,
      knownNames,
    });
    return {
      blockIndex,
      startParaIdx: g.startParaIdx,
      endParaIdx: g.endParaIdx,
      paragraphs: g.paragraphs,
      text,
      score,
    };
  });
}

/**
 * Samples a long page across all 3 chronological zones (Đầu trang · Giữa trang · Cuối trang)
 * instead of truncating the tail, so AI summarizers always see opening, middle climax, and closing outcome.
 */
export function samplePageThreeZonesForSummary(
  rawText: string,
  maxChars = 3400,
): string {
  const cleaned = cleanNarrativePreserveParagraphs(rawText);
  if (!cleaned) return '';
  if (cleaned.length <= maxChars) return cleaned;

  const headBudget = Math.floor(maxChars * 0.35);
  const midBudget = Math.floor(maxChars * 0.35);
  const tailBudget = Math.max(400, maxChars - headBudget - midBudget - 24);

  const headSlice = trimCleanMultiline(cleaned.slice(0, headBudget + 180), headBudget);

  const midCenter = Math.floor(cleaned.length * 0.5);
  const midRawStart = Math.max(headBudget, midCenter - Math.floor(midBudget * 0.5));
  // Snap middle start forward to the nearest paragraph or sentence start
  let midStart = midRawStart;
  const nextParaBreak = cleaned.indexOf('\n', midRawStart);
  if (nextParaBreak > midRawStart && nextParaBreak - midRawStart <= 180) {
    midStart = nextParaBreak + 1;
  } else {
    const nextDot = cleaned.indexOf('. ', midRawStart);
    if (nextDot > midRawStart && nextDot - midRawStart <= 160) {
      midStart = nextDot + 2;
    }
  }
  const midSlice = trimCleanMultiline(
    cleaned.slice(midStart, midStart + midBudget + 180),
    midBudget,
  );

  const tailRawStart = Math.max(
    midStart + Math.floor(midBudget * 0.6),
    cleaned.length - tailBudget - 120,
  );
  let tailStart = tailRawStart;
  const tailParaBreak = cleaned.indexOf('\n', tailRawStart);
  if (tailParaBreak > tailRawStart && tailParaBreak - tailRawStart <= 160) {
    tailStart = tailParaBreak + 1;
  } else {
    const tailDot = cleaned.indexOf('. ', tailRawStart);
    if (tailDot > tailRawStart && tailDot - tailRawStart <= 140) {
      tailStart = tailDot + 2;
    }
  }
  const tailSlice = cleaned.slice(tailStart).trim();

  return [headSlice, midSlice, tailSlice].filter(Boolean).join('\n[...]\n');
}

/**
 * Extracts a coherent 3-beat plot summary for a single page (Đầu trang · Giữa trang · Cuối trang;
 * target 400–550 chars in normal mode, 460–640 chars in Extended VR mode) by advancing past
 * pure scenery opening paragraphs and synthesizing Opening + Middle Climax + Closing Outcome.
 */
export function extractPagePlotSummaryPreserveParagraphs(
  rawText: string,
  options: {
    knownNames?: string[];
    minChars?: number;
    maxChars?: number;
  } = {},
): string {
  const minChars = options.minChars ?? 400;
  const maxChars = options.maxChars ?? 550;
  const softMax = maxChars + 90;
  const knownNames = options.knownNames || [];

  const paragraphs = splitCleanParagraphs(rawText);
  if (!paragraphs.length) return '';

  // Completely skip leading pure-scenery / weather / space paragraphs until the first paragraph with character action or dialogue
  let startIdx = 0;
  const maxSkip = Math.min(4, paragraphs.length - 1);
  while (
    startIdx < maxSkip &&
    isPureSceneryOpeningParagraph(paragraphs[startIdx], knownNames)
  ) {
    startIdx += 1;
  }
  let active = paragraphs.slice(startIdx);
  if (!active.length) return '';

  const totalText = active.join(' ');
  if (totalText.length <= softMax) {
    return cleanJournalSummaryArtifactText(totalText);
  }

  // If a page has only 1–2 huge paragraphs, split into 3 chronological sentence zones so Opening + Middle + Closing are all captured
  if (active.length <= 2) {
    const allSentences = splitSentencesSafe(totalText).filter((s) => s.length >= 12);
    if (allSentences.length >= 6) {
      const third = Math.floor(allSentences.length / 3);
      const twoThirds = Math.floor((allSentences.length * 2) / 3);
      active = [
        allSentences.slice(0, third).join(' '),
        allSentences.slice(third, twoThirds).join(' '),
        allSentences.slice(twoThirds).join(' '),
      ].filter(Boolean);
    }
  }

  // Helper to take an intact paragraph or, if a single paragraph is huge, complete sentences within budget
  const fitBeat = (para: string, budget: number, preferTail = false): string => {
    const cleanP = para.replace(/[ \t]+/g, ' ').trim();
    if (cleanP.length <= budget + 45) return cleanP;
    if (preferTail) {
      const sents = splitSentencesSafe(cleanP).filter((s) => s.length >= 10);
      if (sents.length >= 2) {
        let acc = '';
        for (let i = sents.length - 1; i >= 0; i -= 1) {
          const cand = acc ? `${sents[i]} ${acc}` : sents[i];
          if (acc && cand.length > budget + 45) break;
          acc = cand;
        }
        if (acc.length >= Math.floor(budget * 0.5)) return acc;
      }
    }
    return extractCompleteSentencesBlock(
      cleanP,
      Math.max(100, Math.floor(budget * 0.68)),
      budget,
    );
  };

  if (active.length === 1) {
    return cleanJournalSummaryArtifactText(
      extractCompleteSentencesBlock(active[0], minChars, maxChars),
    );
  }

  if (active.length === 2) {
    const combined = `${active[0]} ${active[1]}`;
    if (combined.length <= softMax) {
      return cleanJournalSummaryArtifactText(combined);
    }
    const firstPart = fitBeat(active[0], Math.round(maxChars * 0.52));
    const secondPart = fitBeat(active[1], Math.round(maxChars * 0.48), true);
    return cleanJournalSummaryArtifactText(`${firstPart} ${secondPart}`.trim());
  }

  // 3+ paragraphs: capture 3 chronological beats (Đầu trang -> Giữa trang cao trào/thỏa thuận/chiến đấu -> Cuối trang kết quả/chuyển trạng thái)
  const firstIdx = 0;
  let lastIdx = active.length - 1;
  while (
    lastIdx > firstIdx + 1 &&
    isPureSceneryOpeningParagraph(active[lastIdx], knownNames)
  ) {
    lastIdx -= 1;
  }
  let midBestIdx = Math.floor((firstIdx + lastIdx) / 2);
  let midBestScore = -Infinity;
  for (let i = 1; i < lastIdx; i += 1) {
    const sc = scoreSemanticNarrativeBlock(active[i], {
      blockIndex: i,
      paragraphs: [active[i]],
      knownNames,
    });
    if (sc > midBestScore) {
      midBestScore = sc;
      midBestIdx = i;
    }
  }

  const chosenIndices = Array.from(new Set([firstIdx, midBestIdx, lastIdx])).sort(
    (a, b) => a - b,
  );
  const fullChosen = chosenIndices.map((idx) => active[idx]).join(' ');
  if (fullChosen.length <= softMax) {
    return cleanJournalSummaryArtifactText(fullChosen);
  }

  // Allocate proportional budgets across the 3 sequential beats (~32% / 36% / 32%) without cutting mid-sentence
  const beatRatios =
    chosenIndices.length === 3
      ? [0.32, 0.36, 0.32]
      : chosenIndices.length === 2
        ? [0.52, 0.48]
        : [1];
  const beats: string[] = [];
  for (let bIdx = 0; bIdx < chosenIndices.length; bIdx += 1) {
    const pIdx = chosenIndices[bIdx];
    const budget = Math.max(115, Math.round(maxChars * (beatRatios[bIdx] || 0.33)));
    const isLastBeat = bIdx === chosenIndices.length - 1;
    const piece = fitBeat(active[pIdx], budget, isLastBeat);
    if (piece) beats.push(piece);
  }
  const merged = cleanJournalSummaryArtifactText(beats.join(' ').trim());
  if (merged.length >= minChars) {
    return merged;
  }

  // If still below minChars, append one more high-signal remaining paragraph in chronological order
  const pickedSet = new Set(chosenIndices);
  const extraIndices = active
    .map((_, i) => i)
    .filter((i) => !pickedSet.has(i))
    .sort(
      (a, b) =>
        scoreSemanticNarrativeBlock(active[b], {
          blockIndex: b,
          paragraphs: [active[b]],
          knownNames,
        }) -
        scoreSemanticNarrativeBlock(active[a], {
          blockIndex: a,
          paragraphs: [active[a]],
          knownNames,
        }),
    );
  const expanded = [...chosenIndices];
  let accMerged = merged;
  for (const extraIdx of extraIndices) {
    if (accMerged.length >= minChars) break;
    expanded.push(extraIdx);
    expanded.sort((a, b) => a - b);
    const perBudget = Math.max(100, Math.floor(maxChars / expanded.length));
    accMerged = cleanJournalSummaryArtifactText(
      expanded
        .map((idx, pos) => fitBeat(active[idx], perBudget, pos === expanded.length - 1))
        .filter(Boolean)
        .join(' '),
    );
    if (accMerged.length >= minChars) return accMerged;
  }
  return accMerged || merged;
}

export function extractCompleteSentencesBlock(
  rawText: string,
  minChars = 400,
  maxChars = 620,
): string {
  const cleaned = cleanNarrativePreserveParagraphs(rawText)
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  const sentences = splitSentencesSafe(cleaned).filter((s) => s.length >= 12);

  if (!sentences.length) {
    const hardLimit = Math.min(cleaned.length, maxChars + 220);
    const punctIdx = cleaned.slice(Math.min(minChars, hardLimit)).search(/[.!?…]/);
    if (punctIdx >= 0) {
      const endIdx = Math.min(minChars, hardLimit) + punctIdx + 1;
      return cleaned.slice(0, endIdx).trim();
    }
    const base = trimClean(cleaned, maxChars);
    return /[.!?…]$/.test(base) ? base : `${base}.`;
  }

  let acc = '';
  for (const s of sentences) {
    const next = acc ? `${acc} ${s}` : s;
    if (next.length <= maxChars) {
      acc = next;
      if (acc.length >= minChars) {
        // Keep adding only if another sentence fits cleanly within maxChars
        continue;
      }
    } else if (!acc || acc.length < Math.floor(minChars * 0.72)) {
      // Allow completing the current sentence up to maxChars + 220 so we never truncate mid-sentence
      if (next.length <= maxChars + 220) {
        acc = next;
      }
      break;
    } else {
      break;
    }
  }

  if (!acc) {
    acc = sentences[0].slice(0, maxChars + 220).trim();
  }
  if (!/[.!?…]["”’»)]*$/.test(acc)) {
    const lastPunct = Math.max(acc.lastIndexOf('.'), acc.lastIndexOf('!'), acc.lastIndexOf('?'));
    if (lastPunct >= Math.floor(acc.length * 0.5)) {
      acc = acc.slice(0, lastPunct + 1).trim();
    } else {
      acc = `${acc}.`;
    }
  }
  return acc;
}

export function sanitizeEntityList(
  raw: unknown,
  maxItems = MAX_ENTITIES_PER_ENTRY,
): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const clean = String(item || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
    if (clean.length < 2) continue;
    const key = normalizeCharacterKey(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function normalizeMemoryArcName(raw?: string): string {
  const clean = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
  return clean || DEFAULT_MEMORY_ARC;
}

export function normalizeMemoryArcStatus(raw?: unknown): MemoryArcStatus {
  return raw === 'closed' ? 'closed' : 'active';
}

export function detectMentionedEntities(
  text: string,
  knownNames: string[],
  maxItems = MAX_ENTITIES_PER_ENTRY,
): string[] {
  const normText = ` ${normalizeMemoryTextKey(text)} `;
  if (normText.trim().length < 2) return [];
  const found: string[] = [];
  const seen = new Set<string>();
  for (const rawName of knownNames) {
    const clean = (rawName || '').trim();
    if (clean.length < 2) continue;
    const key = normalizeCharacterKey(clean);
    if (!key || seen.has(key)) continue;
    const normName = normalizeMemoryTextKey(clean);
    if (!normName || normName.length < 2) continue;
    if (normText.includes(` ${normName} `)) {
      seen.add(key);
      found.push(clean);
      if (found.length >= maxItems) break;
    }
  }
  return found;
}

export function sanitizeMemoryEntry(
  entry: MemoryEntry,
  knownNames: string[] = [],
): MemoryEntry {
  const rawInputCombined = `${String(entry.title || '')} ${String(entry.content || '')} ${String(entry.event || '')}`;
  const hasCorruptXml =
    entry.source !== 'manual' &&
    !entry.pinned &&
    containsBrokenOrPollutedPresetXml(rawInputCombined);

  const cleanedRawBody = cleanJournalSummaryArtifactText(
    String(entry.content || entry.event || entry.title || ''),
  );
  const cleanedRawTitle = cleanJournalSummaryArtifactText(
    String(entry.title || ''),
  );
  const cleanedRawEvent = cleanJournalSummaryArtifactText(
    String(entry.event || ''),
  );

  const rawBody = cleanedRawBody || cleanedRawEvent || cleanedRawTitle;
  const content = trimClean(
    rawBody,
    MAX_ENTRY_CONTENT_CHARS,
  );
  const event = trimClean(
    cleanedRawEvent || content || cleanedRawTitle,
    MAX_ENTRY_CONTENT_CHARS,
  );
  const title = trimClean(
    cleanedRawTitle || rawBody.slice(0, 56) || 'Ký ức',
    MAX_ENTRY_TITLE_CHARS,
  );

  // Loại bỏ hoàn toàn mục rỗng, thẻ XML/HTML vỡ, lời bài hát rời rạc, thoại sinh hoạt vụn vặt hoặc hóa đơn/địa chỉ vụn
  if (
    hasCorruptXml ||
    (!content && !cleanedRawTitle) ||
    (entry.source !== 'manual' &&
      !entry.pinned &&
      (isTrivialTransactionOrAddressClutter(content) ||
        isTrivialTransactionOrAddressClutter(title) ||
        isTrivialDailyLifeOrLyricGarbage(content) ||
        isFragmentedLyricGarbage(title)))
  ) {
    return {
      ...entry,
      title: '',
      content: '',
      event: '',
    };
  }
  const arc = normalizeMemoryArcName(entry.arc);
  const status = normalizeMemoryArcStatus(entry.status);
  const validCategories = new Set<MemoryEntryCategory>([
    'event',
    'relationship',
    'promise',
    'timeline',
    'detail',
  ]);
  const category: MemoryEntryCategory = validCategories.has(entry.category)
    ? entry.category
    : 'event';

  const baseEntities = sanitizeEntityList(entry.entities);
  const inferredEntities = knownNames.length
    ? detectMentionedEntities(`${title} ${content}`, knownNames)
    : [];
  const mergedEntities = sanitizeEntityList([
    ...baseEntities,
    ...inferredEntities,
  ]);
  const witnesses = sanitizeEntityList(
    Array.isArray(entry.witnesses) ? entry.witnesses : [],
    MAX_WITNESSES_PER_ENTRY,
  );
  const witnessKeySet = new Set(witnesses.map((w) => normalizeCharacterKey(w)));
  const absentWitnesses = sanitizeEntityList(
    Array.isArray(entry.absentWitnesses) ? entry.absentWitnesses : [],
    MAX_WITNESSES_PER_ENTRY,
  ).filter((w) => !witnessKeySet.has(normalizeCharacterKey(w)));
  const eventTimeLabel = trimClean(
    cleanJournalSummaryArtifactText(String(entry.eventTimeLabel || '')),
    80,
  );
  const eventLocation = sanitizeMemoryLocation(
    cleanJournalSummaryArtifactText(String(entry.eventLocation || '')),
    96,
  );

  const rawImp = entry.importance;
  const importance: MemoryImportance =
    rawImp === 1 || rawImp === 2 || rawImp === 3
      ? rawImp
      : category === 'promise' || category === 'relationship'
        ? 3
        : category === 'event'
          ? 2
          : 1;

  const keywords =
    Array.isArray(entry.keywords) && entry.keywords.length > 0
      ? entry.keywords
          .map((k) => normalizeMemoryTextKey(k))
          .filter((k) => k.length >= 2 && !BLOCKED_GARBAGE_KEYWORDS.has(k))
          .slice(0, MAX_KEYWORDS_PER_ENTRY)
      : extractMemoryKeywords(
          `${arc} ${title}`,
          content,
          [...mergedEntities, ...witnesses],
        );

  const validSources = new Set<MemoryEntrySource>([
    'ai',
    'local',
    'manual',
    'compacted',
  ]);

  return {
    id: entry.id || `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    content,
    category,
    arc,
    status,
    event,
    witnesses,
    ...(absentWitnesses.length ? { absentWitnesses } : {}),
    ...(eventTimeLabel ? { eventTimeLabel } : {}),
    ...(eventLocation ? { eventLocation } : {}),
    ...(typeof entry.turnIndex === 'number' && Number.isFinite(entry.turnIndex)
      ? { turnIndex: Math.max(0, Math.floor(entry.turnIndex)) }
      : {}),
    pinned: Boolean(entry.pinned),
    ...(mergedEntities.length ? { entities: mergedEntities } : {}),
    importance,
    ...(keywords.length ? { keywords } : {}),
    ...(entry.source && validSources.has(entry.source)
      ? { source: entry.source }
      : {}),
    updatedAt:
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt)
        ? entry.updatedAt
        : Date.now(),
  };
}

interface HeuristicSignalRule {
  category: MemoryEntryCategory;
  importance: MemoryImportance;
  titlePrefix: string;
  pattern: RegExp;
}

const LOCAL_MEMORY_SIGNAL_RULES: HeuristicSignalRule[] = [
  {
    category: 'event',
    importance: 3,
    titlePrefix: 'Bước ngoặt tài sản',
    pattern: TURNING_POINT_MAJOR_ASSET_RE,
  },
  {
    category: 'promise',
    importance: 3,
    titlePrefix: 'Hợp đồng & Giao ước',
    pattern: TURNING_POINT_CONTRACT_DEAL_RE,
  },
  {
    category: 'relationship',
    importance: 3,
    titlePrefix: 'Bước ngoặt quan hệ',
    pattern: TURNING_POINT_RELATIONSHIP_SECRET_RE,
  },
  {
    category: 'event',
    importance: 3,
    titlePrefix: 'Ra mắt tác phẩm / Cột mốc',
    pattern: TURNING_POINT_WORK_DEBUT_RE,
  },
];

/**
 * Bộ trích xuất bước ngoặt nghiêm ngặt: ĐÃ TẮT cơ chế tự động cắt câu thoại ngẫu nhiên mỗi trang.
 * Chỉ lưu khi trang thực sự có bước ngoặt lớn (mua tài sản lớn, ký hợp đồng,
 * gặp gỡ/thay đổi quan hệ NPC quan trọng, ra mắt tác phẩm).
 */
export function extractLocalLongTermMemories(params: {
  userText: string;
  assistantText: string;
  turnIndex: number;
  knownCharacterNames: string[];
}): Omit<MemoryEntry, 'id' | 'pinned' | 'updatedAt'>[] {
  const { userText, assistantText, turnIndex, knownCharacterNames } = params;
  // Bắt buộc lọc sạch <lk_stamp>, <lk_paper>, <lk_status>, <UpdateVariable>, <thinking> trước khi trích xuất
  const cleanAssistant = cleanNarrativePreserveParagraphs(assistantText || '');
  const cleanUser = cleanNarrativePreserveParagraphs(userText || '');
  const combined = [cleanAssistant, cleanUser]
    .filter(Boolean)
    .join('\n')
    .replace(/\r?\n+/g, ' ')
    .trim();

  if (combined.length < 48 || !hasMajorTurningPointMilestone(combined)) {
    return [];
  }

  const sentences = splitSentencesSafe(combined)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => {
      if (s.length < 36 || s.length > 560) return false;
      // Tuyệt đối không tự động cắt câu thoại ngẫu nhiên nhét vào Sổ tay
      if (/^["“「–—-]/.test(s)) return false;
      const quotedChars = (s.match(/["“”「」][^"“”「」]*["“”「」]/g) || []).reduce(
        (acc, q) => acc + q.length,
        0,
      );
      if (quotedChars > s.length * 0.55) return false;
      if (
        containsBrokenOrPollutedPresetXml(s) ||
        isTrivialTransactionOrAddressClutter(s) ||
        isTrivialDailyLifeOrLyricGarbage(s)
      ) {
        return false;
      }
      return hasMajorTurningPointMilestone(s);
    });

  if (!sentences.length) return [];

  interface ScoredCandidate {
    rule: HeuristicSignalRule;
    sentence: string;
    entities: string[];
    score: number;
  }

  const scored: ScoredCandidate[] = [];
  for (const sentence of sentences) {
    for (const rule of LOCAL_MEMORY_SIGNAL_RULES) {
      if (!rule.pattern.test(sentence)) continue;
      const entities = detectMentionedEntities(sentence, knownCharacterNames);
      let score = rule.importance * 16 + entities.length * 10;
      if (sentence.length >= 60 && sentence.length <= 360) score += 8;
      scored.push({ rule, sentence, entities, score });
      break;
    }
  }

  if (!scored.length) return [];

  scored.sort((a, b) => b.score - a.score);

  const sceneWitnesses = detectMentionedEntities(
    combined,
    knownCharacterNames,
    MAX_WITNESSES_PER_ENTRY,
  );

  // Tối đa 1 mục bước ngoặt thực sự mỗi trang — không xả nhiều dòng vụn
  const top = scored[0];
  const entityLead = top.entities.length
    ? top.entities.slice(0, 2).join(' & ')
    : '';
  const title = trimClean(
    entityLead
      ? `${top.rule.titlePrefix}: ${entityLead}`
      : `${top.rule.titlePrefix} (Trang ${turnIndex + 1})`,
    MAX_ENTRY_TITLE_CHARS,
  );
  const content = trimClean(top.sentence, MAX_ENTRY_CONTENT_CHARS);
  const witnesses = sanitizeEntityList(
    [...top.entities, ...sceneWitnesses],
    MAX_WITNESSES_PER_ENTRY,
  );
  const keywords = extractMemoryKeywords(title, content, [
    ...top.entities,
    ...witnesses,
  ]);

  return [
    {
      title,
      content,
      event: content,
      arc: DEFAULT_MEMORY_ARC,
      status: 'active',
      witnesses,
      category: top.rule.category,
      turnIndex,
      ...(top.entities.length ? { entities: top.entities } : {}),
      importance: top.rule.importance,
      ...(keywords.length ? { keywords } : {}),
      source: 'local',
    },
  ];
}

function tokenJaccardSimilarity(aTokens: string[], bTokens: string[]): number {
  if (!aTokens.length || !bTokens.length) return 0;
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

function areEntriesDuplicateOrOverlapping(
  existing: MemoryEntry,
  incoming: MemoryEntry,
): boolean {
  const titleA = normalizeMemoryTextKey(existing.title);
  const titleB = normalizeMemoryTextKey(incoming.title);
  if (titleA && titleB && titleA === titleB) return true;

  const contentA = normalizeMemoryTextKey(existing.content);
  const contentB = normalizeMemoryTextKey(incoming.content);
  if (contentA && contentB) {
    if (contentA === contentB) return true;
    if (
      contentA.length >= 28 &&
      contentB.length >= 28 &&
      (contentA.includes(contentB) || contentB.includes(contentA))
    ) {
      return true;
    }
  }

  // AI extraction for the same turn upgrades a local heuristic entry of the same category
  if (
    existing.source === 'local' &&
    incoming.source === 'ai' &&
    existing.turnIndex !== undefined &&
    existing.turnIndex === incoming.turnIndex &&
    existing.category === incoming.category
  ) {
    return true;
  }

  const tokensA = tokenizeKeywords(`${existing.title} ${existing.content}`);
  const tokensB = tokenizeKeywords(`${incoming.title} ${incoming.content}`);
  const sim = tokenJaccardSimilarity(tokensA, tokensB);
  if (sim >= 0.62) return true;
  if (existing.category === incoming.category && sim >= 0.48) return true;

  return false;
}

export function mergeMemoryEntries(
  existingEntries: MemoryEntry[],
  incomingItems: Array<Omit<MemoryEntry, 'id' | 'pinned' | 'updatedAt'> & Partial<Pick<MemoryEntry, 'id' | 'pinned' | 'updatedAt'>>>,
  knownNames: string[] = [],
): MemoryEntry[] {
  const nowTs = Date.now();
  const next = existingEntries
    .map((e) => sanitizeMemoryEntry(e, knownNames))
    .filter((e) => e.title || e.content);

  for (let i = 0; i < incomingItems.length; i += 1) {
    const raw = incomingItems[i];
    const candidate = sanitizeMemoryEntry(
      {
        id:
          raw.id ||
          `mem_${nowTs}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        title: raw.title,
        content: raw.content,
        event: raw.event,
        arc: raw.arc,
        status: raw.status,
        witnesses: raw.witnesses,
        absentWitnesses: raw.absentWitnesses,
        eventTimeLabel: raw.eventTimeLabel,
        eventLocation: raw.eventLocation,
        category: raw.category,
        turnIndex: raw.turnIndex,
        pinned: Boolean(raw.pinned),
        entities: raw.entities,
        importance: raw.importance,
        keywords: raw.keywords,
        source: raw.source,
        updatedAt: raw.updatedAt || nowTs + i,
      },
      knownNames,
    );
    if (!candidate.title && !candidate.content) continue;

    const existingIdx = next.findIndex((e) =>
      areEntriesDuplicateOrOverlapping(e, candidate),
    );
    if (existingIdx >= 0) {
      const cur = next[existingIdx];
      // Do not let a local heuristic overwrite a manual or AI-curated memory
      if (
        candidate.source === 'local' &&
        (cur.source === 'manual' || cur.source === 'ai')
      ) {
        continue;
      }
      const mergedEntities = sanitizeEntityList([
        ...(cur.entities || []),
        ...(candidate.entities || []),
      ]);
      const mergedWitnesses = sanitizeEntityList(
        [...(cur.witnesses || []), ...(candidate.witnesses || [])],
        MAX_WITNESSES_PER_ENTRY,
      );
      const mergedWitnessKeySet = new Set(
        mergedWitnesses.map((w) => normalizeCharacterKey(w)),
      );
      const mergedAbsentWitnesses = sanitizeEntityList(
        [...(cur.absentWitnesses || []), ...(candidate.absentWitnesses || [])],
        MAX_WITNESSES_PER_ENTRY,
      ).filter((w) => !mergedWitnessKeySet.has(normalizeCharacterKey(w)));
      const mergedTimeLabel = candidate.eventTimeLabel || cur.eventTimeLabel;
      const mergedEventLoc = candidate.eventLocation || cur.eventLocation;
      const mergedImp = Math.max(
        cur.importance || 1,
        candidate.importance || 1,
      ) as MemoryImportance;
      const preferCandidateText =
        candidate.source === 'manual' ||
        candidate.source === 'ai' ||
        candidate.content.length >= cur.content.length;
      const mergedTitle = preferCandidateText
        ? candidate.title || cur.title
        : cur.title;
      const mergedContent = preferCandidateText
        ? candidate.content || cur.content
        : cur.content;
      const mergedArc =
        candidate.arc && candidate.arc !== DEFAULT_MEMORY_ARC
          ? candidate.arc
          : cur.arc || candidate.arc || DEFAULT_MEMORY_ARC;
      const mergedStatus: MemoryArcStatus =
        candidate.status === 'closed' || cur.status === 'closed'
          ? candidate.source === 'manual'
            ? normalizeMemoryArcStatus(candidate.status)
            : candidate.status === 'closed'
              ? 'closed'
              : cur.status || 'active'
          : 'active';

      next[existingIdx] = sanitizeMemoryEntry(
        {
          ...cur,
          title: mergedTitle,
          content: mergedContent,
          event: mergedContent,
          arc: mergedArc,
          status: mergedStatus,
          witnesses: mergedWitnesses,
          ...(mergedAbsentWitnesses.length
            ? { absentWitnesses: mergedAbsentWitnesses }
            : {}),
          ...(mergedTimeLabel ? { eventTimeLabel: mergedTimeLabel } : {}),
          ...(mergedEventLoc ? { eventLocation: mergedEventLoc } : {}),
          category: candidate.category || cur.category,
          turnIndex: candidate.turnIndex ?? cur.turnIndex,
          pinned: cur.pinned || candidate.pinned,
          entities: mergedEntities,
          importance: mergedImp,
          source:
            cur.source === 'manual'
              ? 'manual'
              : candidate.source || cur.source,
          updatedAt: Math.max(cur.updatedAt || 0, candidate.updatedAt || nowTs),
        },
        knownNames,
      );
    } else {
      next.unshift(candidate);
    }
  }

  return next;
}

export function estimateMemoryFootprintBytes(
  memory: MemoryManagerConfig | undefined,
): number {
  if (!memory) return 0;
  try {
    return JSON.stringify(memory).length;
  } catch {
    return 0;
  }
}

export interface MemoryCompactionResult {
  memory: MemoryManagerConfig;
  removedDuplicates: number;
  compactedCount: number;
  prunedStates: number;
  savedBytes: number;
}

/**
 * Enforces strict storage/RAM budgets on Long-Term Memory:
 * - Trims oversized fields & deduplicates overlapping entries
 * - Caps character states to MAX_CHARACTER_STATES (always keeping MC)
 * - Caps entries to MAX_LONG_TERM_ENTRIES while folding overflowed old low-priority
 *   entries into a compact archived milestone digest so story continuity isn't lost.
 */
export function compactLongTermMemory(
  memory: MemoryManagerConfig,
  knownNames: string[] = [],
): MemoryCompactionResult {
  const beforeBytes = estimateMemoryFootprintBytes(memory);
  const rawEntries = Array.isArray(memory.entries) ? memory.entries : [];

  // 1. Deduplicate and sanitize all entries (newest/manual/pinned first)
  const sortedRaw = [...rawEntries].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    const impDiff = (b.importance || 1) - (a.importance || 1);
    if (impDiff !== 0) return impDiff;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });

  const deduped: MemoryEntry[] = [];
  let removedDuplicates = 0;
  for (const raw of sortedRaw) {
    const clean = sanitizeMemoryEntry(raw, knownNames);
    if (!clean.title && !clean.content) {
      removedDuplicates += 1;
      continue;
    }
    const dupIdx = deduped.findIndex((e) =>
      areEntriesDuplicateOrOverlapping(e, clean),
    );
    if (dupIdx >= 0) {
      removedDuplicates += 1;
      const cur = deduped[dupIdx];
      deduped[dupIdx] = sanitizeMemoryEntry(
        {
          ...cur,
          pinned: cur.pinned || clean.pinned,
          importance: Math.max(
            cur.importance || 1,
            clean.importance || 1,
          ) as MemoryImportance,
          entities: sanitizeEntityList([
            ...(cur.entities || []),
            ...(clean.entities || []),
          ]),
          updatedAt: Math.max(cur.updatedAt || 0, clean.updatedAt || 0),
        },
        knownNames,
      );
    } else {
      deduped.push(clean);
    }
  }

  // 2. Active Arcs vs Closed Arcs compaction:
  //    - Active Arcs (status === 'active') are NEVER auto-compacted, truncated, or deleted;
  //      100% of their milestones & witnesses remain intact until the Arc is closed.
  //    - Closed Arcs (status === 'closed') are compressed per Arc into concise historical summaries.
  const activeArcEntries = deduped.filter(
    (e) => normalizeMemoryArcStatus(e.status) === 'active',
  );
  const closedArcEntries = deduped.filter(
    (e) => normalizeMemoryArcStatus(e.status) === 'closed',
  );

  const closedByArc = new Map<string, MemoryEntry[]>();
  for (const item of closedArcEntries) {
    const arcName = normalizeMemoryArcName(item.arc);
    const list = closedByArc.get(arcName) || [];
    list.push(item);
    closedByArc.set(arcName, list);
  }

  const compactedClosedEntries: MemoryEntry[] = [];
  let compactedCount = 0;
  let nextSummaryContent = (memory.rollingSummary?.content || '').trim();

  for (const [arcName, items] of closedByArc.entries()) {
    const pinnedClosed = items.filter((e) => e.pinned);
    const nonPinnedClosed = items.filter((e) => !e.pinned);
    compactedClosedEntries.push(...pinnedClosed);

    if (nonPinnedClosed.length <= 1) {
      compactedClosedEntries.push(...nonPinnedClosed);
      continue;
    }

    const existingDigest = nonPinnedClosed.find((e) => e.source === 'compacted');
    const detailItems = nonPinnedClosed.filter((e) => e.source !== 'compacted');
    const orderedDetails = [...detailItems].sort(
      (a, b) => (a.turnIndex ?? 0) - (b.turnIndex ?? 0),
    );
    const prevParts = existingDigest
      ? existingDigest.content
          .replace(/^Tóm tắt Arc đã đóng:\s*/i, '')
          .replace(/\.$/, '')
          .split(/\s*;\s*/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const newParts = orderedDetails
      .map((e) => {
        const tag = e.turnIndex !== undefined ? `[T${e.turnIndex + 1}] ` : '';
        const body = trimClean(e.event || e.content || e.title, 76);
        return `${tag}${body}`;
      })
      .filter(Boolean);
    const mergedParts = Array.from(new Set([...prevParts, ...newParts]));
    const selectedParts: string[] = [];
    let accLen = 24;
    for (let idx = mergedParts.length - 1; idx >= 0; idx -= 1) {
      const seg = mergedParts[idx];
      if (
        accLen + seg.length + 2 > MAX_ENTRY_CONTENT_CHARS &&
        selectedParts.length >= 2
      ) {
        break;
      }
      selectedParts.unshift(seg);
      accLen += seg.length + 2;
    }

    const digestContent = trimClean(
      `Tóm tắt Arc đã đóng: ${selectedParts.join('; ')}.`,
      MAX_ENTRY_CONTENT_CHARS,
    );
    const mergedEntities = sanitizeEntityList(
      nonPinnedClosed.flatMap((e) => e.entities || []),
    );
    const mergedWitnesses = sanitizeEntityList(
      nonPinnedClosed.flatMap((e) => e.witnesses || []),
      MAX_WITNESSES_PER_ENTRY,
    );
    const mergedKeywords = Array.from(
      new Set(
        nonPinnedClosed
          .flatMap((e) => e.keywords || [])
          .concat(extractMemoryKeywords(arcName, digestContent, [...mergedEntities, ...mergedWitnesses])),
      ),
    ).slice(0, MAX_KEYWORDS_PER_ENTRY);

    compactedCount += Math.max(0, nonPinnedClosed.length - 1);
    compactedClosedEntries.push(
      sanitizeMemoryEntry(
        {
          id:
            existingDigest?.id ||
            `mem_closed_${normalizeMemoryTextKey(arcName).replace(/\s+/g, '_').slice(0, 24)}_${Date.now()}`,
          title: trimClean(`Tóm tắt Arc: ${arcName}`, MAX_ENTRY_TITLE_CHARS),
          content: digestContent,
          event: digestContent,
          arc: arcName,
          status: 'closed',
          witnesses: mergedWitnesses,
          category: 'timeline',
          pinned: false,
          entities: mergedEntities,
          importance: 2,
          keywords: mergedKeywords,
          source: 'compacted',
          updatedAt: Date.now(),
        },
        knownNames,
      ),
    );
  }

  const finalEntries = [...activeArcEntries, ...compactedClosedEntries];

  // 3. Enforce rolling summary char budget cleanly
  if (nextSummaryContent.length > MAX_ROLLING_SUMMARY_CHARS) {
    // Keep the beginning anchor and the latest section so old + recent arcs remain coherent
    const headLen = Math.floor(MAX_ROLLING_SUMMARY_CHARS * 0.35);
    const tailLen = MAX_ROLLING_SUMMARY_CHARS - headLen - 12;
    const head = trimClean(nextSummaryContent.slice(0, headLen), headLen);
    const tail = nextSummaryContent.slice(-tailLen).trim();
    nextSummaryContent = `${head}\n[...]\n${tail}`;
  }

  // 4. Sanitize, deduplicate (including real-name/stage-name aliases) & enforce character states budget
  const rawStates = Array.isArray(memory.characterStates)
    ? memory.characterStates
    : [];
  const { states: cleanedStates } = cleanAndDeduplicateCharacterStates(
    rawStates,
    { knownValidNames: knownNames },
  );
  const dedupedStates = cleanedStates
    .map((st) => ({
      ...st,
      location: sanitizeMemoryLocation(st.location, 90),
      mood: trimClean(st.mood || '', 72),
      status: trimClean(st.status || '', 140),
    }))
    .sort((a, b) => {
      if (a.isMc !== b.isMc) return a.isMc ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  const nextStates = dedupedStates.slice(0, MAX_CHARACTER_STATES);
  const prunedStates = Math.max(0, rawStates.length - nextStates.length);

  const normalizedJournal = normalizeHierarchicalJournalState(memory);
  const compactShards = Array.isArray(memory.longTermShards)
    ? stripVectorsFromLongTermShards(sanitizeLongTermShardList(memory.longTermShards))
    : [];
  const cleanDossiers = Array.isArray(memory.npcDossiers)
    ? sanitizeDynamicNpcDossierList(memory.npcDossiers)
    : [];
  const nextMemory: MemoryManagerConfig = {
    ...memory,
    entries: finalEntries,
    characterStates: nextStates,
    rollingSummary: {
      ...memory.rollingSummary,
      content: nextSummaryContent,
    },
    ...(normalizedJournal.workingScratchpad
      ? { workingScratchpad: normalizedJournal.workingScratchpad }
      : {}),
    ...(normalizedJournal.workingScratchpadByPage
      ? { workingScratchpadByPage: normalizedJournal.workingScratchpadByPage }
      : {}),
    ...(normalizedJournal.microSummaries
      ? { microSummaries: normalizedJournal.microSummaries }
      : {}),
    ...(normalizedJournal.macroSummaries
      ? { macroSummaries: normalizedJournal.macroSummaries }
      : {}),
    ...(typeof normalizedJournal.journalLastSummarizedPage === 'number'
      ? { journalLastSummarizedPage: normalizedJournal.journalLastSummarizedPage }
      : {}),
    ...(compactShards.length > 0 ? { longTermShards: compactShards } : {}),
    ...(cleanDossiers.length > 0 ? { npcDossiers: cleanDossiers } : {}),
  };

  const afterBytes = estimateMemoryFootprintBytes(nextMemory);
  return {
    memory: nextMemory,
    removedDuplicates,
    compactedCount,
    prunedStates,
    savedBytes: Math.max(0, beforeBytes - afterBytes),
  };
}

export interface RetrievedLongTermMemory {
  entry: MemoryEntry;
  score: number;
  matchedEntities: string[];
}

export function closeMemoryArc(
  memory: MemoryManagerConfig,
  arcName: string,
  knownNames: string[] = [],
): MemoryManagerConfig {
  const targetKey = normalizeMemoryTextKey(normalizeMemoryArcName(arcName));
  const updatedEntries = (memory.entries || []).map((entry) => {
    const entryArcKey = normalizeMemoryTextKey(normalizeMemoryArcName(entry.arc));
    if (entryArcKey !== targetKey) return entry;
    return {
      ...entry,
      arc: normalizeMemoryArcName(entry.arc),
      status: 'closed' as const,
      updatedAt: Date.now(),
    };
  });
  return compactLongTermMemory({ ...memory, entries: updatedEntries }, knownNames).memory;
}

export function reopenMemoryArc(
  memory: MemoryManagerConfig,
  arcName: string,
): MemoryManagerConfig {
  const targetKey = normalizeMemoryTextKey(normalizeMemoryArcName(arcName));
  const updatedEntries = (memory.entries || []).map((entry) => {
    const entryArcKey = normalizeMemoryTextKey(normalizeMemoryArcName(entry.arc));
    if (entryArcKey !== targetKey) return entry;
    return {
      ...entry,
      arc: normalizeMemoryArcName(entry.arc),
      status: 'active' as const,
      updatedAt: Date.now(),
    };
  });
  return { ...memory, entries: updatedEntries };
}

export function retrieveRelevantLongTermMemories(params: {
  memory: MemoryManagerConfig | undefined;
  activeCharacterNames?: string[];
  sceneText?: string;
  locationHints?: string[];
  currentTurnIndex?: number;
  maxEntries?: number;
  includeActiveArcs?: boolean;
}): RetrievedLongTermMemory[] {
  const {
    memory,
    activeCharacterNames = [],
    sceneText = '',
    locationHints = [],
    currentTurnIndex = 0,
    maxEntries = 12,
    includeActiveArcs = true,
  } = params;

  if (!memory || !Array.isArray(memory.entries) || memory.entries.length === 0) {
    return [];
  }

  const activeNameKeys = new Set<string>();
  const activeNormNames: string[] = [];
  for (const name of activeCharacterNames) {
    const clean = (name || '').trim();
    if (clean.length < 2) continue;
    const key = normalizeCharacterKey(clean);
    const norm = normalizeMemoryTextKey(clean);
    if (key) activeNameKeys.add(key);
    if (norm && norm.length >= 2) activeNormNames.push(norm);
  }

  const queryTokens = new Set<string>(
    tokenizeKeywords([sceneText, ...locationHints].join(' ')),
  );

  const scored: RetrievedLongTermMemory[] = [];

  for (const rawEntry of memory.entries) {
    const entry = sanitizeMemoryEntry(rawEntry);
    const isClosed = entry.status === 'closed';
    if (!includeActiveArcs && !isClosed) continue;

    const entryNormText = ` ${normalizeMemoryTextKey(`${entry.arc || ''} ${entry.title} ${entry.content} ${(entry.witnesses || []).join(' ')}`)} `;
    const entryEntityKeys = Array.from(
      new Set(
        [...(entry.entities || []), ...(entry.witnesses || [])]
          .map((e) => normalizeCharacterKey(e))
          .filter(Boolean),
      ),
    );

    const matchedEntities: string[] = [];
    const matchedKeySet = new Set<string>();

    // 1. Direct entity / witness match against characters currently present in the scene
    for (const rawEntity of [
      ...(entry.entities || []),
      ...(entry.witnesses || []),
    ]) {
      const ek = normalizeCharacterKey(rawEntity);
      if (!ek) continue;
      const isDirect =
        activeNameKeys.has(ek) ||
        Array.from(activeNameKeys).some(
          (ak) =>
            ak.length >= 3 &&
            ek.length >= 3 &&
            (ak.startsWith(`${ek} `) || ek.startsWith(`${ak} `)),
        );
      if (isDirect && !matchedKeySet.has(ek)) {
        matchedKeySet.add(ek);
        matchedEntities.push(rawEntity);
      }
    }

    // 2. Active character name appearing in memory title/content/witnesses
    let textEntityHits = 0;
    for (let i = 0; i < activeCharacterNames.length; i += 1) {
      const rawName = activeCharacterNames[i];
      const normName = normalizeMemoryTextKey(rawName);
      const key = normalizeCharacterKey(rawName);
      if (!normName || normName.length < 2 || matchedKeySet.has(key)) continue;
      if (entryNormText.includes(` ${normName} `)) {
        textEntityHits += 1;
        matchedKeySet.add(key);
        matchedEntities.push(rawName);
      }
    }

    // 3. Keyword / location / topic overlap with current scene
    const entryKeywords =
      entry.keywords && entry.keywords.length > 0
        ? entry.keywords
        : tokenizeKeywords(`${entry.arc || ''} ${entry.title} ${entry.content}`);
    let keywordHits = 0;
    for (const kw of entryKeywords) {
      if (queryTokens.has(kw)) keywordHits += 1;
    }

    // Closed Arcs are ONLY injected when matching keywords or characters appear in the current scene
    if (isClosed && matchedEntities.length === 0 && keywordHits === 0) {
      continue;
    }

    // 4. Priority weights: promises/secrets & relationship milestones stay sticky
    const categoryWeight =
      entry.category === 'promise'
        ? 18
        : entry.category === 'relationship'
          ? 15
          : entry.category === 'event'
            ? 10
            : entry.category === 'timeline'
              ? 9
              : 6;
    const importanceWeight =
      entry.importance === 3 ? 16 : entry.importance === 2 ? 8 : 2;
    const pinWeight = entry.pinned ? 42 : 0;

    // 5. Gentle recency bonus so fresh memories remain warm without burying old relevant ones
    let recencyWeight = 4;
    if (typeof entry.turnIndex === 'number' && currentTurnIndex > 0) {
      const dist = Math.max(0, currentTurnIndex - entry.turnIndex);
      recencyWeight = Math.max(0, 12 - Math.min(12, Math.floor(dist / 3)));
    }

    // 6. Active-character + scene-topic/location synergy boost
    const synergyWeight =
      matchedEntities.length > 0 && keywordHits > 0 ? 16 : 0;

    let score =
      Math.min(96, matchedEntities.length * 44) +
      Math.min(48, textEntityHits * 12) +
      Math.min(40, keywordHits * 10) +
      categoryWeight +
      importanceWeight +
      pinWeight +
      recencyWeight +
      synergyWeight;

    // 7. Anti-dilution penalty: if an unpinned entry is explicitly bound to OTHER characters
    // who are NOT in this scene and shares zero scene keywords, push it down so context stays focused.
    if (
      !entry.pinned &&
      activeNameKeys.size > 0 &&
      entryEntityKeys.length > 0 &&
      matchedEntities.length === 0 &&
      keywordHits === 0
    ) {
      score -= 30;
    }

    scored.push({ entry, score, matchedEntities });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.entry.updatedAt || 0) - (a.entry.updatedAt || 0);
  });

  // Always include top-scoring relevant entries; never allow Closed Arc entries through if unmatched
  const filtered = scored.filter(
    (s, idx) =>
      s.entry.pinned ||
      s.score > 10 ||
      (s.entry.status !== 'closed' && idx < 3),
  );
  if (filtered.length <= maxEntries) {
    return filtered;
  }

  const selected: RetrievedLongTermMemory[] = [];
  const selectedIds = new Set<string>();
  const categoryCounts: Record<string, number> = {};
  const maxPerNonPinnedCategory = Math.max(3, Math.ceil(maxEntries * 0.45));

  for (const item of filtered) {
    if (selected.length >= maxEntries) break;
    const cat = item.entry.category || 'fact';
    const currentCount = categoryCounts[cat] || 0;
    if (!item.entry.pinned && currentCount >= maxPerNonPinnedCategory) {
      continue;
    }
    selected.push(item);
    selectedIds.add(item.entry.id);
    categoryCounts[cat] = currentCount + 1;
  }

  if (selected.length < maxEntries) {
    for (const item of filtered) {
      if (selected.length >= maxEntries) break;
      if (selectedIds.has(item.entry.id)) continue;
      selected.push(item);
      selectedIds.add(item.entry.id);
    }
  }

  return selected;
}

export interface CoreCharacterTraitAnchor {
  name: string;
  role?: string;
  personality?: string;
  relationships?: string;
  locked?: boolean;
}

export function buildActiveArcsPromptBlock(
  memory: MemoryManagerConfig | undefined,
): string {
  if (!memory || !memory.enabled || !Array.isArray(memory.entries)) {
    return '';
  }
  const activeEntries = memory.entries
    .map((e) => sanitizeMemoryEntry(e))
    .filter((e) => e.status !== 'closed');
  if (activeEntries.length === 0) {
    return '';
  }

  const grouped = new Map<string, MemoryEntry[]>();
  for (const entry of activeEntries) {
    const arcName = normalizeMemoryArcName(entry.arc);
    const list = grouped.get(arcName) || [];
    list.push(entry);
    grouped.set(arcName, list);
  }

  const lines: string[] = [
    '[ACTIVE ARCS MEMORY & DANH SÁCH CÓ MẶT / VẮNG MẶT (WITNESSES) — KHÓA KÝ ỨC THEO HIỆN TRƯỜNG 100%]',
    '(Toàn bộ các tuyến truyện đang mở dưới đây ghi rõ 100% tên người trực tiếp Có mặt vs. Vắng mặt / Rời đi sớm. CHỈ người trong danh sách "Có mặt" mới được phép nhớ sự kiện đó; TUYỆT ĐỐI CẤM gán ký ức sự kiện này cho người "Vắng mặt / về trước".)',
  ];

  for (const [arcName, entries] of grouped.entries()) {
    const ordered = [...entries].sort((a, b) => {
      const ta = a.turnIndex ?? Number.MAX_SAFE_INTEGER;
      const tb = b.turnIndex ?? Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return (a.updatedAt || 0) - (b.updatedAt || 0);
    });
    lines.push(`▸ Arc: ${arcName} (Đang mở · ${ordered.length} mốc)`);
    for (const item of ordered) {
      const pageTag =
        typeof item.turnIndex === 'number' ? `[T${item.turnIndex + 1}] ` : '';
      const timeLocBits = [item.eventTimeLabel || '', item.eventLocation || '']
        .filter(Boolean)
        .join(' · ');
      const timeLocTag = timeLocBits ? `(${timeLocBits}) ` : '';
      const eventText = trimClean(
        item.event || item.content || item.title,
        MAX_ENTRY_CONTENT_CHARS,
      );
      const witnessList =
        item.witnesses && item.witnesses.length > 0
          ? item.witnesses.join(', ')
          : item.entities && item.entities.length > 0
            ? item.entities.join(', ')
            : 'Chưa ghi nhận rõ';
      const absentTag =
        item.absentWitnesses && item.absentWitnesses.length > 0
          ? ` | Vắng mặt / về trước: [${item.absentWitnesses.join(', ')}]`
          : '';
      lines.push(
        `  - ${pageTag}${timeLocTag}${item.title}: ${eventText} | Có mặt: [${witnessList}]${absentTag}`,
      );
    }
  }

  return lines.join('\n');
}

/**
 * Builds a concise, character-budgeted Long-Term Memory prompt block tailored
 * to the active scene's characters and context (used in both story turn generation
 * and AI turn suggestions).
 */
export function buildLongTermMemoryContextBlock(params: {
  memory: MemoryManagerConfig | undefined;
  activeCharacterNames?: string[];
  sceneText?: string;
  locationHints?: string[];
  currentTurnIndex?: number;
  maxEntries?: number;
  maxChars?: number;
  includeRollingSummary?: boolean;
  includeActiveArcs?: boolean;
  compactMode?: boolean;
  coreCharacterTraits?: CoreCharacterTraitAnchor[];
}): string {
  const defaultBudgets = resolveCompartmentCharBudgets(params.memory);
  const {
    memory: memCfg,
    activeCharacterNames = [],
    sceneText = '',
    locationHints = [],
    currentTurnIndex = 0,
    maxEntries = 36,
    maxChars = defaultBudgets.longTermContextMaxChars,
    includeRollingSummary = true,
    includeActiveArcs = true,
    compactMode = false,
    coreCharacterTraits = [],
  } = params;

  if (!memCfg || !memCfg.enabled) return '';

  const sections: string[] = [];
  let usedChars = 0;

  // 1. Compact Rolling Summary (Long-Term Arc — Ngăn Sự kiện Cốt truyện)
  const rsText = cleanJournalSummaryArtifactText(memCfg.rollingSummary?.content || '');
  if (includeRollingSummary && rsText && (currentTurnIndex > 0 || compactMode)) {
    const upTo =
      currentTurnIndex > 0
        ? Math.min(currentTurnIndex, memCfg.rollingSummary.summarizedUpToTurn || 0)
        : memCfg.rollingSummary.summarizedUpToTurn || 0;
    const summaryCap = compactMode
      ? Math.min(1800, Math.floor(maxChars * 0.44))
      : Math.min(6400, Math.floor(maxChars * 0.48));
    const clippedRs = trimClean(rsText, summaryCap);
    const header = `[NGĂN 2 · SỰ KIỆN CỐT TRUYỆN: TÓM TẮT MẠCH TRUYỆN DÀI HẠN${upTo > 0 ? ` (Lượt 1–${upTo})` : ''}]`;
    const block = `${header}\n${clippedRs}`;
    sections.push(block);
    usedChars += block.length + 2;
  }

  // 2. Concise Core Character Traits & Relationship Anchor for active on-scene characters
  if (!compactMode && coreCharacterTraits.length > 0 && maxChars - usedChars >= 360) {
    const traitLines: string[] = [];
    const traitBudget = Math.min(720, Math.floor((maxChars - usedChars) * 0.3));
    let traitChars = 0;
    for (const item of coreCharacterTraits.slice(0, 6)) {
      const name = trimClean(item.name || '', 42);
      if (!name) continue;
      const details = [
        item.role ? trimClean(item.role, 36) : '',
        item.personality ? `Tính cách: ${trimClean(item.personality, 68)}` : '',
        item.relationships ? `Quan hệ: ${trimClean(item.relationships, 68)}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      if (!details) continue;
      const lockMark = item.locked ? ' [Khóa]' : '';
      const line = `- ${name}${lockMark}: ${details}`;
      if (traitChars + line.length + 1 > traitBudget && traitLines.length >= 1) {
        break;
      }
      traitLines.push(line);
      traitChars += line.length + 1;
    }
    if (traitLines.length > 0) {
      const block = `[ĐẶC ĐIỂM CỐT LÕI NHÂN VẬT ĐANG TƯƠNG TÁC]\n${traitLines.join('\n')}`;
      sections.push(block);
      usedChars += block.length + 2;
    }
  }

  // 3. Context-Targeted Long-Term Memories (Active Arcs when includeActiveArcs=true, plus keyword-triggered Closed Arcs)
  const retrieved = retrieveRelevantLongTermMemories({
    memory: memCfg,
    activeCharacterNames,
    sceneText,
    locationHints,
    currentTurnIndex,
    maxEntries,
    includeActiveArcs,
  });

  if (retrieved.length > 0) {
    const remainingBudget = Math.max(260, maxChars - usedChars);
    const header = !includeActiveArcs
      ? '[KÝ ỨC ARC ĐÃ ĐÓNG LIÊN QUAN TỪ KHÓA / NHÂN VẬT HIỆN TẠI]'
      : compactMode
        ? '[TRÍ NHỚ DÀI HẠN LIÊN QUAN CẢNH HIỆN TẠI]'
        : '[TRÍ NHỚ DÀI HẠN LIÊN QUAN NHÂN VẬT & BỐI CẢNH HIỆN TẠI]';
    const guide = compactMode
      ? ''
      : '(Giữ nhất quán lời hứa, bí mật, nhân chứng, mốc quan hệ và hệ quả sự kiện cũ dưới đây; chỉ gợi nhắc tự nhiên khi hợp mạch cảnh hiện tại.)';

    const lines: string[] = [];
    let linesChars = header.length + guide.length + 4;

    for (const { entry, matchedEntities } of retrieved) {
      const catLabel = MEMORY_CATEGORY_LABELS[entry.category] || 'Ký ức';
      const arcLabel = entry.arc ? ` · Arc: ${entry.arc}` : '';
      const closedTag = entry.status === 'closed' ? ' · Đã đóng' : '';
      const pageTag =
        typeof entry.turnIndex === 'number' ? ` · T${entry.turnIndex + 1}` : '';
      const timeLocTag =
        entry.eventTimeLabel || entry.eventLocation
          ? ` · ${[entry.eventTimeLabel, entry.eventLocation].filter(Boolean).join(' @ ')}`
          : '';
      const pinTag = entry.pinned ? ' · Ghim' : '';
      const witnessList =
        entry.witnesses && entry.witnesses.length > 0
          ? ` · Có mặt: [${entry.witnesses.join(', ')}]`
          : '';
      const absentList =
        entry.absentWitnesses && entry.absentWitnesses.length > 0
          ? ` · Vắng mặt / về trước: [${entry.absentWitnesses.join(', ')}]`
          : '';
      const entityTag =
        matchedEntities.length > 0
          ? ` · NV: ${matchedEntities.slice(0, 3).join(', ')}`
          : entry.entities && entry.entities.length > 0
            ? ` · NV: ${entry.entities.slice(0, 2).join(', ')}`
            : '';
      const contentCap = compactMode ? 280 : 560;
      const snippet = trimClean(entry.event || entry.content, contentCap);
      const line = `- (${catLabel}${arcLabel}${closedTag}${pageTag}${timeLocTag}${pinTag}${entityTag}${witnessList}${absentList}) ${entry.title}: ${snippet}`;
      if (linesChars + line.length + 1 > remainingBudget && lines.length >= 2) {
        break;
      }
      lines.push(line);
      linesChars += line.length + 1;
    }

    if (lines.length > 0) {
      sections.push(
        [header, guide, ...lines].filter(Boolean).join('\n'),
      );
    }
  }

  return sections.join('\n\n');
}

// ============================================================================
// LAYER 1B: REMEMORY (CORE JOURNAL)
// ============================================================================

export const MAX_CORE_JOURNAL_COMPANIONS = 40;
export const MAX_CORE_JOURNAL_PROMISES = 40;
export const MAX_CORE_JOURNAL_EVENTS = 150;
export const MAX_CORE_JOURNAL_TOTAL_ITEMS = 150;

export function createEmptyCoreJournal(): CoreJournalState {
  return {
    companions: [],
    active_promises: [],
    key_events: [],
    lastUpdatedTurn: 0,
    updatedAt: 0,
  };
}

function sanitizeCoreJournalLineList(
  raw: unknown,
  maxItems: number,
  maxChars = 560,
): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  const keptTokens: string[][] = [];
  for (const item of raw) {
    const rawStr = String(item || '');
    if (containsBrokenOrPollutedPresetXml(rawStr)) continue;
    const cleaned = cleanJournalSummaryArtifactText(rawStr);
    if (
      !cleaned ||
      isTrivialTransactionOrAddressClutter(cleaned) ||
      isTrivialDailyLifeOrLyricGarbage(cleaned)
    ) {
      continue;
    }
    const clean = trimClean(cleaned, maxChars);
    if (clean.length < 6) continue;
    const key = normalizeMemoryTextKey(clean);
    if (!key || seen.has(key)) continue;
    const tokens = tokenizeKeywords(clean);
    const isNearDup = keptTokens.some(
      (prevTokens) =>
        tokens.length >= 4 &&
        prevTokens.length >= 4 &&
        tokenJaccardSimilarity(tokens, prevTokens) >= 0.56,
    );
    if (isNearDup) continue;
    seen.add(key);
    keptTokens.push(tokens);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeCoreJournal(
  raw?: Partial<CoreJournalState> | null,
): CoreJournalState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyCoreJournal();
  }
  let companions = sanitizeCoreJournalLineList(
    raw.companions,
    MAX_CORE_JOURNAL_COMPANIONS,
    500,
  );
  let activePromises = sanitizeCoreJournalLineList(
    raw.active_promises,
    MAX_CORE_JOURNAL_PROMISES,
    600,
  );
  let keyEvents = sanitizeCoreJournalLineList(
    raw.key_events,
    MAX_CORE_JOURNAL_EVENTS,
    600,
  );

  // Bảo đảm tổng số mục Sổ Ký Ức Cốt Lõi tối đa 150 mục (giữ các mục mới nhất theo thứ tự ưu tiên)
  const total = companions.length + activePromises.length + keyEvents.length;
  if (total > MAX_CORE_JOURNAL_TOTAL_ITEMS) {
    const maxEventsAllowed = Math.max(
      90,
      MAX_CORE_JOURNAL_TOTAL_ITEMS - Math.min(30, companions.length) - Math.min(30, activePromises.length),
    );
    if (keyEvents.length > maxEventsAllowed) {
      keyEvents = keyEvents.slice(-maxEventsAllowed);
    }
    const remAfterEvents = Math.max(0, MAX_CORE_JOURNAL_TOTAL_ITEMS - keyEvents.length);
    const maxPromisesAllowed = Math.min(activePromises.length, Math.ceil(remAfterEvents * 0.5));
    if (activePromises.length > maxPromisesAllowed) {
      activePromises = activePromises.slice(-maxPromisesAllowed);
    }
    const remForCompanions = Math.max(0, MAX_CORE_JOURNAL_TOTAL_ITEMS - keyEvents.length - activePromises.length);
    if (companions.length > remForCompanions) {
      companions = companions.slice(-remForCompanions);
    }
  }

  return {
    companions,
    active_promises: activePromises,
    key_events: keyEvents,
    lastUpdatedTurn:
      typeof raw.lastUpdatedTurn === 'number' &&
      Number.isFinite(raw.lastUpdatedTurn)
        ? Math.max(0, Math.floor(raw.lastUpdatedTurn))
        : 0,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : 0,
  };
}

export function hasCoreJournalContent(
  journal?: Partial<CoreJournalState> | null,
): boolean {
  if (!journal) return false;
  return Boolean(
    (journal.companions && journal.companions.length > 0) ||
      (journal.active_promises && journal.active_promises.length > 0) ||
      (journal.key_events && journal.key_events.length > 0),
  );
}

export function buildCoreJournalPromptBlock(
  journal?: Partial<CoreJournalState> | null,
): string {
  const clean = sanitizeCoreJournal(journal);
  if (!hasCoreJournalContent(clean)) return '';
  const parts: string[] = [
    '[SỔ TAY REMEMORY CỐT LÕI (CORE JOURNAL — TRÍ NHỚ CHỦ CHỐT TỰ CẬP NHẬT)]',
  ];
  if (clean.companions.length > 0) {
    parts.push(
      `• Nhân vật đồng hành & trạng thái hiện tại:\n${clean.companions
        .map((c) => `  - ${c}`)
        .join('\n')}`,
    );
  }
  if (clean.active_promises.length > 0) {
    parts.push(
      `• Lời hứa, giao kèo & mục tiêu đang mở:\n${clean.active_promises
        .map((p) => `  - ${p}`)
        .join('\n')}`,
    );
  }
  if (clean.key_events.length > 0) {
    parts.push(
      `• Dấu mốc cốt lõi đã diễn ra:\n${clean.key_events
        .map((e) => `  - ${e}`)
        .join('\n')}`,
    );
  }
  return parts.join('\n');
}

// ============================================================================
// LAYER 1C: PERMANENT VERBATIM LYRIC & MUSIC COMPOSITION VAULT
// Strictly append-only, 100% verbatim lyrics, zero summarization / zero overwrite
// ============================================================================

function normalizeVerbatimLyricsPreserveLines(raw: string): string {
  return String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/^\n+|\n+$/g, '');
}

function normalizeLyricTitle(raw: string): string {
  return String(raw || '')
    .replace(/^[\s"'“”‘’«»【】\[\]()<>:*#\-–—♪♫🎵🎶]+/, '')
    .replace(/[\s"'“”‘’«»【】\[\]()<>:*#\-–—♪♫🎵🎶]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export function sanitizeLyricArchiveEntry(
  raw: Partial<LyricArchiveEntry> | null | undefined,
  fallbackIdx = 0,
): LyricArchiveEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const lyrics = normalizeVerbatimLyricsPreserveLines(String(raw.lyrics || ''));
  if (!lyrics) return null;
  const title =
    normalizeLyricTitle(String(raw.title || '')) || `Sáng tác #${fallbackIdx + 1}`;
  const genreOrNote = String(raw.genreOrNote || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  const now = Date.now();
  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `lyric_${now}_${fallbackIdx}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    lyrics,
    ...(genreOrNote ? { genreOrNote } : {}),
    ...(typeof raw.sourcePage === 'number' &&
    Number.isFinite(raw.sourcePage) &&
    raw.sourcePage > 0
      ? { sourcePage: Math.floor(raw.sourcePage) }
      : {}),
    source: raw.source === 'manual' ? 'manual' : 'user_turn',
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : now,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : now,
  };
}

export function sanitizeLyricArchiveList(raw: unknown): LyricArchiveEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: LyricArchiveEntry[] = [];
  const seenExact = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const clean = sanitizeLyricArchiveEntry(
      raw[i] as Partial<LyricArchiveEntry>,
      i,
    );
    if (!clean) continue;
    const exactKey = `${normalizeMemoryTextKey(clean.title)}::${normalizeMemoryTextKey(clean.lyrics)}`;
    if (seenExact.has(exactKey)) continue;
    seenExact.add(exactKey);
    out.push(clean);
  }
  return out;
}

/**
 * Append-only merge into Lyric Vault.
 * NEVER overwrites or deletes any previous song.
 * - Exact duplicate (same normalized title + same normalized lyrics): skipped.
 * - Same lyrics under a new title or same title with different lyrics: appended safely (adding "(Bản N)" if title collides).
 */
export function appendLyricArchiveEntries(
  existing: LyricArchiveEntry[] | null | undefined,
  incoming: Array<Partial<LyricArchiveEntry>>,
): { entries: LyricArchiveEntry[]; added: LyricArchiveEntry[] } {
  const base = sanitizeLyricArchiveList(existing || []);
  const out = [...base];
  const added: LyricArchiveEntry[] = [];

  for (let i = 0; i < incoming.length; i++) {
    const clean = sanitizeLyricArchiveEntry(incoming[i], out.length + i);
    if (!clean) continue;

    const lyricsKey = normalizeMemoryTextKey(clean.lyrics);
    const titleKey = normalizeMemoryTextKey(clean.title);

    // Skip if identical verbatim lyrics are already stored in the vault
    const alreadyExactLyrics = out.some(
      (item) => normalizeMemoryTextKey(item.lyrics) === lyricsKey,
    );
    if (alreadyExactLyrics) continue;

    // Never overwrite older song with the same title — append with version suffix instead
    let finalTitle = clean.title;
    if (
      titleKey &&
      out.some((item) => normalizeMemoryTextKey(item.title) === titleKey)
    ) {
      let version = 2;
      while (
        out.some(
          (item) =>
            normalizeMemoryTextKey(item.title) ===
            normalizeMemoryTextKey(`${clean.title} (Bản ${version})`),
        )
      ) {
        version += 1;
      }
      finalTitle = `${clean.title} (Bản ${version})`;
    }

    const entryToSave: LyricArchiveEntry = {
      ...clean,
      title: finalTitle,
    };
    out.push(entryToSave);
    added.push(entryToSave);
  }

  return { entries: out, added };
}

const EXPLICIT_LYRIC_TAG_RE =
  /<(lyric|lyrics|song|poem|tho)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;

const LYRIC_SECTION_HEADER_RE =
  /^\s*(?:\[(?:intro|verse(?:\s*\d+)?|pre-?chorus(?:\s*\d+)?|chorus(?:\s*\d+)?|hook(?:\s*\d+)?|bridge(?:\s*\d+)?|rap(?:\s*\d+)?|outro|drop|melody|vocal|điệp\s*khúc(?:\s*\d+)?|khổ(?:\s*\d+)?|đoạn(?:\s*\d+)?|lời(?:\s*\d+)?|nhạc\s*dạo)[^\]]*\]|(?:intro|verse(?:\s*\d+)?|pre-?chorus|chorus|hook|bridge|outro|điệp\s*khúc(?:\s*\d+)?)\s*[:：\-])\s*/i;

const EXPLICIT_TITLE_LINE_RE =
  /^\s*(?:[-*•🎵🎶♪♫🎤🎧✍️📝]+\s*)?(?:\*{1,2})?(?:tên\s*(?:bài\s*hát|ca\s*khúc|track|bài\s*rap|sáng\s*tác|bài\s*thơ)|bài\s*hát|ca\s*khúc|bài\s*rap|track|sáng\s*tác|tiêu\s*đề|title|song|bài\s*thơ)\s*(?:\*{1,2})?\s*[:：\-–—]\s*(.+)$/i;

const EXPLICIT_LYRIC_LABEL_LINE_RE =
  /^\s*(?:[-*•🎵🎶♪♫🎤🎧]+\s*)?(?:\*{1,2})?(?:lời\s*(?:bài\s*hát|ca\s*khúc|nhạc|rap)|ca\s*từ|lyrics?|bài\s*thơ|nội\s*dung\s*lời)\s*(?:\*{1,2})?\s*[:：]?\s*(.*)$/i;

const INLINE_SONG_TITLE_CUE_RE =
  /(?:sáng\s*tác|viết\s*(?:bài|ca\s*khúc|lời|lyric|rap|nhạc|thơ)|hát\s*(?:bài|ca\s*khúc)|rap\s*(?:bài|track)|biểu\s*diễn\s*(?:bài|ca\s*khúc)|thu\s*âm\s*(?:bài|ca\s*khúc)|trình\s*diễn\s*(?:bài|ca\s*khúc)|bài\s*hát|ca\s*khúc|track)\s*(?:mới\s*)?(?:mang\s*tên|có\s*tên|tựa\s*đề|tên\s*là)?\s*["“«'『【\[]([^"”»'』】\]\n]{2,90})["”»'』】\]]/i;

const STRONG_MUSIC_CONTEXT_RE =
  /(?:lời\s*bài\s*hát|ca\s*từ|lyrics?|sáng\s*tác\s*(?:nhạc|bài|ca\s*khúc|rap)|viết\s*(?:nhạc|lời|lyric|rap|ca\s*khúc|bài\s*hát)|hát\s*bài|trình\s*diễn\s*ca\s*khúc|thu\s*âm\s*(?:bài|ca\s*khúc|track)|đoạn\s*rap|bản\s*demo|điệp\s*khúc|khúc\s*nhạc|giai\s*điệu|bài\s*thơ|ngâm\s*thơ|[♪♫🎵🎶])/i;

const ACTION_OR_OOC_WRAPPER_LINE_RE =
  /^\s*(?:\([^)]{8,}\)|\[(?:hệ\s*thống|ooc|chỉ\s*đạo|lưu\s*ý)[^\]]*\]|(?:hãy|nhớ|yêu\s*cầu|lưu\s*ý|chú\s*ý|lượt\s*này|sau\s*đó\s*ai|ai\s*hãy|tiếp\s*tục\s*viết)\b)/i;

function inferTitleFromFirstLyricLine(lyrics: string, fallbackIndex: number): string {
  const lines = lyrics
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !LYRIC_SECTION_HEADER_RE.test(l));
  const first = lines[0] || '';
  if (!first) return `Sáng tác #${fallbackIndex}`;
  const cleaned = normalizeLyricTitle(first.replace(/[,.;!?…]+$/, ''));
  if (!cleaned) return `Sáng tác #${fallbackIndex}`;
  return cleaned.length > 52 ? `${cleaned.slice(0, 50).trim()}…` : cleaned;
}

/**
 * Local zero-API extractor that detects and captures 100% verbatim song lyrics,
 * rap verses, music compositions, or poems submitted by the player.
 */
export function extractVerbatimLyricsFromUserText(
  userText: string,
  sourcePage?: number,
): LyricArchiveEntry[] {
  const raw = String(userText || '').replace(/\r\n?/g, '\n').trim();
  if (!raw || raw.length < 24) return [];

  const now = Date.now();
  const results: LyricArchiveEntry[] = [];

  // 1. Explicit XML-like tags: <lyric title="...">...</lyric>, <song>...</song>, <poem>...</poem>
  let workingText = raw;
  EXPLICIT_LYRIC_TAG_RE.lastIndex = 0;
  let tagMatch: RegExpExecArray | null = null;
  while ((tagMatch = EXPLICIT_LYRIC_TAG_RE.exec(raw)) !== null) {
    const attrs = tagMatch[2] || '';
    const inner = normalizeVerbatimLyricsPreserveLines(tagMatch[3] || '');
    if (inner.length < 16) continue;
    const attrTitleMatch =
      /\b(?:title|name|tên)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))/i.exec(attrs);
    const titleFromAttr = normalizeLyricTitle(
      attrTitleMatch?.[1] || attrTitleMatch?.[2] || attrTitleMatch?.[3] || '',
    );
    const title =
      titleFromAttr || inferTitleFromFirstLyricLine(inner, results.length + 1);
    results.push({
      id: `lyric_${now}_${results.length}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      lyrics: inner,
      ...(sourcePage ? { sourcePage } : {}),
      source: 'user_turn',
      createdAt: now,
      updatedAt: now,
    });
  }
  if (results.length > 0) {
    workingText = raw.replace(EXPLICIT_LYRIC_TAG_RE, '').trim();
    if (!workingText) return results;
  }

  // 2. Inspect structured / multi-line lyrics in plain text
  const lines = workingText.split('\n');
  let explicitTitle = '';
  let explicitLyricStartIdx = -1;
  let sectionHeaderCount = 0;
  let firstSectionIdx = -1;
  let musicSymbolLines = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (!explicitTitle) {
      const titleMatch = EXPLICIT_TITLE_LINE_RE.exec(line);
      if (titleMatch?.[1]) {
        const candidate = normalizeLyricTitle(titleMatch[1]);
        if (candidate.length >= 2 && candidate.length <= 100) {
          explicitTitle = candidate;
          continue;
        }
      }
    }

    if (explicitLyricStartIdx < 0) {
      const labelMatch = EXPLICIT_LYRIC_LABEL_LINE_RE.exec(line);
      if (labelMatch) {
        explicitLyricStartIdx = labelMatch[1]?.trim() ? i : i + 1;
      }
    }

    if (LYRIC_SECTION_HEADER_RE.test(line)) {
      sectionHeaderCount += 1;
      if (firstSectionIdx < 0) firstSectionIdx = i;
    }

    if (/[♪♫]/.test(line)) {
      musicSymbolLines += 1;
    }
  }

  if (!explicitTitle) {
    const inlineTitle = INLINE_SONG_TITLE_CUE_RE.exec(workingText);
    if (inlineTitle?.[1]) {
      explicitTitle = normalizeLyricTitle(inlineTitle[1]);
    }
  }

  const hasMusicContext = STRONG_MUSIC_CONTEXT_RE.test(workingText);
  const nonEmptyLines = lines.map((l) => l.trim()).filter(Boolean);
  const shortRhythmicLineCount = nonEmptyLines.filter(
    (l) =>
      l.length >= 6 &&
      l.length <= 115 &&
      !ACTION_OR_OOC_WRAPPER_LINE_RE.test(l) &&
      !EXPLICIT_TITLE_LINE_RE.test(l) &&
      !EXPLICIT_LYRIC_LABEL_LINE_RE.test(l),
  ).length;

  const isDefinitelyLyrics =
    sectionHeaderCount >= 1 ||
    musicSymbolLines >= 2 ||
    (explicitLyricStartIdx >= 0 && nonEmptyLines.length >= 3) ||
    (Boolean(explicitTitle) && shortRhythmicLineCount >= 4) ||
    (hasMusicContext && shortRhythmicLineCount >= 4);

  if (!isDefinitelyLyrics) return results;

  // Determine exact verbatim start line without altering any lyric wording
  let startIdx = 0;
  if (explicitLyricStartIdx >= 0) {
    startIdx = explicitLyricStartIdx;
  } else if (firstSectionIdx >= 0) {
    startIdx = firstSectionIdx;
  } else {
    // Skip leading prompt/instruction/title lines before the verse begins
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim();
      if (!t) continue;
      if (
        EXPLICIT_TITLE_LINE_RE.test(t) ||
        EXPLICIT_LYRIC_LABEL_LINE_RE.test(t) ||
        ACTION_OR_OOC_WRAPPER_LINE_RE.test(t)
      ) {
        startIdx = i + 1;
        continue;
      }
      // If first line is a narrative intro sentence ending with ":" (e.g. "Tôi cầm mic hát bài X:"), start on next line
      if (
        i === 0 &&
        /[:：]\s*$/.test(t) &&
        !LYRIC_SECTION_HEADER_RE.test(t) &&
        lines.slice(i + 1).filter((l) => l.trim()).length >= 3
      ) {
        startIdx = i + 1;
        continue;
      }
      break;
    }
  }

  // Trim trailing pure OOC parenthetical directive line only if clearly outside lyrics
  let endIdx = lines.length;
  while (endIdx > startIdx) {
    const tail = lines[endIdx - 1].trim();
    if (!tail) {
      endIdx -= 1;
      continue;
    }
    if (
      /^\([^)]*(?:giữ\s*nguyên|nguyên\s*văn|đừng\s*đổi|phản\s*ứng|lượt\s*này|viết\s*cảnh)[^)]*\)$/i.test(
        tail,
      )
    ) {
      endIdx -= 1;
      continue;
    }
    break;
  }

  const slicedLines = lines.slice(startIdx, endIdx);
  // If startIdx points to a "Lời bài hát: <first line>" line, strip ONLY the label prefix
  if (slicedLines.length > 0) {
    const firstLabelMatch = EXPLICIT_LYRIC_LABEL_LINE_RE.exec(slicedLines[0]);
    if (firstLabelMatch) {
      slicedLines[0] = firstLabelMatch[1] || '';
    }
  }

  const verbatimLyrics = normalizeVerbatimLyricsPreserveLines(
    slicedLines.join('\n'),
  );
  const verbatimNonEmptyLines = verbatimLyrics
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (verbatimLyrics.length < 24 || verbatimNonEmptyLines.length < 2) {
    return results;
  }

  const finalTitle =
    explicitTitle || inferTitleFromFirstLyricLine(verbatimLyrics, results.length + 1);

  results.push({
    id: `lyric_${now}_${results.length}_${Math.random().toString(36).slice(2, 6)}`,
    title: finalTitle,
    lyrics: verbatimLyrics,
    ...(sourcePage ? { sourcePage } : {}),
    source: 'user_turn',
    createdAt: now,
    updatedAt: now,
  });

  return results;
}

export function extractVerbatimLyricsFromTurns(
  turns: Turn[] | null | undefined,
): LyricArchiveEntry[] {
  if (!Array.isArray(turns) || turns.length === 0) return [];
  const collected: LyricArchiveEntry[] = [];
  for (let i = 0; i < turns.length; i++) {
    const userText = turns[i]?.user || '';
    if (!userText.trim()) continue;
    const extracted = extractVerbatimLyricsFromUserText(userText, i + 1);
    if (extracted.length > 0) {
      collected.push(...extracted);
    }
  }
  return appendLyricArchiveEntries([], collected).entries;
}

/**
 * High-priority immutable prompt block injected before EVERY turn whenever
 * the user has at least 1 saved song in their permanent Lyric Vault.
 */
export function buildLyricVaultPromptBlock(
  entries?: LyricArchiveEntry[] | null,
): string {
  const cleanList = sanitizeLyricArchiveList(entries || []);
  if (cleanList.length === 0) return '';

  const parts: string[] = [
    '[KHO LƯU TRỮ LYRIC & SÁNG TÁC ÂM NHẠC VĨNH VIỄN — KHÓA NGUYÊN VĂN 100%]',
    `Tổng số tác phẩm đã lưu vĩnh viễn: ${cleanList.length} bài (${cleanList.map((item, idx) => `${idx + 1}. "${item.title}"`).join(' · ')}).`,
    'QUY TẮC BẤT KHẢ XÂM PHẠM:',
    '1. TUYỆT ĐỐI CẤM tóm tắt, biên tập lại, chế lời thay thế, đổi chữ, rút gọn hay thay bằng dấu "..." khi nhân vật nhắc lại, trích dẫn, hát, rap, thu âm hoặc biểu diễn bất kỳ bài hát nào dưới đây.',
    '2. Khi trích dẫn hoặc trình diễn bất kỳ đoạn/bài nào trong Kho Lyric này, BẮT BUỘC dùng CHÍNH XÁC 100% NGUYÊN VĂN ca từ đã lưu bên dưới.',
    '3. Mọi bài hát mới bổ sung về sau đều cộng dồn song song — các bài cũ vẫn tồn tại đầy đủ trong gia tài âm nhạc của nhân vật.',
    '',
  ];

  cleanList.forEach((entry, idx) => {
    const meta = [
      entry.genreOrNote ? entry.genreOrNote : '',
      entry.sourcePage ? `Trang ${entry.sourcePage}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    parts.push(
      `=== BÀI #${idx + 1}: "${entry.title}"${meta ? ` (${meta})` : ''} ===`,
    );
    parts.push(entry.lyrics);
    parts.push(`=== HẾT BÀI #${idx + 1} ===`);
    parts.push('');
  });

  return parts.join('\n').trim();
}

// ============================================================================
// LAYER 2: AUTO MEMORY BOOKS (DYNAMIC KEYWORD-TRIGGERED LOREBOOK)
// ============================================================================

export const MAX_AUTO_MEMORY_BOOKS = 200;
export const MAX_BOOK_KEYWORDS = 10;
export const MAX_BOOK_CONTENT_CHARS = 600;

export function sanitizeAutoMemoryBookEntry(
  raw: Partial<AutoMemoryBookEntry> | null | undefined,
  fallbackIdx = 0,
): AutoMemoryBookEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawContent = String(raw.content || '');
  if (containsBrokenOrPollutedPresetXml(rawContent)) return null;
  const cleanedRaw = cleanJournalSummaryArtifactText(rawContent);
  if (
    !cleanedRaw ||
    isTrivialTransactionOrAddressClutter(cleanedRaw) ||
    isTrivialDailyLifeOrLyricGarbage(cleanedRaw)
  ) {
    return null;
  }
  const content = trimClean(cleanedRaw, MAX_BOOK_CONTENT_CHARS);
  if (content.length < 12) return null;

  const rawKeywords = Array.isArray(raw.keywords) ? raw.keywords : [];
  const kwSeen = new Set<string>();
  const keywords: string[] = [];
  for (const kw of rawKeywords) {
    const cleanKw = String(kw || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48);
    const norm = normalizeMemoryTextKey(cleanKw);
    if (norm.length < 2 || kwSeen.has(norm)) continue;
    kwSeen.add(norm);
    keywords.push(cleanKw);
    if (keywords.length >= MAX_BOOK_KEYWORDS) break;
  }

  if (keywords.length === 0) {
    for (const tok of tokenizeKeywords(content).slice(0, 5)) {
      if (!kwSeen.has(tok)) {
        kwSeen.add(tok);
        keywords.push(tok);
      }
    }
  }
  if (keywords.length === 0) return null;

  const witnesses = sanitizeEntityList(
    Array.isArray(raw.witnesses) ? raw.witnesses : [],
    MAX_WITNESSES_PER_ENTRY,
  );
  const witnessKeySet = new Set(witnesses.map((w) => normalizeCharacterKey(w)));
  const absentWitnesses = sanitizeEntityList(
    Array.isArray(raw.absentWitnesses) ? raw.absentWitnesses : [],
    MAX_WITNESSES_PER_ENTRY,
  ).filter((w) => !witnessKeySet.has(normalizeCharacterKey(w)));
  const eventTimeLabel = trimClean(
    cleanJournalSummaryArtifactText(String(raw.eventTimeLabel || '')),
    80,
  );
  const turnIndex =
    typeof raw.turnIndex === 'number' && Number.isFinite(raw.turnIndex)
      ? Math.max(0, Math.floor(raw.turnIndex))
      : undefined;
  const id =
    String(raw.id || '').trim() ||
    `mbook_${turnIndex ?? fallbackIdx}_${normalizeMemoryTextKey(keywords[0]).slice(0, 18) || fallbackIdx}`;

  return {
    id,
    keywords,
    content,
    ...(witnesses.length ? { witnesses } : {}),
    ...(absentWitnesses.length ? { absentWitnesses } : {}),
    ...(eventTimeLabel ? { eventTimeLabel } : {}),
    ...(typeof turnIndex === 'number' ? { turnIndex } : {}),
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

export function sanitizeAutoMemoryBooks(
  rawList: unknown,
): AutoMemoryBookEntry[] {
  if (!Array.isArray(rawList)) return [];
  const out: AutoMemoryBookEntry[] = [];
  const seenIds = new Set<string>();
  const seenContentKeys = new Set<string>();
  for (let i = 0; i < rawList.length; i += 1) {
    const item = sanitizeAutoMemoryBookEntry(
      rawList[i] as Partial<AutoMemoryBookEntry>,
      i,
    );
    if (!item) continue;
    const contentKey = normalizeMemoryTextKey(item.content).slice(0, 120);
    if (seenIds.has(item.id) || (contentKey && seenContentKeys.has(contentKey))) {
      continue;
    }
    seenIds.add(item.id);
    if (contentKey) seenContentKeys.add(contentKey);
    out.push(item);
    if (out.length >= MAX_AUTO_MEMORY_BOOKS) break;
  }
  return out;
}

export function mergeAutoMemoryBooks(
  existing: AutoMemoryBookEntry[] | undefined,
  incoming: AutoMemoryBookEntry[] | undefined,
): AutoMemoryBookEntry[] {
  const combined = [...(existing || []), ...(incoming || [])];
  const byKey = new Map<string, AutoMemoryBookEntry>();
  for (let i = 0; i < combined.length; i += 1) {
    const clean = sanitizeAutoMemoryBookEntry(combined[i], i);
    if (!clean) continue;
    const contentKey = normalizeMemoryTextKey(clean.content).slice(0, 96);
    const dedupKey = clean.id.startsWith('mbook_manual_')
      ? clean.id
      : contentKey || clean.id;
    const prev = byKey.get(dedupKey);
    if (!prev) {
      byKey.set(dedupKey, clean);
    } else {
      const mergedKw = Array.from(
        new Set([...prev.keywords, ...clean.keywords]),
      ).slice(0, MAX_BOOK_KEYWORDS);
      const mergedWit = sanitizeEntityList(
        [...(prev.witnesses || []), ...(clean.witnesses || [])],
        MAX_WITNESSES_PER_ENTRY,
      );
      const mergedWitKeys = new Set(mergedWit.map((w) => normalizeCharacterKey(w)));
      const mergedAbsent = sanitizeEntityList(
        [...(prev.absentWitnesses || []), ...(clean.absentWitnesses || [])],
        MAX_WITNESSES_PER_ENTRY,
      ).filter((w) => !mergedWitKeys.has(normalizeCharacterKey(w)));
      const mergedTimeLabel = clean.eventTimeLabel || prev.eventTimeLabel;
      byKey.set(dedupKey, {
        ...prev,
        ...clean,
        keywords: mergedKw,
        ...(mergedWit.length ? { witnesses: mergedWit } : {}),
        ...(mergedAbsent.length ? { absentWitnesses: mergedAbsent } : {}),
        ...(mergedTimeLabel ? { eventTimeLabel: mergedTimeLabel } : {}),
        updatedAt: Math.max(prev.updatedAt || 0, clean.updatedAt || 0),
      });
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, MAX_AUTO_MEMORY_BOOKS);
}

/**
 * Ultra-lightweight deterministic fallback card extractor when a turn drops outside
 * the 10-turn raw sliding window and AI utility model is skipped or unavailable.
 */
export function extractLocalMemoryBooksFromTurns(options: {
  turns: Turn[];
  fromTurnIndex: number;
  toTurnIndexInclusive: number;
  knownNames?: string[];
}): AutoMemoryBookEntry[] {
  const { turns, fromTurnIndex, toTurnIndexInclusive, knownNames = [] } = options;
  const results: AutoMemoryBookEntry[] = [];
  const safeFrom = Math.max(0, fromTurnIndex);
  const safeTo = Math.min(turns.length - 1, toTurnIndexInclusive);
  for (let i = safeFrom; i <= safeTo; i += 1) {
    const t = turns[i];
    if (!t) continue;
    const rawAssistant = cleanNarrativePreserveParagraphs(String(t.assistant || ''))
      .replace(/\s+/g, ' ')
      .trim();
    const rawUser = cleanNarrativePreserveParagraphs(String(t.user || ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (!rawUser && !rawAssistant) continue;
    const usefulAssistantSentences = splitSentencesSafe(rawAssistant)
      .filter(
        (s) =>
          s.length >= 24 &&
          !containsBrokenOrPollutedPresetXml(s) &&
          !isTrivialTransactionOrAddressClutter(s) &&
          !isTrivialDailyLifeOrLyricGarbage(s),
      )
      .join(' ');
    const effectiveAssistant = usefulAssistantSentences;
    const combined = `${rawUser} ${effectiveAssistant}`.trim();
    if (
      !combined ||
      (!hasMajorTurningPointMilestone(combined) &&
        (isTrivialTransactionOrAddressClutter(combined) ||
          isTrivialDailyLifeOrLyricGarbage(combined) ||
          !effectiveAssistant))
    ) {
      continue;
    }
    const mentioned = detectMentionedEntities(combined, knownNames, 6);
    const extractedProper = extractProperNounKeywords(
      combined,
      mentioned,
      MAX_BOOK_KEYWORDS,
    );
    const candidateKeywords = Array.from(
      new Set([
        ...extractedProper,
        ...tokenizeKeywords(rawUser).slice(0, 4),
      ]),
    ).slice(0, MAX_BOOK_KEYWORDS);
    if (!candidateKeywords.length) continue;

    const snippet = trimClean(
      [
        rawUser ? `Hành động: ${trimClean(rawUser, 180)}` : '',
        effectiveAssistant ? trimClean(effectiveAssistant, 420) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      MAX_BOOK_CONTENT_CHARS,
    );
    const entry = sanitizeAutoMemoryBookEntry(
      {
        id: `mbook_turn_${i}`,
        keywords: candidateKeywords,
        content: `[Trang ${i + 1}] ${snippet}`,
        witnesses: mentioned,
        turnIndex: i,
        updatedAt: Date.now(),
      },
      i,
    );
    if (entry) results.push(entry);
  }
  return results;
}

export function matchAutoMemoryBooks(
  books: AutoMemoryBookEntry[] | undefined,
  queryText: string,
  maxItems = 12,
): AutoMemoryBookEntry[] {
  const list = Array.isArray(books) ? books : [];
  if (!list.length) return [];
  const normQuery = ` ${normalizeMemoryTextKey(queryText)} `;
  if (normQuery.trim().length < 2) return [];

  const scored: Array<{ entry: AutoMemoryBookEntry; score: number }> = [];
  for (const entry of list) {
    if (!entry || !Array.isArray(entry.keywords) || !entry.content) continue;
    let hits = 0;
    for (const kw of entry.keywords) {
      const normKw = normalizeMemoryTextKey(kw);
      if (normKw.length < 2) continue;
      if (
        normQuery.includes(` ${normKw} `) ||
        (normKw.length >= 4 && normQuery.includes(normKw))
      ) {
        hits += normKw.includes(' ') ? 2 : 1;
      }
    }
    if (hits > 0) {
      const recencyBonus =
        typeof entry.turnIndex === 'number' ? entry.turnIndex * 0.001 : 0;
      scored.push({ entry, score: hits + recencyBonus });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((s) => s.entry);
}

export function buildAutoMemoryBooksPromptBlock(
  matchedBooks: AutoMemoryBookEntry[],
): string {
  if (!matchedBooks || !matchedBooks.length) return '';
  const lines = matchedBooks.map((b) => {
    const pageTag =
      typeof b.turnIndex === 'number' ? `[Trang ${b.turnIndex + 1}] ` : '';
    const timeTag = b.eventTimeLabel ? `[${b.eventTimeLabel}] ` : '';
    const witnessTag =
      b.witnesses && b.witnesses.length > 0
        ? ` (Có mặt: [${b.witnesses.join(', ')}]${
            b.absentWitnesses && b.absentWitnesses.length > 0
              ? ` | Vắng mặt / về trước: [${b.absentWitnesses.join(', ')}]`
              : ''
          })`
        : b.absentWitnesses && b.absentWitnesses.length > 0
          ? ` (Vắng mặt / về trước: [${b.absentWitnesses.join(', ')}])`
          : '';
    return `- [${b.keywords.slice(0, 4).join(', ')}] ${pageTag}${timeTag}${b.content}${witnessTag}`;
  });
  return [
    '[AUTO MEMORY BOOKS — HỒ SƠ KÍCH HOẠT TỪ KHÓA TỪ CÁC LƯỢT CŨ]',
    '(Các thẻ dữ kiện về nhân vật phụ, vật phẩm, địa điểm hoặc bí mật khớp với bối cảnh hiện tại; CHỈ nhân vật có tên trong "Có mặt" mới biết sự kiện tương ứng):',
    ...lines,
  ].join('\n');
}

// ============================================================================
// LAYER 3: BROWSER VECTOR RAG (INDEXEDDB + COSINE SIMILARITY + FALLBACK)
// ============================================================================

export interface VectorMemoryRecord {
  id: string;
  sessionKey: string;
  text: string;
  vector: number[];
  witnesses?: string[];
  turnIndex?: number;
  updatedAt: number;
}

export interface VectorMemorySearchHit {
  id: string;
  text: string;
  score: number;
  source: 'vector' | 'keyword';
  witnesses?: string[];
  turnIndex?: number;
}

const VECTOR_RAG_DB_NAME = 'ark_lite_vector_rag_v1';
const VECTOR_RAG_STORE_NAME = 'vectors';
const LONG_TERM_MEMORIES_STORE_NAME = 'longTermMemories';
const VECTOR_RAG_DB_VERSION = 2;
const MAX_VECTORS_PER_SESSION = 1200;
const MAX_LONG_TERM_SHARDS_PER_SESSION = 2000;

const memoryFallbackVectorStore = new Map<string, VectorMemoryRecord>();
const memoryFallbackLongTermStore = new Map<string, LongTermMemoryShard>();

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = a[i];
    const vb = b[i];
    if (!Number.isFinite(va) || !Number.isFinite(vb)) return 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA <= 0 || normB <= 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function keywordOverlapScore(queryText: string, docText: string): number {
  const qTokens = tokenizeKeywords(queryText);
  if (!qTokens.length) return 0;
  const normDoc = ` ${normalizeMemoryTextKey(docText)} `;
  if (normDoc.trim().length < 2) return 0;
  const docTokenSet = new Set(tokenizeKeywords(docText));
  let matched = 0;
  for (const tok of qTokens) {
    if (docTokenSet.has(tok) || normDoc.includes(` ${tok} `)) {
      matched += 1;
    }
  }
  if (!matched) return 0;
  const recall = matched / Math.min(qTokens.length, 8);
  const jaccardBonus =
    docTokenSet.size > 0 ? matched / (qTokens.length + docTokenSet.size - matched) : 0;
  return Math.min(1, recall * 0.78 + jaccardBonus * 0.22);
}

function openVectorRagDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(VECTOR_RAG_DB_NAME, VECTOR_RAG_DB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(VECTOR_RAG_STORE_NAME)) {
            const store = db.createObjectStore(VECTOR_RAG_STORE_NAME, {
              keyPath: 'id',
            });
            store.createIndex('sessionKey', 'sessionKey', { unique: false });
          }
          if (!db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
            const ltStore = db.createObjectStore(LONG_TERM_MEMORIES_STORE_NAME, {
              keyPath: 'id',
            });
            ltStore.createIndex('sessionId', 'sessionId', { unique: false });
            ltStore.createIndex('session_page', ['sessionId', 'pageNumber'], {
              unique: false,
            });
          }
        } catch {
          // Keep upgrade non-fatal and preserve existing stores
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          db.onversionchange = () => {
            try {
              db.close();
            } catch {
              // ignore close errors
            }
          };
        } catch {
          // ignore
        }
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getSessionVectorMemoryRecords(
  sessionKey: string,
): Promise<VectorMemoryRecord[]> {
  const cleanSession = String(sessionKey || '').trim();
  if (!cleanSession) return [];

  const db = await openVectorRagDatabase();
  if (!db) {
    return Array.from(memoryFallbackVectorStore.values()).filter(
      (r) => r.sessionKey === cleanSession,
    );
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VECTOR_RAG_STORE_NAME, 'readonly');
      const store = tx.objectStore(VECTOR_RAG_STORE_NAME);
      const index = store.index('sessionKey');
      const req = index.getAll(cleanSession);
      req.onsuccess = () => {
        const rows = Array.isArray(req.result)
          ? (req.result as VectorMemoryRecord[])
          : [];
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function upsertVectorMemoryRecords(
  records: VectorMemoryRecord[],
): Promise<void> {
  const valid = (records || [])
    .map((r) => {
      if (!r || !r.id || !r.sessionKey || !r.text) return null;
      if (containsBrokenOrPollutedPresetXml(String(r.text))) return null;
      const cleanedText = cleanNarrativePreserveParagraphs(String(r.text));
      if (!cleanedText || cleanedText.trim().length < 12) return null;
      if (
        isTrivialTransactionOrAddressClutter(cleanedText) ||
        isTrivialDailyLifeOrLyricGarbage(cleanedText)
      ) {
        return null;
      }
      return {
        ...r,
        text: cleanedText,
      };
    })
    .filter((r): r is VectorMemoryRecord => Boolean(r));
  if (!valid.length) return;

  for (const rec of valid) {
    memoryFallbackVectorStore.set(rec.id, rec);
  }

  const db = await openVectorRagDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(VECTOR_RAG_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VECTOR_RAG_STORE_NAME);
      for (const rec of valid) {
        store.put(rec);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  // Keep per-session IndexedDB storage generous while preventing unbounded growth
  try {
    const sessionKey = valid[0].sessionKey;
    const allForSession = await getSessionVectorMemoryRecords(sessionKey);
    if (allForSession.length > MAX_VECTORS_PER_SESSION) {
      const sorted = [...allForSession].sort(
        (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
      );
      const toDelete = sorted.slice(MAX_VECTORS_PER_SESSION);
      const tx = db.transaction(VECTOR_RAG_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VECTOR_RAG_STORE_NAME);
      for (const oldRec of toDelete) {
        store.delete(oldRec.id);
        memoryFallbackVectorStore.delete(oldRec.id);
      }
    }
  } catch {
    // ignore cleanup failure
  }
}

export function searchVectorMemoriesLocally(options: {
  records: VectorMemoryRecord[];
  queryVector?: number[] | null;
  queryText: string;
  minCosine?: number;
  topK?: number;
}): VectorMemorySearchHit[] {
  const {
    records,
    queryVector,
    queryText,
    minCosine = 0.62,
    topK = 15,
  } = options;
  if (!records || !records.length) return [];

  const qVec = Array.isArray(queryVector) ? queryVector : [];
  if (qVec.length > 0) {
    const vectorHits: VectorMemorySearchHit[] = [];
    for (const rec of records) {
      if (!Array.isArray(rec.vector) || rec.vector.length !== qVec.length) {
        continue;
      }
      const sim = cosineSimilarity(qVec, rec.vector);
      if (sim >= minCosine) {
        vectorHits.push({
          id: rec.id,
          text: rec.text,
          score: sim,
          source: 'vector',
          witnesses: rec.witnesses,
          turnIndex: rec.turnIndex,
        });
      }
    }
    if (vectorHits.length > 0) {
      return vectorHits.sort((a, b) => b.score - a.score).slice(0, topK);
    }
  }

  // Graceful lightweight TypeScript keyword-overlap fallback when embedContent is unavailable or empty
  const kwHits: VectorMemorySearchHit[] = [];
  for (const rec of records) {
    const score = keywordOverlapScore(queryText, rec.text);
    if (score >= 0.24) {
      kwHits.push({
        id: rec.id,
        text: rec.text,
        score,
        source: 'keyword',
        witnesses: rec.witnesses,
        turnIndex: rec.turnIndex,
      });
    }
  }
  return kwHits.sort((a, b) => b.score - a.score).slice(0, topK);
}

export function buildVectorRagPromptBlock(
  hits: VectorMemorySearchHit[],
  options?: { maxItems?: number; extendedVrMode?: boolean; maxSnippetChars?: number },
): string {
  if (!hits || !hits.length) return '';
  const maxItems = options?.maxItems ?? 15;
  const maxSnippetChars =
    options?.maxSnippetChars ?? (options?.extendedVrMode ? 1600 : 1400);
  const lines = hits.slice(0, maxItems).map((h, idx) => {
    const pageTag =
      typeof h.turnIndex === 'number' ? `[Trang ${h.turnIndex + 1}] ` : '';
    const witnessTag =
      h.witnesses && h.witnesses.length > 0
        ? ` · witnesses: [${h.witnesses.join(', ')}]`
        : '';
    const pct = Math.round(h.score * 100);
    const kind = h.source === 'vector' ? `Ngữ nghĩa ${pct}%` : `Khớp khóa ${pct}%`;
    const intactParagraph = trimCleanMultiline(
      cleanNarrativePreserveParagraphs(h.text),
      maxSnippetChars,
    );
    return `${idx + 1}. (${kind}) ${pageTag}${intactParagraph}${witnessTag}`;
  });
  return [
    `[NGĂN 2 · SỰ KIỆN CỐT TRUYỆN: KÝ ỨC NGỮ NGHĨA ĐƯỢC TRUY XUẤT (BROWSER VECTOR RAG · TOP ${Math.min(maxItems, hits.length)}${options?.extendedVrMode ? ' · VRMMO' : ''})]`,
    '(Các đoạn ký ức hoàn chỉnh liên quan trực tiếp tới hành động/câu hỏi hiện tại):',
    ...lines,
  ].join('\n');
}

// ============================================================================
// TIER 1 & 2: WORKING SCRATCHPAD & HIERARCHICAL ROLLING JOURNAL (5 -> 25 PAGES)
// ============================================================================

export const WORKING_SCRATCHPAD_MAX_NPCS = 16;
export const WORKING_SCRATCHPAD_MAX_ITEMS = 10;
export const WORKING_SCRATCHPAD_MAX_PROMISES = 10;
export const MAX_SCRATCHPAD_SNAPSHOT_PAGES = 120;
export const MICRO_JOURNAL_BATCH_PAGES = 5;
export const MANUAL_BACKFILL_BATCH_PAGES = 10;
export const MACRO_JOURNAL_MERGE_BATCH = 5; // 5 micro batches = 25 pages / chapter
export const MAX_JOURNAL_PROMPT_CHARS = 64000; // Generous budget preserving full 25-page chapters & complete long micro journal entries across all worlds

export function createEmptyWorkingScratchpad(
  lastTurnNumber = 0,
): WorkingScratchpadState {
  return {
    currentTimeAndLocation: '',
    mcLocationAndStatus: '',
    immediateGoal: '',
    presentNpcs: [],
    absentNpcs: [],
    activeItems: [],
    activePromises: [],
    lastTurnNumber: Math.max(0, Math.floor(lastTurnNumber || 0)),
    updatedAt: 0,
  };
}

function sanitizeScratchpadShortList(
  raw: unknown,
  maxItems: number,
  maxChars = 110,
): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const clean = trimClean(String(item || ''), maxChars);
    if (clean.length < 2) continue;
    const key = normalizeMemoryTextKey(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

const VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS = new Set([
  // Exact user-specified Vietnamese pronouns & titles
  'ngai',
  'ta',
  'nguoi',
  'han',
  'nang',
  'chang',
  'thiep',
  'lao',
  'ga',
  'a',
  'ten',
  'ke',
  'be ha',
  'nu hoang',
  'thuyen truong',
  'do doc',
  'phu quan',
  'ba xa',
  'qua than',
  'than qua',
  // Close standalone pronouns, honorifics & generic role titles
  'ngai ay',
  'han ta',
  'nang ta',
  'chang ta',
  'ga ta',
  'a ta',
  'lao ta',
  'lao gia',
  'lao ba',
  'lao nhan',
  'ong lao',
  'ba lao',
  'ten nay',
  'ten do',
  'ten kia',
  'ke nay',
  'ke do',
  'ke kia',
  'ke dich',
  'dich nhan',
  'ke la',
  'nguoi la',
  'chung ta',
  'chung toi',
  'cac nguoi',
  'bon ho',
  'bon chung',
  'bon han',
  'dam nguoi',
  'ca bang',
  'tat ca',
  'pho thuyen truong',
  'pho do doc',
  'thuy su do doc',
  'duc vua',
  'nha vua',
  'vua',
  'quoc vuong',
  'hoang de',
  'hoang hau',
  'hoang tu',
  'cong chua',
  'thai tu',
  'vuong gia',
  'dai nhan',
  'chu nhan',
  'ong xa',
  'vo yeu',
  'chong yeu',
  'tram',
  'bon toa',
  'bon vuong',
  'bon cung',
  'tai ha',
  'cac ha',
  'vi nay',
  'vi kia',
  'vi ay',
  'su phu',
  'su huynh',
  'su ty',
  'su de',
  'su muoi',
  'tien boi',
  'hau boi',
  'truong lao',
  'tong chu',
  'bang chu',
  'gia chu',
  'mon chu',
  'thanh chu',
  'quan gia',
  'chuong quy',
  'bac si',
  'hoa tieu',
  'kiem si',
  'dau bep',
  'xa thu',
  'nhac cong',
  'tho dong tau',
  'lai tau',
  'hai tac',
  'hai quan',
  'tuong quan',
  'dai tuong',
  'nguyen soai',
  'thu linh',
  'thuy thu',
  'thuyen vien',
  'dong doi',
  'linh gac',
  'thi ve',
  'ho ve',
  'thieu gia',
  'tieu thu',
  'cong tu',
  'co nuong',
  'thieu nien',
  'thieu nu',
  'co gai',
  'chang trai',
  'nguoi dan ong',
  'nguoi phu nu',
]);

const GENERIC_NON_NPC_KEYS = new Set([
  ...VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS,
  'main',
  'mc',
  'nvc',
  'nhan vat chinh',
  'nguoi choi',
  'player',
  'toi',
  'minh',
  'co',
  'anh',
  'chi',
  'em',
  'ong',
  'ba',
  'cau',
  'y',
  'no',
  'ho',
  'ca nhom',
  'moi nguoi',
  'khong co',
  'khong ro',
  'chua ro',
  'chua ghi nhan',
  'tinh hinh hien tai',
  'hinh hien tai',
  'trang thai hien tai',
  'tinh trang hien tai',
  'hau dai',
  'thong so',
  'none',
  'null',
  'unknown',
]);

const NON_NPC_SINGLE_WORDS = new Set([
  'ngai', 'ta', 'nguoi', 'han', 'nang', 'chang', 'thiep', 'lao', 'ga', 'a', 'ten', 'ke',
  'bien', 'troi', 'dem', 'sang', 'chieu', 'trua', 'toi', 'gio', 'mua',
  'tau', 'thuyen', 'dao', 'phong', 'cua', 'ban', 'ghe', 'duong', 'nha', 'rung',
  'nui', 'song', 'kiem', 'sung', 'tien', 'vang', 'ruou', 'tra', 'nuoc',
  'lua', 'khoi', 'may', 'suong', 'anh', 'mat', 'tay', 'chan', 'dau', 'long',
  'tim', 'mau', 'hoi', 'tieng', 'am', 'mui', 'vi', 'sac', 'canh', 'vat',
  'chuyen', 'viec', 'luc', 'khi', 'sau', 'truoc', 'giua', 'ben', 'trong', 'ngoai',
  'tren', 'duoi', 'tat', 'moi', 'ca', 'chi', 'van', 'deu', 'cung', 'dang', 'vua',
  'sap', 'lai', 'thay', 'nghe', 'nhin', 'bong', 'chot', 'bat', 'ngay', 'lap', 'tuc',
  'nhung', 'tuy', 'neu', 'boi', 'vi', 'cho', 'de', 'voi', 'cua', 'tai', 'tu', 'den',
  'qua', 'ra', 'vao', 'len', 'xuong', 'di', 've', 'con', 'khong', 'chua', 'da', 'se',
  'dam', 'bon', 'nhom', 'doi', 'bang', 'phe', 'quan', 'linh',
  'trang', 'chuong', 'luot', 'the', 'gioi', 'tang', 'game', 'he', 'thong', 'nhiem',
  'hoang', 'cung', 'dien', 'quang', 'truong', 'vuong', 'quoc', 'hai', 'bo',
  'chinh', 'phu', 'tan', 'dai', 'sanh', 'boong', 'cang', 'thanh', 'lang',
  'tong', 'mon', 'phai', 'hoi', 'toc', 'gia', 'haki', 'beli', 'berry', 'berries',
  'sunny', 'thousand', 'merry', 'grand', 'line', 'new', 'world', 'red', 'blue',
  'super', 'yohohoho', 'shishishi', 'zehahaha', 'gurarara', 'worororo', 'mamamama',
  'dereshishi', 'fufufu', 'kishishishi', 'hahaha', 'hehehe', 'hihi', 'haha',
  // Common Vietnamese interjections, adjectives, nouns & non-person One Piece/fantasy terms
  'oi', 'um', 'cha', 'khoan', 'nay', 'nao', 'thoi', 'vang', 'dung', 'sai', 'hay',
  'mau', 'nhanh', 'cuu', 'tuyet', 'that', 'sao', 'gi', 'day', 'nua', 'roi', 'xong',
  'chao', 'tam', 'cam', 'xin', 'vui', 'buon', 'khoe', 'giong', 'khuon', 'co', 'suc',
  'khoanh', 'khac', 'su', 'niem', 'noi', 'mot', 'chin', 'muoi', 'tram', 'nghin',
  'ngan', 'trieu', 'ty', 'chuc', 'vai', 'nhieu', 'it', 'het', 'xem', 'biet', 'hieu',
  'nghi', 'tin', 'yeu', 'ghet', 'so', 'lo', 'giu', 'quen', 'nho', 'xanh', 'hong',
  'nau', 'xam', 'bac', 'sat', 'thep', 'go', 'giay', 'ao', 'mu', 'non', 'dep', 'nhan',
  'vong', 'tui', 'hop', 'ruong', 'chia', 'khoa', 'sach', 'thu', 'tranh', 'nen',
  'giuong', 'gac', 'san', 'vuon', 'cong', 'tuong', 'cot', 'cau', 'bai', 'vinh',
  'vuc', 'hang', 'dong', 'thac', 'suoi', 'dat', 'cat', 'bui', 'bun', 'tuyet', 'sam',
  'set', 'chop', 'bao', 'cola', 'poneglyph', 'poseidon', 'pluton', 'uranus', 'ryugu',
  'gyoncorde', 'sabaody', 'marineford', 'alabasta', 'dressrosa', 'wano', 'skypiea',
  'elbaf', 'water', 'enies', 'lobby', 'impel', 'down', 'mary', 'geoise', 'punk',
  'hazard', 'logia', 'paramecia', 'zoan', 'gomu', 'mero', 'ope', 'gura', 'yami',
  'pika', 'magu', 'hie', 'mera', 'soru', 'geppo', 'tekkai', 'shigan', 'rankyaku',
  'vivre', 'card', 'log', 'pose', 'eternal', 'mushi', 'buster', 'call',
]);

const NON_NPC_GROUP_OR_PLACE_RE =
  /^(?:tình\s*hình\s*hiện\s*tại|hình\s*hiện\s*tại|trạng\s*thái\s*hiện\s*tại|tình\s*trạng\s*hiện\s*tại|băng|đảo|quần\s*đảo|vương\s*quốc|vương\s*đô|kinh\s*đô|thủ\s*đô|đế\s*quốc|liên\s*bang|hải\s*quân|chính\s*phủ|thế\s*giới|tân\s*thế\s*giới|đại\s*hải\s*trình|hồng\s*thổ|hoàng\s*cung|long\s*cung|cung\s*điện|đại\s*sảnh|quảng\s*trường|rừng\s*hải\s*dương|con\s*tàu|chiếc\s*tàu|boong\s*tàu|chiến\s*hạm|thuyền\s*chiến|tổng\s*bộ|thánh\s*địa|tông\s*môn|bang\s*hội|công\s*hội|hiệp\s*hội|tổ\s*đội|nhóm|gia\s*tộc|bộ\s*tộc|tộc|làng|thành\s*phố|thành\s*trì|khu\s*vực|phòng|căn\s*phòng|quán|tửu\s*lâu|khách\s*điếm|nhà\s*hàng|bến\s*cảng|biển|đông\s*hải|tây\s*hải|nam\s*hải|bắc\s*hải|đại\s*dương|trái\s*ác\s*quỷ|mũ\s*rơm|thất\s*vũ\s*hải|tứ\s*hoàng|ngũ\s*lão\s*tinh|thiên\s*long\s*nhân|quân\s*cách\s*mạng|haki|lục\s*thức|hải\s*lâu\s*thạch|vũ\s*khí\s*cổ\s*đại|hệ\s*(?:logia|paramecia|zoan|thống)|bảng\s*(?:trạng\s*thái|thông\s*số|xếp\s*hạng)|hậu\s*đài|nhiệm\s*vụ|kỹ\s*năng|công\s*pháp|pháp\s*bảo|đan\s*dược|linh\s*thạch|ngân\s*lượng|phó\s*bản|bí\s*cảnh|cảnh\s*giới|khởi\s*điểm|cắt\s*cảnh|chuyển\s*cảnh|vĩ\s*thanh|ngoại\s*cảnh|tuyến\s*npc|cửu\s*xà|amazon\s*lily|thousand\s*sunny|going\s*merry|grand\s*line|red\s*line|mary\s*geoise|enies\s*lobby|impel\s*down|punk\s*hazard|whole\s*cake|laugh\s*tale|den\s*den\s*mushi|vivre\s*card|log\s*pose|eternal\s*pose|gomu\s*gomu|mero\s*mero|ope\s*ope|gura\s*gura|yami\s*yami|pika\s*pika|magu\s*magu|hie\s*hie|mera\s*mera|coup\s*de)\b/iu;

const NON_NPC_PLACE_OR_THING_SUFFIX_RE =
  /\s+(?:đảo|quốc|thành|làng|cung|điện|sảnh|cảng|biển|rừng|núi|sông|hồ|tháp|lâu|quán|phòng|đoàn|băng|hội|tông|môn|phái|tộc|quân|phủ|đài|viện|đường|phố|quận|huyện|tỉnh|châu|lục|cảnh|giới|trình|tàu|thuyền|kiếm|đao|thương|súng|trượng|giáp|đan|thạch|thẻ|bài|kinh|quyết|chưởng|quyền|trận|thức|pháp|quỷ|haki)$/iu;

const NPC_HONORIFIC_TITLE_PREFIX_RE =
  /^(?:đức\s+vua|nhà\s+vua|vua|quốc\s+vương|bệ\s+hạ|nữ\s+hoàng|hoàng\s+đế|hoàng\s+hậu|hoàng\s+tử|công\s+chúa|thuyền\s+trưởng|phó\s+thuyền\s+trưởng|bác\s+sĩ|hoa\s+tiêu|kiếm\s+sĩ|đầu\s+bếp|xạ\s+thủ|thợ\s+đóng\s+tàu|nhạc\s+công|lái\s+tàu|đô\s+đốc|phó\s+đô\s+đốc|thủy\s+sư\s+đô\s+đốc|đại\s+tướng|tướng\s+quân|trưởng\s+lão|tông\s+chủ|bang\s+chủ|sư\s+phụ|sư\s+huynh|sư\s+tỷ|tiền\s+bối|phu\s+quân|bà\s+xã|ngài|tên|kẻ|gã|ả|lão|chàng|nàng|hắn|thằng|đứa|nhóc|ông|bà|anh|chị|cô|cậu|chú|bác)\s+/iu;

const MVU_META_MAP_KEYS = new Set([
  'count', 'total', 'summary', 'updatedat', 'note', 'notes', 'status', 'active',
  'label', 'title', 'description', 'version', 'id', 'type', 'max', 'min', 'current',
]);

function isCleanNameString(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const t = raw.replace(/\s+/g, ' ').trim();
  if (t.length < 2 || t.length > 52) return false;
  if (/^\d+$/.test(t)) return false;
  const k = normalizeMemoryTextKey(t);
  if (!k || k.length < 2) return false;
  if (GENERIC_NON_NPC_KEYS.has(k) || MVU_META_MAP_KEYS.has(k.replace(/\s+/g, ''))) {
    return false;
  }
  return true;
}

/**
 * Extracts the Main Character's name from `mvu_state` across supported world schemas (English & Vietnamese keys).
 */
export function extractMcNameFromMvuState(mvuState: unknown): string {
  if (!mvuState || typeof mvuState !== 'object') return '';
  const root = mvuState as Record<string, unknown>;
  const containers: Array<Record<string, unknown>> = [root];

  const prioritySubKeys = new Set([
    'player',
    'mc',
    'character',
    'protagonist',
    'hero',
    'vitals',
    'profile',
    'info',
    'status',
    'characterprofile',
    'characterinfo',
    'mcprofile',
    'playerstatus',
    'nhanvat',
    'nhanvatchinh',
    'hoso',
    'thongtin',
    'thongtinnhanvat',
    'trangthai',
    'banthan',
    'eidolonvrmmo',
    'realworldsim',
    'differentlife',
    'xianxia',
    'apocalypse',
    'kairostudio',
    'qidian',
    'onepiece',
    'worldstate',
  ]);
  const nonMcSubKeyRe =
    /^(?:companions?|party|crew|crewmembers?|dongdoi|npcs?|npclist|relationships?|quanhe|affection|haocam|harem|allies|friends?|enemies|factions?|quests?|inventory|items?|skills?|world|map|locations?)$/i;

  for (const [k, v] of Object.entries(root)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const compact = normalizeMemoryTextKey(k).replace(/\s+/g, '');
    if (prioritySubKeys.has(compact)) {
      containers.push(v as Record<string, unknown>);
    }
  }
  // Secondary scan of other top-level nested objects (excluding NPC/companion/inventory boxes)
  for (const [k, v] of Object.entries(root)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const compact = normalizeMemoryTextKey(k).replace(/\s+/g, '');
    if (prioritySubKeys.has(compact) || nonMcSubKeyRe.test(compact)) continue;
    containers.push(v as Record<string, unknown>);
  }

  const nameKeySet = new Set([
    'mcname',
    'playername',
    'protagonistname',
    'charactername',
    'tennhanvat',
    'tennhanvatchinh',
    'hoten',
    'tenmc',
    'tennguoichoi',
    'name',
    'ten',
    'ign',
  ]);
  for (const box of containers) {
    for (const [k, val] of Object.entries(box)) {
      const compactKey = normalizeMemoryTextKey(k).replace(/\s+/g, '');
      if (!nameKeySet.has(compactKey)) continue;
      if (isCleanNameString(val)) {
        return val.trim();
      }
    }
  }
  return '';
}

/**
 * Extracts ALL Main Character name variants / aliases (real name, IGN, nickname, penName, stageName, etc.)
 * from `mvu_state` so hashtag generation never duplicates MC variants (e.g. "Wavy (Trần Thiện)", "Trần Thiện", "Wabyss").
 */
export function extractAllMcAliasesFromMvuState(mvuState: unknown): string[] {
  if (!mvuState || typeof mvuState !== 'object') return [];
  const root = mvuState as Record<string, unknown>;
  const containers: Array<Record<string, unknown>> = [root];

  const prioritySubKeys = new Set([
    'player',
    'mc',
    'character',
    'protagonist',
    'hero',
    'vitals',
    'profile',
    'info',
    'status',
    'characterprofile',
    'characterinfo',
    'mcprofile',
    'playerstatus',
    'nhanvat',
    'nhanvatchinh',
    'hoso',
    'thongtin',
    'thongtinnhanvat',
    'trangthai',
    'banthan',
    'eidolonvrmmo',
    'realworldsim',
    'differentlife',
    'xianxia',
    'apocalypse',
    'kairostudio',
    'qidian',
    'onepiece',
    'worldstate',
  ]);
  const nonMcSubKeyRe =
    /^(?:companions?|party|crew|crewmembers?|dongdoi|npcs?|npclist|relationships?|quanhe|affection|haocam|harem|allies|friends?|enemies|factions?|quests?|inventory|items?|skills?|world|map|locations?)$/i;

  for (const [k, v] of Object.entries(root)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const compact = normalizeMemoryTextKey(k).replace(/\s+/g, '');
    if (prioritySubKeys.has(compact)) {
      containers.push(v as Record<string, unknown>);
    }
  }
  for (const [k, v] of Object.entries(root)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const compact = normalizeMemoryTextKey(k).replace(/\s+/g, '');
    if (prioritySubKeys.has(compact) || nonMcSubKeyRe.test(compact)) continue;
    containers.push(v as Record<string, unknown>);
  }

  const aliasKeySet = new Set([
    'mcname',
    'playername',
    'protagonistname',
    'charactername',
    'tennhanvat',
    'tennhanvatchinh',
    'hoten',
    'tenmc',
    'tennguoichoi',
    'name',
    'ten',
    'ign',
    'ingamename',
    'gamename',
    'realname',
    'tenthat',
    'tentronggame',
    'alias',
    'nickname',
    'bietdanh',
    'nghedanh',
    'butdanh',
    'stagename',
    'penname',
    'daohieu',
    'accountname',
    'username',
  ]);

  const results: string[] = [];
  const seen = new Set<string>();
  const addAlias = (raw: string) => {
    for (const v of expandParenthesizedNameVariants(raw)) {
      const clean = v.replace(/\s+/g, ' ').trim();
      if (!isCleanNameString(clean)) continue;
      const nk = normalizeMemoryTextKey(clean);
      if (!nk || seen.has(nk)) continue;
      seen.add(nk);
      results.push(clean);
    }
  };

  for (const box of containers) {
    for (const [k, val] of Object.entries(box)) {
      const compactKey = normalizeMemoryTextKey(k).replace(/\s+/g, '');
      if (!aliasKeySet.has(compactKey)) continue;
      if (typeof val === 'string' && val.trim()) {
        addAlias(val);
      } else if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === 'string' && item.trim()) addAlias(item);
        }
      }
    }
  }
  return results;
}

function collectNamesFromUnknownCollection(raw: unknown, out: string[]): void {
  if (!raw) return;
  if (typeof raw === 'string') {
    for (const part of raw.split(/[,;•|/\n]+/)) {
      const clean = part.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (isCleanNameString(clean)) out.push(clean);
    }
    return;
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') {
        const clean = item.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
        if (isCleanNameString(clean)) out.push(clean);
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        for (const k of ['name', 'ten', 'characterName', 'npcName', 'title', 'label']) {
          if (isCleanNameString(obj[k])) {
            out.push(String(obj[k]).trim());
            break;
          }
        }
      }
    }
    return;
  }
  if (typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const compactKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (MVU_META_MAP_KEYS.has(compactKey)) continue;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const obj = v as Record<string, unknown>;
        const explicitName = obj.name ?? obj.ten ?? obj.characterName ?? obj.npcName;
        if (isCleanNameString(explicitName)) {
          out.push(String(explicitName).trim());
          continue;
        }
      }
      const cleanKey = k.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (isCleanNameString(cleanKey)) {
        out.push(cleanKey);
      }
    }
  }
}

/**
 * Extracts companion / crew / NPC / relationship names from `mvu_state`.
 */
export function extractNpcNamesFromMvuState(mvuState: unknown): string[] {
  if (!mvuState || typeof mvuState !== 'object') return [];
  const root = mvuState as Record<string, unknown>;
  const containers: Array<Record<string, unknown>> = [root];
  for (const val of Object.values(root)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      containers.push(val as Record<string, unknown>);
    }
  }
  const npcFieldRe =
    /^(?:companions?|party|crew|crewmembers?|dongdoi|npcs?|npclist|relationships?|quanhe|affection|haocam|harem|allies|friends?|characters?|team|guildmembers?|bonds?|social|contacts?|members?|nakama|thuyenvien|bandonghanh|danhsachnpc|nhanvat)$/i;
  const collected: string[] = [];
  for (const box of containers) {
    for (const [key, val] of Object.entries(box)) {
      const compact = key.replace(/[^a-zA-Z0-9]/g, '');
      if (npcFieldRe.test(compact)) {
        collectNamesFromUnknownCollection(val, collected);
      }
    }
  }
  return sanitizeEntityList(collected, 48);
}

/**
 * Extracts inventory / equipment / weapon / treasure item names from `mvu_state`.
 */
export function extractInventoryItemNamesFromMvuState(mvuState: unknown): string[] {
  if (!mvuState || typeof mvuState !== 'object') return [];
  const root = mvuState as Record<string, unknown>;
  const containers: Array<Record<string, unknown>> = [root];
  for (const val of Object.values(root)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      containers.push(val as Record<string, unknown>);
    }
  }
  const itemFieldRe =
    /^(?:inventory|items?|equipment|trangbi|vatpham|weapons?|vukhi|bag|tuido|artifacts?|phapbao|treasures?|bauvat|devilfruit|traiacquy|accessories|gear|loot|storage|khodo|consumables|potions|danduoc|tools|relics|cards)$/i;
  const collected: string[] = [];
  for (const box of containers) {
    for (const [key, val] of Object.entries(box)) {
      const compact = key.replace(/[^a-zA-Z0-9]/g, '');
      if (itemFieldRe.test(compact)) {
        collectNamesFromUnknownCollection(val, collected);
      }
    }
  }
  return sanitizeScratchpadItemList(collected, { maxItems: 48 });
}

function buildMcExclusionKeySet(options?: {
  mcName?: string;
  mvuState?: unknown;
  extraAliases?: string[];
}): Set<string> {
  const keys = new Set<string>(GENERIC_NON_NPC_KEYS);
  const rawNames = [
    options?.mcName || '',
    extractMcNameFromMvuState(options?.mvuState),
    ...(options?.extraAliases || []),
  ];
  for (const raw of rawNames) {
    const clean = String(raw || '').replace(/\([^)]*\)/g, '').trim();
    if (!clean) continue;
    const norm = normalizeMemoryTextKey(clean);
    if (norm) keys.add(norm);
    const charKey = normalizeCharacterKey(clean);
    if (charKey) keys.add(charKey);
  }
  return keys;
}

/**
 * Filters a candidate NPC list to strictly exclude the Main Character (MC) and generic labels.
 */
export function filterScratchpadPresentNpcs(
  rawNpcs: unknown,
  options?: {
    mcName?: string;
    mvuState?: unknown;
    extraAliases?: string[];
    maxItems?: number;
  },
): string[] {
  if (!Array.isArray(rawNpcs)) return [];
  const mcKeys = buildMcExclusionKeySet(options);
  const maxItems = options?.maxItems ?? WORKING_SCRATCHPAD_MAX_NPCS;
  const prelim: Array<{ name: string; norm: string; charKey: string; tokens: string[] }> = [];
  const seen = new Set<string>();
  for (const item of rawNpcs) {
    const rawItemStr = String(item || '');
    if (/[\r\n,!?]/.test(rawItemStr)) continue;
    let clean = trimClean(
      rawItemStr
        .replace(/^[-•*]\s*/, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/[*_`]+/g, '')
        .trim(),
      72,
    );
    if (clean.length < 2) continue;
    if (isGarbageOrFakeNpcName(clean)) continue;
    const rawNorm = normalizeMemoryTextKey(clean);
    const rawCharKey = normalizeCharacterKey(clean);
    if (!rawNorm || !rawCharKey) continue;
    // Block standalone pronouns & titles BEFORE stripping honorific prefixes (e.g. "Bà Xã", "Nữ Hoàng", "Bệ Hạ", "Ngài")
    if (mcKeys.has(rawNorm) || mcKeys.has(rawCharKey)) continue;
    if (NON_NPC_GROUP_OR_PLACE_RE.test(clean)) continue;

    const strippedTitle = clean.replace(NPC_HONORIFIC_TITLE_PREFIX_RE, '').trim();
    if (strippedTitle.length >= 2 && /^\p{Lu}/u.test(strippedTitle)) {
      clean = strippedTitle;
    }
    if (isGarbageOrFakeNpcName(clean)) continue;
    const norm = normalizeMemoryTextKey(clean);
    const charKey = normalizeCharacterKey(clean);
    if (!norm || !charKey) continue;
    if (mcKeys.has(norm) || mcKeys.has(charKey)) continue;
    if (NON_NPC_GROUP_OR_PLACE_RE.test(clean)) continue;
    const tokens = norm.split(' ').filter(Boolean);
    if (tokens.length === 1 && NON_NPC_SINGLE_WORDS.has(tokens[0])) continue;
    if (
      tokens.length >= 2 &&
      tokens.every(
        (t) =>
          NON_NPC_SINGLE_WORDS.has(t) ||
          COMMON_CAPITALIZED_STARTERS.has(t) ||
          STOP_WORDS.has(t) ||
          VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(t),
      )
    ) {
      continue;
    }
    if (seen.has(norm) || seen.has(charKey)) continue;
    seen.add(norm);
    seen.add(charKey);
    prelim.push({ name: clean, norm, charKey, tokens });
  }

  // Deduplicate single-word short aliases when a multi-word full name containing that exact token exists
  // (e.g. keep "Nico Robin" instead of emitting both "Nico Robin" and "Robin", while never collapsing "Jin" with "Jinbe")
  const multiWordTokenSets = prelim
    .filter((p) => p.tokens.length >= 2)
    .map((p) => new Set(p.tokens));

  const out: string[] = [];
  for (const entry of prelim) {
    if (
      entry.tokens.length === 1 &&
      multiWordTokenSets.some((tokSet) => tokSet.has(entry.tokens[0]))
    ) {
      continue;
    }
    out.push(entry.name);
    if (out.length >= maxItems) break;
  }
  return out;
}

const SCRATCHPAD_ITEM_NOISE_RE =
  /^(?:mang\s+(?:ra|theo|lại|vào|đi|đến|tới)|bật\s+(?:dậy|cười|khóc|lên|ra|người|lùi|mở)|cầm\s+(?:một\s+)?(?:chén|ly|cốc|tách|bát|đĩa|miếng|bàn\s*tay|tay)|nắm\s+(?:chặt|lấy|tay|bàn\s*tay)|rút\s+(?:lui|về|ra\s*khỏi|tay|chân)|mở\s+(?:miệng|mắt|cửa|rộng|lời|đầu)|đóng\s+(?:cửa|mắt)|đeo\s+(?:bám|đuổi)|nhận\s+(?:ra|thấy|xét|định|lời|biết)|sử\s*dụng\s+(?:sức|lực|giọng|ánh\s*mắt)|trao\s+(?:đổi\s+(?:ánh\s*mắt|vài\s*câu|lời)|ánh\s*nhìn)|không\s+có(?:\s+biến\s+động)?|chưa\s+có|trống|none|null|n\/a)\b/iu;

const SCRATCHPAD_ITEM_BANNED_BODY_OR_FOOD_RE =
  /\b(?:chén\s*rượu|ly\s*rượu|cốc\s*rượu|tách\s*trà|chén\s*trà|cốc\s*nước|ly\s*nước|bát\s*cơm|đĩa\s*thức\s*ăn|miếng\s*thịt|sự\s*nghiêm\s*túc|sự\s*bình\s*tĩnh|sự\s*im\s*lặng|sự\s*chú\s*ý|hơi\s*thở|ánh\s*mắt|ánh\s*nhìn|nụ\s*cười|vẻ\s*mặt|giọng\s*nói|bước\s*chân|bàn\s*tay|cánh\s*tay|đôi\s*mắt|tâm\s*trạng|cảm\s*giác|suy\s*nghĩ|bầu\s*không\s*khí|câu\s*hỏi|lời\s*nói|một\s*hơi|một\s*chút|không\s*có\s*biến\s*động)\b/iu;

const SCRATCHPAD_BARE_VERB_PREFIX_RE =
  /^(?:mang|bật|cầm|nắm|rút|mở|đóng|đeo|tháo|cất|nhận|trao|tặng|đưa|lấy|đứng|ngồi|bước|nhìn|nghe|nói|cười|hỏi|đáp|quay|chạy|nhảy)\s+(?:ra|vào|lên|xuống|dậy|theo|lại|đi|tới|về|lấy|chặt|một)\s*$/iu;

export function isValidScratchpadItemCandidate(raw: string): boolean {
  const clean = cleanJournalSummaryArtifactText(String(raw || ''))
    .replace(/^[-•*]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length < 2 || clean.length > 96) return false;
  if (SCRATCHPAD_ITEM_NOISE_RE.test(clean)) return false;
  if (SCRATCHPAD_ITEM_BANNED_BODY_OR_FOOD_RE.test(clean)) return false;
  if (SCRATCHPAD_BARE_VERB_PREFIX_RE.test(clean)) return false;
  // Reject dialogue fragments or rhetorical questions accidentally captured inside quotes
  if (/[?!]/.test(clean) && clean.length > 24) return false;
  const norm = normalizeMemoryTextKey(clean);
  if (!norm || norm.length < 2) return false;
  const tokens = norm.split(' ').filter(Boolean);
  if (!tokens.length) return false;
  if (tokens.every((t) => STOP_WORDS.has(t) || COMMON_CAPITALIZED_STARTERS.has(t))) {
    return false;
  }
  return true;
}

export function sanitizeScratchpadItemList(
  raw: unknown,
  options?: { maxItems?: number },
): string[] {
  if (!Array.isArray(raw)) return [];
  const maxItems = options?.maxItems ?? WORKING_SCRATCHPAD_MAX_ITEMS;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const clean = trimClean(
      cleanJournalSummaryArtifactText(String(item || ''))
        .replace(/^[-•*]\s*/, '')
        .trim(),
      96,
    );
    if (!isValidScratchpadItemCandidate(clean)) continue;
    const key = normalizeMemoryTextKey(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeWorkingScratchpad(
  raw?: Partial<WorkingScratchpadState> | null,
  options?: { mcName?: string },
): WorkingScratchpadState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyWorkingScratchpad(0);
  }
  const currentTimeAndLocation = trimClean(
    cleanJournalSummaryArtifactText(String(raw.currentTimeAndLocation || '')),
    180,
  );
  const mcLocationAndStatus = trimClean(
    cleanJournalSummaryArtifactText(String(raw.mcLocationAndStatus || '')),
    240,
  );
  const vrLayer = trimClean(
    cleanJournalSummaryArtifactText(String(raw.vrLayer || '')),
    480,
  );
  const irlLayer = trimClean(
    cleanJournalSummaryArtifactText(String(raw.irlLayer || '')),
    480,
  );
  const immediateGoal = trimClean(
    cleanJournalSummaryArtifactText(String(raw.immediateGoal || '')),
    240,
  );
  const presentNpcs = filterScratchpadPresentNpcs(raw.presentNpcs, {
    mcName: options?.mcName,
    maxItems: WORKING_SCRATCHPAD_MAX_NPCS,
  });
  const presentKeySet = new Set(presentNpcs.map((n) => normalizeCharacterKey(n)));
  const absentNpcs = filterScratchpadPresentNpcs(raw.absentNpcs, {
    mcName: options?.mcName,
    maxItems: WORKING_SCRATCHPAD_MAX_NPCS,
  }).filter((n) => !presentKeySet.has(normalizeCharacterKey(n)));
  const activeItems = sanitizeScratchpadItemList(raw.activeItems, {
    maxItems: WORKING_SCRATCHPAD_MAX_ITEMS,
  });
  const activePromises = sanitizeScratchpadShortList(
    raw.activePromises,
    WORKING_SCRATCHPAD_MAX_PROMISES,
    150,
  );
  const lastTurnNumber =
    typeof raw.lastTurnNumber === 'number' && Number.isFinite(raw.lastTurnNumber)
      ? Math.max(0, Math.floor(raw.lastTurnNumber))
      : 0;
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : 0;
  return {
    ...(currentTimeAndLocation ? { currentTimeAndLocation } : {}),
    mcLocationAndStatus,
    ...(vrLayer ? { vrLayer } : {}),
    ...(irlLayer ? { irlLayer } : {}),
    immediateGoal,
    presentNpcs,
    ...(absentNpcs.length ? { absentNpcs } : {}),
    activeItems,
    activePromises,
    lastTurnNumber,
    updatedAt,
  };
}

export function hasWorkingScratchpadContent(
  pad?: Partial<WorkingScratchpadState> | null,
): boolean {
  if (!pad) return false;
  return Boolean(
    (pad.currentTimeAndLocation && pad.currentTimeAndLocation.trim().length > 0) ||
      (pad.mcLocationAndStatus && pad.mcLocationAndStatus.trim().length > 0) ||
      (pad.vrLayer && pad.vrLayer.trim().length > 0) ||
      (pad.irlLayer && pad.irlLayer.trim().length > 0) ||
      (pad.immediateGoal && pad.immediateGoal.trim().length > 0) ||
      (pad.presentNpcs && pad.presentNpcs.length > 0) ||
      (pad.absentNpcs && pad.absentNpcs.length > 0) ||
      (pad.activeItems && pad.activeItems.length > 0) ||
      (pad.activePromises && pad.activePromises.length > 0),
  );
}

export function sanitizeWorkingScratchpadByPage(
  raw: unknown,
  options?: { mcName?: string },
): Record<number, WorkingScratchpadState> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .map(([k, v]) => {
      const pageNum = Math.floor(Number(k));
      if (!Number.isFinite(pageNum) || pageNum < 1) return null;
      if (!v || typeof v !== 'object') return null;
      const cleanPad = sanitizeWorkingScratchpad(
        {
          ...(v as Partial<WorkingScratchpadState>),
          lastTurnNumber: pageNum,
        },
        options,
      );
      return [pageNum, cleanPad] as const;
    })
    .filter((pair): pair is readonly [number, WorkingScratchpadState] =>
      Boolean(pair),
    )
    .sort((a, b) => a[0] - b[0]);

  const trimmed =
    entries.length > MAX_SCRATCHPAD_SNAPSHOT_PAGES
      ? entries.slice(-MAX_SCRATCHPAD_SNAPSHOT_PAGES)
      : entries;
  const out: Record<number, WorkingScratchpadState> = {};
  for (const [pageNum, pad] of trimmed) {
    out[pageNum] = pad;
  }
  return out;
}

const PURE_MVU_JOURNAL_BULLET_RE =
  /^\s*(?:Trang\s*\d+\s*[—–\-:]\s*)?(?:Chỉ\s*số|Thông\s*số|Trạng\s*thái\s*chỉ\s*số|Phần\s*thưởng\s*nhận\s*được|Biến\s*động\s*(?:chỉ\s*số|tài\s*sản|tiền\s*tệ|độ\s*bền))\s*[:：]/iu;

function isPureMvuStatJournalBullet(raw: string): boolean {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return true;
  if (isMvuHudOrStatLine(clean)) return true;
  if (PURE_MVU_JOURNAL_BULLET_RE.test(clean) && !DIALOGUE_QUOTE_RE.test(clean)) {
    return true;
  }
  // Strip bullets that are solely stat/HP/MP/EXP/durability/currency listings with no story/dialogue
  if (
    !DIALOGUE_QUOTE_RE.test(clean) &&
    clean.length < 320 &&
    MVU_INLINE_MULTI_STAT_LINE_RE.test(clean) &&
    !/\b(?:nói|hỏi|đáp|hứa|cam\s*kết|tiết\s*lộ|bí\s*mật|quyết\s*định|kế\s*hoạch|phát\s*hiện|chiến\s*đấu|đánh\s*bại)\b/iu.test(
      clean,
    )
  ) {
    return true;
  }
  return false;
}

export function sanitizeMicroJournalEntry(
  raw: Partial<MicroJournalEntry> | null | undefined,
  fallbackIdx = 0,
): MicroJournalEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const fromPage =
    typeof raw.fromPage === 'number' && Number.isFinite(raw.fromPage)
      ? Math.max(1, Math.floor(raw.fromPage))
      : 0;
  const toPage =
    typeof raw.toPage === 'number' && Number.isFinite(raw.toPage)
      ? Math.max(fromPage || 1, Math.floor(raw.toPage))
      : 0;
  if (!fromPage || !toPage) return null;

  const rawList = Array.isArray(raw.bullets)
    ? raw.bullets
    : typeof raw.bullets === 'string'
      ? String(raw.bullets).split(/\n+/)
      : [];

  // Giữ NGUYÊN TOÀN VẸN từng gạch đầu dòng (KHÔNG cắt cứng .slice / maxChars làm đứt câu hay lời thoại)
  const bullets: string[] = [];
  const seen = new Set<string>();
  for (const item of rawList) {
    const cleaned = cleanJournalSummaryArtifactText(String(item || ''))
      .replace(/^[-*•▪▫▸►\d.)\s]+/, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{2,}/g, ' ')
      .trim();
    if (!cleaned || cleaned.length < 6) continue;
    if (isPureMvuStatJournalBullet(cleaned)) continue;
    const key = normalizeMemoryTextKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    bullets.push(cleaned);
    if (bullets.length >= 40) break;
  }
  if (!bullets.length) return null;

  return {
    id:
      String(raw.id || '').trim() ||
      `micro_${fromPage}_${toPage}_${fallbackIdx}`,
    fromPage,
    toPage,
    bullets,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
  };
}

export function sanitizeMicroJournalList(raw: unknown): MicroJournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const byRange = new Map<string, MicroJournalEntry>();
  for (let i = 0; i < raw.length; i += 1) {
    const clean = sanitizeMicroJournalEntry(
      raw[i] as Partial<MicroJournalEntry>,
      i,
    );
    if (!clean) continue;
    const rangeKey = `${clean.fromPage}-${clean.toPage}`;
    const prev = byRange.get(rangeKey);
    if (!prev || (clean.createdAt || 0) >= (prev.createdAt || 0)) {
      byRange.set(rangeKey, clean);
    }
  }
  return Array.from(byRange.values()).sort((a, b) => a.fromPage - b.fromPage);
}

export function sanitizeMacroJournalEntry(
  raw: Partial<MacroJournalEntry> | null | undefined,
  fallbackIdx = 0,
): MacroJournalEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const fromPage =
    typeof raw.fromPage === 'number' && Number.isFinite(raw.fromPage)
      ? Math.max(1, Math.floor(raw.fromPage))
      : 0;
  const toPage =
    typeof raw.toPage === 'number' && Number.isFinite(raw.toPage)
      ? Math.max(fromPage || 1, Math.floor(raw.toPage))
      : 0;
  if (!fromPage || !toPage) return null;

  const summary = trimCleanMultiline(
    cleanJournalSummaryArtifactText(String(raw.summary || '')),
    80000,
  );
  if (summary.length < 10) return null;

  const chapterIndex =
    typeof raw.chapterIndex === 'number' && Number.isFinite(raw.chapterIndex)
      ? Math.max(1, Math.floor(raw.chapterIndex))
      : fallbackIdx + 1;
  const title =
    trimClean(String(raw.title || ''), 120) ||
    `Chương ${chapterIndex} (Tr. ${fromPage}–${toPage})`;
  const sourceMicros = Array.isArray(raw.sourceMicros)
    ? sanitizeMicroJournalList(raw.sourceMicros)
    : undefined;

  return {
    id:
      String(raw.id || '').trim() ||
      `macro_${chapterIndex}_${fromPage}_${toPage}`,
    chapterIndex,
    fromPage,
    toPage,
    title,
    summary,
    ...(sourceMicros && sourceMicros.length ? { sourceMicros } : {}),
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
  };
}

export function sanitizeMacroJournalList(raw: unknown): MacroJournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const byRange = new Map<string, MacroJournalEntry>();
  for (let i = 0; i < raw.length; i += 1) {
    const clean = sanitizeMacroJournalEntry(
      raw[i] as Partial<MacroJournalEntry>,
      i,
    );
    if (!clean) continue;
    const rangeKey = `${clean.fromPage}-${clean.toPage}`;
    const prev = byRange.get(rangeKey);
    if (!prev || (clean.createdAt || 0) >= (prev.createdAt || 0)) {
      byRange.set(rangeKey, clean);
    }
  }
  return Array.from(byRange.values())
    .sort((a, b) => a.fromPage - b.fromPage)
    .map((m, idx) => ({ ...m, chapterIndex: idx + 1 }));
}

export function computeJournalLastSummarizedPage(
  macros: MacroJournalEntry[],
  micros: MicroJournalEntry[],
  explicitLastPage?: number,
): number {
  let maxTo = 0;
  for (const m of macros) {
    if (m.toPage > maxTo) maxTo = m.toPage;
  }
  for (const mi of micros) {
    if (mi.toPage > maxTo) maxTo = mi.toPage;
  }
  if (
    typeof explicitLastPage === 'number' &&
    Number.isFinite(explicitLastPage) &&
    explicitLastPage > maxTo
  ) {
    return Math.floor(explicitLastPage);
  }
  return maxTo;
}

export function normalizeHierarchicalJournalState(
  raw?: Partial<MemoryManagerConfig> | null,
): {
  workingScratchpad: WorkingScratchpadState;
  workingScratchpadByPage: Record<number, WorkingScratchpadState>;
  microSummaries: MicroJournalEntry[];
  macroSummaries: MacroJournalEntry[];
  journalLastSummarizedPage: number;
} {
  const workingScratchpad = sanitizeWorkingScratchpad(raw?.workingScratchpad);
  const workingScratchpadByPage = sanitizeWorkingScratchpadByPage(
    raw?.workingScratchpadByPage,
  );
  const microSummaries = sanitizeMicroJournalList(raw?.microSummaries);
  const macroSummaries = sanitizeMacroJournalList(raw?.macroSummaries);
  const journalLastSummarizedPage = computeJournalLastSummarizedPage(
    macroSummaries,
    microSummaries,
    raw?.journalLastSummarizedPage,
  );
  return {
    workingScratchpad,
    workingScratchpadByPage,
    microSummaries,
    macroSummaries,
    journalLastSummarizedPage,
  };
}

/**
 * Roll back Working Scratchpad (to page N-1 snapshot) and Hierarchical Journal
 * (pruning or losslessly unpacking straddling 25-page chapters) when story stops at `survivingPageCount`.
 */
export function rollbackHierarchicalJournalToPage(
  memory: Partial<MemoryManagerConfig> | null | undefined,
  survivingPageCount: number,
): {
  workingScratchpad: WorkingScratchpadState;
  workingScratchpadByPage: Record<number, WorkingScratchpadState>;
  microSummaries: MicroJournalEntry[];
  macroSummaries: MacroJournalEntry[];
  journalLastSummarizedPage: number;
} {
  const safePages = Math.max(0, Math.floor(survivingPageCount || 0));
  const norm = normalizeHierarchicalJournalState(memory);

  // 1. Prune Working Scratchpad snapshot map & restore strict page-N-1 snapshot
  const nextByPage: Record<number, WorkingScratchpadState> = {};
  for (const [k, pad] of Object.entries(norm.workingScratchpadByPage)) {
    const pNum = Math.floor(Number(k));
    if (pNum >= 1 && pNum <= safePages) {
      nextByPage[pNum] = pad;
    }
  }
  let nextPad: WorkingScratchpadState;
  if (safePages === 0) {
    nextPad = createEmptyWorkingScratchpad(0);
  } else if (nextByPage[safePages]) {
    nextPad = { ...nextByPage[safePages], lastTurnNumber: safePages };
  } else if (
    norm.workingScratchpad.lastTurnNumber &&
    norm.workingScratchpad.lastTurnNumber <= safePages &&
    hasWorkingScratchpadContent(norm.workingScratchpad)
  ) {
    nextPad = norm.workingScratchpad;
  } else {
    nextPad = createEmptyWorkingScratchpad(safePages);
  }

  // 2. Keep macros fully inside [1..safePages]; unpack straddling macros losslessly via sourceMicros
  const nextMacros: MacroJournalEntry[] = [];
  const unpackedMicros: MicroJournalEntry[] = [];
  for (const macro of norm.macroSummaries) {
    if (macro.toPage <= safePages) {
      nextMacros.push(macro);
    } else if (macro.fromPage <= safePages && Array.isArray(macro.sourceMicros)) {
      for (const sm of macro.sourceMicros) {
        if (sm.toPage <= safePages) {
          unpackedMicros.push(sm);
        }
      }
    }
  }

  // 3. Keep surviving micros <= safePages + unpacked surviving micros
  const nextMicros = sanitizeMicroJournalList([
    ...unpackedMicros,
    ...norm.microSummaries.filter((m) => m.toPage <= safePages),
  ]);
  const renumberedMacros = nextMacros.map((m, idx) => ({
    ...m,
    chapterIndex: idx + 1,
  }));
  const nextLastSummarized = computeJournalLastSummarizedPage(
    renumberedMacros,
    nextMicros,
    Math.min(norm.journalLastSummarizedPage, safePages),
  );

  return {
    workingScratchpad: nextPad,
    workingScratchpadByPage: nextByPage,
    microSummaries: nextMicros,
    macroSummaries: renumberedMacros,
    journalLastSummarizedPage: Math.min(nextLastSummarized, safePages),
  };
}

export function buildWorkingScratchpadPromptBlock(
  pad?: Partial<WorkingScratchpadState> | null,
  options?: {
    mcName?: string;
    fallbackMcLocation?: string;
    extendedVrMode?: boolean;
  },
): string {
  const clean = sanitizeWorkingScratchpad(pad);
  if (!hasWorkingScratchpadContent(clean)) return '';
  const mcLabel = options?.mcName?.trim()
    ? `${options.mcName.trim()}: `
    : '';
  const mcLineValue =
    clean.mcLocationAndStatus ||
    trimClean(options?.fallbackMcLocation || '', 200) ||
    'Giữ nguyên tại vị trí & hành động tuyến chính gần nhất';
  const showDualVrLayers = Boolean(
    options?.extendedVrMode || clean.vrLayer || clean.irlLayer,
  );
  const lines = [
    `[BẢNG NHÁP HIỆN TRƯỜNG (WORKING SCRATCHPAD${
      clean.lastTurnNumber ? ` · hết Trang ${clean.lastTurnNumber}` : ''
    }${options?.extendedVrMode ? ' · VRMMO SONG TẦNG' : ''}) — GHIM NGAY TRƯỚC LƯỢT MỚI]`,
    ...(clean.currentTimeAndLocation
      ? [`[Thời gian & Địa điểm hiện tại]: ${clean.currentTimeAndLocation}`]
      : []),
    `[Vị trí & trạng thái nhân vật chính]: ${mcLabel}${mcLineValue}`,
    ...(showDualVrLayers
      ? [
          `[Tầng Trong Game (VR)]: ${
            clean.vrLayer ||
            `${mcLineValue}${
              clean.presentNpcs.length
                ? ` · Tổ đội/NPC đi cùng: ${clean.presentNpcs.join(', ')}`
                : ''
            }`
          }`,
          `[Tầng Đời Thực (IRL)]: ${
            clean.irlLayer ||
            'Chưa ghi nhận biến động mới ngoài đời thực (giữ nguyên trạng thái kết nối khoang/thiết bị VR, thời gian & tiền bạc ngoài đời gần nhất)'
          }`,
        ]
      : []),
    `a) Mục tiêu ngay trước mắt: ${clean.immediateGoal || 'Tiếp tục diễn biến tự nhiên theo tình huống hiện tại'}`,
    `b) Có mặt trực tiếp tại hiện trường (100% tên đầy đủ): ${
      clean.presentNpcs.length
        ? clean.presentNpcs.join(', ')
        : 'Chưa ghi nhận NPC đứng cạnh (cảnh riêng / mới chuyển cảnh)'
    }`,
    ...(clean.absentNpcs && clean.absentNpcs.length > 0
      ? [
          `b2) Vắng mặt / Vừa rời đi trước (CẤM gán ký ức sự việc xảy ra sau khi họ rời đi): ${clean.absentNpcs.join(', ')}`,
        ]
      : []),
    `c) Vật phẩm / vũ khí vừa rút ra hoặc thay đổi: ${
      clean.activeItems.length ? clean.activeItems.join('; ') : 'Không có biến động vật phẩm'
    }`,
    `d) Lời hứa / kèo vừa chốt: ${
      clean.activePromises.length ? clean.activePromises.join('; ') : 'Chưa có giao kèo mới'
    }`,
  ];
  return lines.join('\n');
}

export function buildHierarchicalJournalPromptBlock(
  memory?: Partial<MemoryManagerConfig> | null,
  maxChars = MAX_JOURNAL_PROMPT_CHARS,
): string {
  if (!memory) return '';
  const macros = sanitizeMacroJournalList(memory.macroSummaries);
  const micros = sanitizeMicroJournalList(memory.microSummaries);
  if (!macros.length && !micros.length) return '';

  const header =
    '[SỔ NHẬT KÝ HÀNH TRÌNH (HIERARCHICAL ROLLING JOURNAL — BỐI CẢNH ĐÃ QUA NGOÀI 5 LƯỢT GẦN NHẤT)]';
  const sections: string[] = [];
  let remaining = Math.max(1200, maxChars - header.length - 80);

  // Micros (most recent compressed batches) get priority if ultra-long novel exceeds budget
  const microLines = micros.map((mi) => {
    const bulletStr = mi.bullets.map((b) => `  • ${b}`).join('\n');
    return `[Tr. ${mi.fromPage}–${mi.toPage}]\n${bulletStr}`;
  });
  const microSection =
    microLines.length > 0
      ? `▸ Diễn biến các chặng gần đây (nhóm 5 trang):\n${microLines.join('\n')}`
      : '';

  if (microSection) {
    remaining -= Math.min(remaining - 400, microSection.length + 12);
  }

  if (macros.length > 0) {
    const selectedMacroLines: string[] = [];
    // Always preserve Chapter 1 anchor + latest chapters from newest backward within budget
    const macroLines = macros.map(
      (m) =>
        `• [Chương ${m.chapterIndex} · Tr. ${m.fromPage}–${m.toPage}] ${m.title}: ${m.summary}`,
    );
    let usedMacroChars = 0;
    if (macroLines.length === 1) {
      selectedMacroLines.push(macroLines[0]);
    } else {
      const anchor = macroLines[0];
      selectedMacroLines.push(anchor);
      usedMacroChars += anchor.length + 1;
      const tailPicked: string[] = [];
      for (let i = macroLines.length - 1; i >= 1; i -= 1) {
        const line = macroLines[i];
        if (usedMacroChars + line.length + 1 > remaining && tailPicked.length >= 1) {
          break;
        }
        tailPicked.unshift(line);
        usedMacroChars += line.length + 1;
      }
      if (tailPicked.length < macroLines.length - 1) {
        selectedMacroLines.push('• [... Các chương giữa đã lưu gọn trong Sổ Nhật Ký ...]');
      }
      selectedMacroLines.push(...tailPicked);
    }
    sections.push(
      `▸ Tóm tắt các Chương đã qua (mỗi 25 trang):\n${selectedMacroLines.join('\n')}`,
    );
  }

  if (microSection) {
    sections.push(microSection);
  }

  return [header, ...sections].join('\n\n');
}

const TRAILING_EPILOGUE_CUTAWAY_START_RE =
  /^\s*(?:#{1,6}\s*|[*_>`•\-–—]+\s*)*(?:📍\s*)?(?:\[(?:Cắt\s*cảnh|Chuyển\s*cảnh|Tuyến\s*NPC|Góc\s*nhìn|Ngoại\s*cảnh|Vĩ\s*thanh|Bên\s*phía|Trong\s*lúc\s*đó)[^\]]*\]|(?:Cùng\s+lúc\s+đó|Trong\s+lúc\s+đó|Trong\s+khi\s+đó|Ở\s+một\s+nơi\s+khác|Tại\s+một\s+nơi\s+khác|Cách\s+đó\s+(?:rất\s+)?xa|Phía\s+bên\s+kia|Ở\s+phía\s+xa|Nơi\s+xa\s+xôi|Vĩ\s+thanh|Ngoại\s+cảnh|Cắt\s+cảnh|Chuyển\s+cảnh)\b)/iu;

const SCENE_BREAK_DIVIDER_LINE_RE =
  /^\s*(?:---+|===+|\*\*\*+|───+|━━━+|•\s*•\s*•|\*\s*\*\s*\*)\s*$/;

/**
 * Extracts the active main-scene prose for Working Scratchpad, stripping any short trailing
 * epilogue / cutaway / external cameo segment at the bottom of the page when the MC is present
 * in the main scene before the break and absent from that trailing coda.
 */
export function extractMainSceneTextForScratchpad(
  rawAssistantText: string,
  options?: {
    mcName?: string;
    mvuState?: unknown;
    isCutawayNpcScene?: boolean;
  },
): string {
  const withoutDash = stripTrailingStatusDashboardAndFences(rawAssistantText || '');
  if (!withoutDash) return '';

  const mcKeys = buildMcExclusionKeySet({
    mcName: options?.mcName,
    mvuState: options?.mvuState,
  });
  const concreteMcNames = [
    options?.mcName || '',
    extractMcNameFromMvuState(options?.mvuState),
  ]
    .map((n) => normalizeMemoryTextKey(String(n || '').replace(/\([^)]*\)/g, '').trim()))
    .filter((k) => k.length >= 2 && !GENERIC_NON_NPC_KEYS.has(k));

  const mentionsMc = (txt: string): boolean => {
    if (!concreteMcNames.length) return false;
    const norm = ` ${normalizeMemoryTextKey(txt)} `;
    return concreteMcNames.some((k) => norm.includes(` ${k} `));
  };

  // 1) Check explicit horizontal scene-break dividers near the tail (last 40% of page)
  if (!options?.isCutawayNpcScene) {
    const rawLines = withoutDash.split('\n');
    let lastDividerIdx = -1;
    for (let i = Math.floor(rawLines.length * 0.5); i < rawLines.length - 1; i += 1) {
      if (SCENE_BREAK_DIVIDER_LINE_RE.test(rawLines[i])) {
        lastDividerIdx = i;
      }
    }
    if (lastDividerIdx > 0) {
      const headText = cleanNarrativePreserveParagraphs(
        rawLines.slice(0, lastDividerIdx).join('\n'),
      );
      const tailText = cleanNarrativePreserveParagraphs(
        rawLines.slice(lastDividerIdx + 1).join('\n'),
      );
      if (
        headText.length >= 220 &&
        tailText.length > 0 &&
        tailText.length <= Math.max(900, Math.floor(headText.length * 0.55)) &&
        (!mentionsMc(tailText) || TRAILING_EPILOGUE_CUTAWAY_START_RE.test(tailText))
      ) {
        if (mentionsMc(headText) || TRAILING_EPILOGUE_CUTAWAY_START_RE.test(tailText)) {
          return headText;
        }
      }
    }
  }

  // 2) Check explicit epilogue/cutaway transition paragraph in the last 1–3 paragraphs
  const paragraphs = splitCleanParagraphs(withoutDash);
  if (!options?.isCutawayNpcScene && paragraphs.length >= 4) {
    const scanStart = Math.max(2, paragraphs.length - 3);
    for (let i = scanStart; i < paragraphs.length; i += 1) {
      if (TRAILING_EPILOGUE_CUTAWAY_START_RE.test(paragraphs[i])) {
        const headJoined = paragraphs.slice(0, i).join('\n\n');
        const tailJoined = paragraphs.slice(i).join('\n\n');
        if (headJoined.length >= 220 && !mentionsMc(tailJoined)) {
          return headJoined;
        }
      }
    }
  }

  // Keep mcKeys referenced for strict TS cleanliness if needed
  void mcKeys;
  return paragraphs.join('\n\n');
}

function matchCandidatesWordBoundary(
  text: string,
  candidates: string[],
  mcKeys: Set<string>,
  maxItems: number,
): string[] {
  const normText = ` ${normalizeMemoryTextKey(text)} `;
  if (normText.length <= 2 || !candidates.length) return [];
  const scored: Array<{ name: string; firstPos: number; count: number }> = [];
  const seen = new Set<string>();

  for (const raw of candidates) {
    const clean = String(raw || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    if (clean.length < 2) continue;
    const norm = normalizeMemoryTextKey(clean);
    const charKey = normalizeCharacterKey(clean);
    if (!norm || !charKey) continue;
    if (mcKeys.has(norm) || mcKeys.has(charKey)) continue;
    if (seen.has(norm) || seen.has(charKey)) continue;

    const needle = ` ${norm} `;
    const firstIdx = normText.indexOf(needle);
    if (firstIdx < 0) continue;

    let count = 0;
    let cursor = firstIdx;
    while (cursor >= 0) {
      count += 1;
      cursor = normText.indexOf(needle, cursor + needle.length - 1);
    }
    seen.add(norm);
    seen.add(charKey);
    scored.push({ name: clean, firstPos: firstIdx, count });
  }

  return scored
    .sort((a, b) => b.count - a.count || a.firstPos - b.firstPos)
    .slice(0, maxItems)
    .map((s) => s.name);
}

const PROPER_NAME_TOKEN_PATTERN = "[\\p{Lu}][\\p{L}'-]{1,18}";
// Strictly horizontal spaces ONLY — NEVER bridge across '.', ',', '!', '?', single-letter initials, or newlines
const PROPER_NAME_PHRASE_PATTERN = `${PROPER_NAME_TOKEN_PATTERN}(?:[ \\t]+${PROPER_NAME_TOKEN_PATTERN}){0,2}`;

const SPEAKER_ACTION_VERB_PATTERN =
  '(?:nói|đáp|hỏi|reo(?:\\s*lên)?|cười|mỉm\\s*cười|khẽ\\s*cười|bật\\s*cười|phì\\s*cười|nhe\\s*răng|nhếch\\s*môi|cười\\s*(?:nhạt|khẽ|lớn|lạnh|tươi|phá|vang|ha\\s*hả|khà\\s*khà|khúc\\s*khích|rộ)|gọi|quát|bảo|thì\\s*thầm|gầm|hét(?:\\s*lên)?|gào\\s*lên|la\\s*lên|kêu\\s*lên|thốt\\s*(?:lên|ra)|buột\\s*miệng|tiếp\\s*lời|chen\\s*vào|phụ\\s*họa|trả\\s*lời|lên\\s*tiếng|cất\\s*tiếng|gật\\s*đầu|lắc\\s*đầu|nhíu\\s*mày|cau\\s*mày|nhìn|liếc|trừng|mở\\s*to|trợn\\s*mắt|chớp\\s*mắt|đỏ\\s*mặt|tái\\s*mặt|run\\s*rẩy|hoảng\\s*hốt|ngạc\\s*nhiên|sững\\s*sờ|bước\\s*(?:tới|vào|ra|lại|lên)|chạy\\s*(?:tới|đến|lại)|nhảy\\s*(?:lên|cẫng|tới)|lao\\s*(?:tới|vào)|quay\\s*(?:lại|đầu|sang|người)|xoay\\s*người|đứng\\s*(?:dậy|phắt|cạnh|trước|lên)|ngồi\\s*(?:xuống|cạnh|tựa)|bật\\s*dậy|giơ\\s*(?:tay|cao)|vẫy\\s*tay|xua\\s*tay|khoanh\\s*tay|chống\\s*nạnh|vỗ\\s*(?:vai|ngực|tay|đùi)|đập\\s*(?:tay|bàn|hai)|vuốt\\s*(?:râu|tóc|cằm)|xoa\\s*cằm|gãi\\s*đầu|nhún\\s*vai|bĩu\\s*môi|phồng\\s*má|cắn\\s*môi|nghiến\\s*răng|ôm|kéo|gảy|cầm|nắm|rút|vung|rót|nâng\\s*(?:ly|cốc|chén)|bưng|đặt|đưa|trao|chìa|mở\\s*(?:miệng|lời|cửa|sách)|khép|đóng|thở\\s*dài|lạnh\\s*giọng|trầm\\s*giọng|cắt\\s*ngang|lẩm\\s*bẩm|ngẩng\\s*đầu|cúi\\s*(?:đầu|chào)|lên\\s*giọng|nheo\\s*mắt|gằn\\s*giọng|hừ\\s*(?:lạnh|nhẹ)?|nhả\\s*khói|rít|châm|nhấp|uống|ăn|gắp|chỉ\\s*(?:tay|vào|về)|trêu|nhắc|giải\\s*thích|đề\\s*nghị|đồng\\s*ý|phản\\s*đối|cảnh\\s*báo|tuyên\\s*bố|kể|khuyên|ngăn|cản|chặn|đỡ|dìu|vác|bế|cõng|kiểm\\s*tra|quan\\s*sát|đọc|viết|vẽ|đang|vẫn|cũng|liền|vội|vừa|đã|lập\\s*tức)';

const OPTIONAL_VI_ADVERB_BRIDGE =
  '(?:[ \\t]+[\\p{Ll}\'-]{1,12}){0,3}';

const SPEAKER_AFTER_QUOTE_RE = new RegExp(
  `["”」』»][ \\t]*(?:—[ \\t]*|-[ \\t]*)?(${PROPER_NAME_PHRASE_PATTERN})${OPTIONAL_VI_ADVERB_BRIDGE}[ \\t]+${SPEAKER_ACTION_VERB_PATTERN}\\b`,
  'gu',
);

const SPEAKER_BEFORE_VERB_RE = new RegExp(
  `(?:^|[.!?:;…,–—][ \\t]+|\\b(?:còn|trong[ \\t]+khi|bên[ \\t]+cạnh|phía[ \\t]+sau|ngay[ \\t]+cạnh|cùng|thấy|nghe)[ \\t]+)(${PROPER_NAME_PHRASE_PATTERN})${OPTIONAL_VI_ADVERB_BRIDGE}[ \\t]+${SPEAKER_ACTION_VERB_PATTERN}\\b`,
  'gu',
);

const SPEAKER_COLON_DIALOGUE_RE = new RegExp(
  `(?:^|[.!?;…][ \\t]+)(${PROPER_NAME_PHRASE_PATTERN})${OPTIONAL_VI_ADVERB_BRIDGE}[ \\t]*[:：][ \\t]*["“「『]`,
  'gu',
);

// Lookbehind-free mid-sentence proper-name matcher (full Safari/iOS WebView compatibility, never crosses punctuation/newlines)
const MID_SENTENCE_PROPER_NAME_RE = new RegExp(
  `(?:[\\p{Ll}0-9][ \\t]+)(${PROPER_NAME_PHRASE_PATTERN})(?=$|[ \\t,.;:!?…—–\\-"”’')\\]»])`,
  'gu',
);

const LEADING_NAME_LIST_ITEM_RE = new RegExp(
  `(?:^|[.!?:;…—–“"「『«][ \\t]*)(${PROPER_NAME_PHRASE_PATTERN})(?=,[ \\t]+${PROPER_NAME_TOKEN_PATTERN})`,
  'gu',
);

function stripInlineMarkdownForNpcScan(text: string): string {
  return String(text || '')
    .replace(/\*\*|__|~~|`/g, '')
    .replace(/(^|\s)\*([^\s*][^*\n]*?)\*/g, '$1$2');
}

function buildTrustedSuffixCanonicalMap(
  trustedNpcPool: string[],
): Map<string, string> {
  const suffixToCanonical = new Map<string, string>();
  const ambiguousSuffix = new Set<string>();
  for (const known of trustedNpcPool) {
    const kn = normalizeMemoryTextKey(known);
    const kTokens = kn.split(' ').filter(Boolean);
    if (kTokens.length >= 2) {
      const lastTok = kTokens[kTokens.length - 1];
      if (
        lastTok.length >= 3 &&
        !NON_NPC_SINGLE_WORDS.has(lastTok) &&
        !VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(lastTok)
      ) {
        if (suffixToCanonical.has(lastTok) && suffixToCanonical.get(lastTok) !== known) {
          ambiguousSuffix.add(lastTok);
        } else {
          suffixToCanonical.set(lastTok, known);
        }
      }
    }
  }
  for (const amb of ambiguousSuffix) {
    suffixToCanonical.delete(amb);
  }
  return suffixToCanonical;
}

function detectSpeakerNamesInText(
  text: string,
  mcKeys: Set<string>,
  maxItems: number,
  trustedNpcPool: string[] = [],
): string[] {
  const cleanText = stripInlineMarkdownForNpcScan(text);
  if (!cleanText.trim()) return [];
  const counts = new Map<string, { display: string; hits: number; firstPos: number }>();
  const suffixToCanonical = buildTrustedSuffixCanonicalMap(trustedNpcPool);

  const acceptCandidate = (raw: string, matchIndex: number, weight: number) => {
    const rawTrimmed = raw.trim();
    if (!rawTrimmed || /[.,!?;:\r\n]/.test(rawTrimmed)) return;
    const rawNorm = normalizeMemoryTextKey(rawTrimmed);
    const rawCharKey = normalizeCharacterKey(rawTrimmed);
    if (!rawNorm || !rawCharKey) return;
    if (mcKeys.has(rawNorm) || mcKeys.has(rawCharKey)) return;

    const stripped = rawTrimmed.replace(NPC_HONORIFIC_TITLE_PREFIX_RE, '').trim();
    const words = (stripped || rawTrimmed).split(/[ \t]+/).filter(Boolean);
    // Strip leading common Vietnamese sentence-starting filler words / pronouns (e.g. "Bỗng Luffy" -> "Luffy")
    while (words.length > 1) {
      const firstLower = words[0].toLowerCase();
      const firstNorm = normalizeMemoryTextKey(words[0]);
      if (
        HARD_NON_NPC_ANY_TOKEN_VI.has(firstLower) ||
        HARD_NON_NPC_LEADING_OR_SINGLE_VI.has(firstLower) ||
        COMMON_CAPITALIZED_STARTERS.has(firstNorm) ||
        STOP_WORDS.has(firstNorm) ||
        NON_NPC_SINGLE_WORDS.has(firstNorm) ||
        VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(firstNorm)
      ) {
        words.shift();
      } else {
        break;
      }
    }
    if (!words.length) return;
    let cand = words.join(' ');
    if (NON_NPC_GROUP_OR_PLACE_RE.test(cand) || isGarbageOrFakeNpcName(cand)) return;
    let norm = normalizeMemoryTextKey(cand);
    let charKey = normalizeCharacterKey(cand);
    if (!norm || !charKey) return;
    if (mcKeys.has(norm) || mcKeys.has(charKey)) return;

    if (words.length === 1) {
      if (cand.length < 3) return;
      if (cand.length <= 5 && cand === cand.toUpperCase() && /^[A-Z0-9-]+$/.test(cand)) {
        return;
      }
      if (
        COMMON_CAPITALIZED_STARTERS.has(norm) ||
        STOP_WORDS.has(norm) ||
        NON_NPC_SINGLE_WORDS.has(norm) ||
        VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(norm) ||
        BLOCKED_GARBAGE_KEYWORDS.has(norm)
      ) {
        return;
      }
      const canonical = suffixToCanonical.get(norm);
      if (canonical) {
        cand = canonical;
        norm = normalizeMemoryTextKey(cand);
        charKey = normalizeCharacterKey(cand);
        if (mcKeys.has(norm) || mcKeys.has(charKey)) return;
      }
    } else {
      const tokens = norm.split(' ').filter(Boolean);
      if (
        tokens.every(
          (t) =>
            COMMON_CAPITALIZED_STARTERS.has(t) ||
            STOP_WORDS.has(t) ||
            NON_NPC_SINGLE_WORDS.has(t) ||
            VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(t),
        )
      ) {
        return;
      }
    }

    const prev = counts.get(norm);
    if (prev) {
      prev.hits += weight;
      if (matchIndex < prev.firstPos) prev.firstPos = matchIndex;
    } else {
      counts.set(norm, { display: cand, hits: weight, firstPos: matchIndex });
    }
  };

  const patterns: Array<{ re: RegExp; weight: number }> = [
    { re: SPEAKER_AFTER_QUOTE_RE, weight: 3 },
    { re: SPEAKER_COLON_DIALOGUE_RE, weight: 3 },
    { re: SPEAKER_BEFORE_VERB_RE, weight: 2 },
  ];

  // Scan strictly line-by-line so speaker phrases NEVER bridge across newlines
  const lines = cleanText.split(/\r?\n+/);
  let lineOffset = 0;
  for (const line of lines) {
    if (line.trim()) {
      for (const { re, weight } of patterns) {
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(line)) !== null) {
          if (m[1]) acceptCandidate(m[1], lineOffset + m.index, weight);
        }
      }
    }
    lineOffset += line.length + 1;
  }

  return Array.from(counts.values())
    .sort((a, b) => b.hits - a.hits || a.firstPos - b.firstPos)
    .slice(0, maxItems)
    .map((x) => x.display);
}

/**
 * Scans the entire main-scene prose for capitalized proper names (1–3 words) appearing
 * mid-sentence or inside name lists (e.g. "cả Nami, Chopper và Franky", "nhìn sang Nami"),
 * strictly excluding MC, Vietnamese pronoun/title stopwords, locations, groups, and common words.
 */
function detectMidSentenceProperNamesInText(
  text: string,
  mcKeys: Set<string>,
  maxItems: number,
  options?: {
    trustedNpcPool?: string[];
    locationTexts?: string[];
  },
): string[] {
  const cleanText = stripInlineMarkdownForNpcScan(text);
  if (!cleanText.trim()) return [];
  const suffixToCanonical = buildTrustedSuffixCanonicalMap(
    options?.trustedNpcPool || [],
  );

  const locationKeySet = new Set<string>();
  for (const rawLoc of options?.locationTexts || []) {
    const cleaned = String(rawLoc || '').replace(/\([^)]*\)/g, ' ').trim();
    if (!cleaned) continue;
    const fullNorm = normalizeMemoryTextKey(cleaned);
    if (fullNorm.length >= 2) locationKeySet.add(fullNorm);
    for (const seg of cleaned.split(/[,;—–\-|/•]+/)) {
      const segNorm = normalizeMemoryTextKey(seg.trim());
      if (segNorm.length >= 2) locationKeySet.add(segNorm);
    }
  }

  const counts = new Map<string, { display: string; hits: number; firstPos: number }>();

  const acceptCandidate = (raw: string, matchIndex: number, weight: number) => {
    const rawTrimmed = raw.trim();
    if (!rawTrimmed || /[.,!?;:\r\n]/.test(rawTrimmed)) return;
    const rawNorm = normalizeMemoryTextKey(rawTrimmed);
    const rawCharKey = normalizeCharacterKey(rawTrimmed);
    if (!rawNorm || !rawCharKey) return;
    if (mcKeys.has(rawNorm) || mcKeys.has(rawCharKey)) return;
    if (locationKeySet.has(rawNorm)) return;
    if (NON_NPC_GROUP_OR_PLACE_RE.test(rawTrimmed)) return;

    const stripped = rawTrimmed.replace(NPC_HONORIFIC_TITLE_PREFIX_RE, '').trim();
    const words = (stripped || rawTrimmed).split(/[ \t]+/).filter(Boolean);
    while (words.length > 1) {
      const firstLower = words[0].toLowerCase();
      const firstNorm = normalizeMemoryTextKey(words[0]);
      if (
        HARD_NON_NPC_ANY_TOKEN_VI.has(firstLower) ||
        HARD_NON_NPC_LEADING_OR_SINGLE_VI.has(firstLower) ||
        COMMON_CAPITALIZED_STARTERS.has(firstNorm) ||
        STOP_WORDS.has(firstNorm) ||
        NON_NPC_SINGLE_WORDS.has(firstNorm) ||
        VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(firstNorm)
      ) {
        words.shift();
      } else {
        break;
      }
    }
    if (!words.length || words.length > 3) return;

    let cand = words.join(' ');
    if (NON_NPC_GROUP_OR_PLACE_RE.test(cand) || isGarbageOrFakeNpcName(cand)) return;
    if (words.length >= 2 && NON_NPC_PLACE_OR_THING_SUFFIX_RE.test(cand)) return;

    let norm = normalizeMemoryTextKey(cand);
    let charKey = normalizeCharacterKey(cand);
    if (!norm || !charKey) return;
    if (mcKeys.has(norm) || mcKeys.has(charKey)) return;
    if (locationKeySet.has(norm)) return;

    if (words.length === 1) {
      if (cand.length < 3) return;
      if (cand.length <= 5 && cand === cand.toUpperCase() && /^[A-Z0-9-]+$/.test(cand)) {
        return;
      }
      if (
        COMMON_CAPITALIZED_STARTERS.has(norm) ||
        STOP_WORDS.has(norm) ||
        NON_NPC_SINGLE_WORDS.has(norm) ||
        VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(norm) ||
        BLOCKED_GARBAGE_KEYWORDS.has(norm)
      ) {
        return;
      }
      const canonical = suffixToCanonical.get(norm);
      if (canonical) {
        cand = canonical;
        norm = normalizeMemoryTextKey(cand);
        charKey = normalizeCharacterKey(cand);
        if (mcKeys.has(norm) || mcKeys.has(charKey) || locationKeySet.has(norm)) return;
      }
    } else {
      const tokens = norm.split(' ').filter(Boolean);
      if (
        tokens.every(
          (t) =>
            COMMON_CAPITALIZED_STARTERS.has(t) ||
            STOP_WORDS.has(t) ||
            NON_NPC_SINGLE_WORDS.has(t) ||
            VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(t),
        )
      ) {
        return;
      }
    }

    const prev = counts.get(norm);
    if (prev) {
      prev.hits += weight;
      if (matchIndex < prev.firstPos) prev.firstPos = matchIndex;
    } else {
      counts.set(norm, { display: cand, hits: weight, firstPos: matchIndex });
    }
  };

  // Scan strictly line-by-line & clause-by-clause (NEVER bridge across '.', '!', '?', or newlines)
  const segments = cleanText.split(/[\r\n.!?…]+/);
  let segOffset = 0;
  for (const seg of segments) {
    if (seg.trim()) {
      for (const { re, weight } of [
        { re: MID_SENTENCE_PROPER_NAME_RE, weight: 2 },
        { re: LEADING_NAME_LIST_ITEM_RE, weight: 2 },
      ]) {
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(seg)) !== null) {
          if (m[1]) acceptCandidate(m[1], segOffset + m.index, weight);
        }
      }
    }
    segOffset += seg.length + 1;
  }

  return Array.from(counts.values())
    .sort((a, b) => b.hits - a.hits || a.firstPos - b.firstPos)
    .slice(0, maxItems)
    .map((x) => x.display);
}

const ITEM_ACQUISITION_VERB_SRC =
  '(?:nhận\\s*được|thu\\s*được|đạt\\s*được|rút\\s*ra|trang\\s*bị|mở\\s*rương|mở\\s*hộp|trao\\s*(?:cho|tặng|lại)?|tặng|đổi\\s*(?:lấy)?|nhặt\\s*được|rơi\\s*ra|tế\\s*ra|chế\\s*tạo|rèn\\s*ra|lấy\\s*ra|cất\\s*(?:vào|giữ)|đeo\\s*(?:lên|vào)?|rút\\s*(?:thanh|cây|khẩu)?)';

const QUOTED_ITEM_RE = new RegExp(
  `${ITEM_ACQUISITION_VERB_SRC}\\s+(?:vật\\s*phẩm\\s+|trang\\s*bị\\s+|pháp\\s*bảo\\s+|vũ\\s*khí\\s+|món\\s+|thanh\\s+|cây\\s+|chiếc\\s+|bộ\\s+|viên\\s+|cuốn\\s+|quyển\\s+|lá\\s+|hộp\\s+|trái\\s+)?(?:\\[([^\\[\\]\\n]{2,64})\\]|["“「『]([^"”」』\\n]{2,56})["”」』])`,
  'giu',
);

const EXPLICIT_VALUABLE_ITEM_NOUN_SRC =
  '(?:Trái\\s*Ác\\s*Quỷ|danh\\s*kiếm|bảo\\s*kiếm|kiếm\\s*báu|đại\\s*đao|trường\\s*kiếm|trường\\s*đao|trường\\s*thương|đoản\\s*đao|dao\\s*găm|súng\\s*(?:lục|trường|hỏa\\s*mai)|vũ\\s*khí|trang\\s*bị|áo\\s*giáp|chiến\\s*giáp|khiên|pháp\\s*bảo|linh\\s*khí|thần\\s*khí|ma\\s*khí|đan\\s*dược|linh\\s*đan|đan\\s*hoàn|dược\\s*tề|bí\\s*kíp|công\\s*pháp|quyển\\s*trục|bản\\s*đồ(?:\\s*kho\\s*báu)?|la\\s*bàn(?:\\s*vĩnh\\s*cửu)?|Log\\s*Pose|Eternal\\s*Pose|Vivre\\s*Card|Den\\s*Den\\s*Mushi|Ốc\\s*Sên\\s*Truyền\\s*Tin|Hải\\s*Lâu\\s*Thạch|đá\\s*quý|kim\\s*cương|ngọc\\s*bội|nhẫn(?:\\s*trữ\\s*vật|\\s*không\\s*gian)?|túi\\s*trữ\\s*vật|vàng\\s*ròng|thỏi\\s*vàng|rương\\s*(?:báu|kho\\s*báu|vàng|trang\\s*bị)|chìa\\s*khóa|lệnh\\s*bài|phù\\s*lục|bùa\\s*chú|thẻ\\s*(?:ngân\\s*hàng|đen|vip|định\\s*danh)|hợp\\s*đồng|khế\\s*ước|bảo\\s*vật|cổ\\s*vật|di\\s*vật|tinh\\s*hạch|ma\\s*hạch|khoáng\\s*thạch)';

const EXPLICIT_VALUABLE_ITEM_RE = new RegExp(
  `${ITEM_ACQUISITION_VERB_SRC}[^.!?\\n]{0,36}?(${EXPLICIT_VALUABLE_ITEM_NOUN_SRC}(?:\\s+[\\p{Lu}\\p{L}0-9'_-]+){0,3})`,
  'giu',
);

const STANDALONE_BRACKETED_ITEM_RE =
  /(?:nhận\s*được|thu\s*được|mở\s*rương|trang\s*bị|vật\s*phẩm|phần\s*thưởng|rơi\s*ra)[^.!?\n]{0,24}?\[([^\[\]\n]{2,64})\]/giu;

function extractHighPrecisionActiveItems(options: {
  text: string;
  mvuState?: unknown;
}): string[] {
  const cleanText = String(options.text || '');
  if (!cleanText.trim()) return [];
  const normText = ` ${normalizeMemoryTextKey(cleanText)} `;
  const candidates: string[] = [];

  // 1) Items from `mvu_state` inventory/equipment actually mentioned in this turn
  const mvuItems = extractInventoryItemNamesFromMvuState(options.mvuState);
  for (const item of mvuItems) {
    const normItem = normalizeMemoryTextKey(item);
    if (normItem.length >= 2 && normText.includes(` ${normItem} `)) {
      candidates.push(item);
    }
  }

  // 2) Explicitly quoted or bracketed items paired with acquisition / equip / draw / trade verbs
  for (const re of [QUOTED_ITEM_RE, STANDALONE_BRACKETED_ITEM_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(cleanText)) !== null) {
      const inner = (m[1] || m[2] || '').trim();
      if (
        inner &&
        inner.length <= 64 &&
        !/\b(?:tôi|ta|ngươi|hắn|nàng|chúng\s*ta|các\s*ngươi)\b/i.test(inner)
      ) {
        candidates.push(inner);
      }
    }
  }

  // 3) Explicit valuable item / weapon / treasure / Devil Fruit category nouns near acquisition/draw verbs
  EXPLICIT_VALUABLE_ITEM_RE.lastIndex = 0;
  let vm: RegExpExecArray | null;
  while ((vm = EXPLICIT_VALUABLE_ITEM_RE.exec(cleanText)) !== null) {
    if (vm[1]) {
      const trimmed = vm[1]
        .replace(/\s+(?:để|và|rồi|nhưng|khi|với|từ|trong|ngoài|của|cho|tới|đến|ra|vào|lên|xuống).*$/i, '')
        .trim();
      if (trimmed) candidates.push(trimmed);
    }
  }

  return sanitizeScratchpadItemList(candidates, {
    maxItems: WORKING_SCRATCHPAD_MAX_ITEMS,
  });
}

export function extractLocalWorkingScratchpad(options: {
  userText: string;
  assistantText: string;
  turnNumber: number;
  prevPad?: Partial<WorkingScratchpadState> | null;
  presentNpcsHint?: string[];
  knownNames?: string[];
  npcDossiers?: DynamicNpcDossier[];
  mcName?: string;
  isCutawayNpcScene?: boolean;
  defaultMcLocation?: string;
  extendedVrMode?: boolean;
  mvuState?: unknown;
}): WorkingScratchpadState {
  const {
    userText,
    assistantText,
    turnNumber,
    prevPad,
    presentNpcsHint = [],
    knownNames = [],
    npcDossiers = [],
    mcName = '',
    isCutawayNpcScene = false,
    defaultMcLocation = '',
    extendedVrMode = false,
    mvuState,
  } = options;
  const prevClean = sanitizeWorkingScratchpad(prevPad);
  const cleanUser = cleanNarrativePreserveParagraphs(userText || '')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanAssistantParagraphs = splitCleanParagraphs(assistantText || '');
  const cleanAssistant = cleanAssistantParagraphs.join(' ').trim();
  const combined = `${cleanUser} ${cleanAssistant}`.trim();

  // a) Immediate Goal
  const sentences = splitSentencesSafe(cleanAssistant).filter((s) => s.length >= 16);
  const goalCueSentence =
    sentences.find((s) =>
      /\b(?:phải|cần|muốn|tìm|đi\s+tới|chuẩn\s*bị|hẹn|quyết\s*định|tiến\s*vào|mục\s*tiêu|nhiệm\s*vụ)\b/i.test(
        s,
      ),
    ) ||
    sentences[sentences.length - 1] ||
    cleanUser;
  const immediateGoal = trimClean(
    goalCueSentence || prevClean.immediateGoal || 'Tiếp tục diễn biến hiện tại',
    200,
  );

  // MC Location & Ongoing Status (always preserved across cutaway NPC scenes)
  const cleanDefaultLoc = sanitizeMemoryLocation(defaultMcLocation, 90);
  let mcLocationAndStatus = prevClean.mcLocationAndStatus || '';
  if (isCutawayNpcScene) {
    if (!mcLocationAndStatus) {
      mcLocationAndStatus = trimClean(
        [
          cleanDefaultLoc ? `Tại ${cleanDefaultLoc}` : '',
          prevClean.immediateGoal
            ? `Đang tiếp tục: ${prevClean.immediateGoal}`
            : 'Đang ở tuyến chính (tách biệt với cảnh cắt)',
        ]
          .filter(Boolean)
          .join(' — '),
        220,
      );
    }
  } else {
    const tailAction = trimClean(
      sentences[sentences.length - 1] || cleanUser || immediateGoal,
      150,
    );
    const composedStatus = [
      cleanDefaultLoc &&
      !normalizeMemoryTextKey(tailAction).includes(normalizeMemoryTextKey(cleanDefaultLoc))
        ? `Tại ${cleanDefaultLoc}`
        : '',
      tailAction,
    ]
      .filter(Boolean)
      .join(' — ');
    mcLocationAndStatus = trimClean(
      composedStatus || prevClean.mcLocationAndStatus || immediateGoal,
      220,
    );
  }

  // b) Present NPCs (up to 12 for ensemble scenes):
  // 1) Strictly exclude MC (from options.mcName & mvu_state)
  // 2) Focus on the active main scene (excluding brief trailing epilogue/cutaway cameos)
  // 3) Prioritize NPCs with direct dialogue or active interaction verbs (1-word & multi-word)
  //    plus trusted world/crew/dossier NPCs participating in the main scene
  const mcKeys = buildMcExclusionKeySet({ mcName, mvuState });
  const dossierNames = (npcDossiers || []).map((d) => d.name).filter(Boolean);
  const mvuNpcNames = extractNpcNamesFromMvuState(mvuState);
  const trustedNpcPool = filterScratchpadPresentNpcs(
    [...dossierNames, ...mvuNpcNames, ...knownNames, ...presentNpcsHint],
    { mcName, mvuState, maxItems: 72 },
  );

  const mainSceneText =
    extractMainSceneTextForScratchpad(assistantText || '', {
      mcName,
      mvuState,
      isCutawayNpcScene,
    }) ||
    cleanAssistantParagraphs.join('\n') ||
    combined;

  const activeSpeakersInMainScene = detectSpeakerNamesInText(
    mainSceneText,
    mcKeys,
    WORKING_SCRATCHPAD_MAX_NPCS,
    trustedNpcPool,
  );
  const trustedNpcsInMainScene = matchCandidatesWordBoundary(
    mainSceneText,
    trustedNpcPool,
    mcKeys,
    WORKING_SCRATCHPAD_MAX_NPCS,
  );
  const midSentenceNpcsInMainScene = detectMidSentenceProperNamesInText(
    mainSceneText,
    mcKeys,
    WORKING_SCRATCHPAD_MAX_NPCS,
    {
      trustedNpcPool,
      locationTexts: [
        cleanDefaultLoc,
        extractLocationFromMvuState(mvuState, assistantText),
      ].filter(Boolean),
    },
  );
  const trustedNpcsInUserAction = cleanUser
    ? matchCandidatesWordBoundary(
        cleanUser,
        trustedNpcPool,
        mcKeys,
        WORKING_SCRATCHPAD_MAX_NPCS,
      )
    : [];
  const primaryMainSceneNpcs = filterScratchpadPresentNpcs(
    [
      ...activeSpeakersInMainScene,
      ...trustedNpcsInMainScene,
      ...midSentenceNpcsInMainScene,
      ...trustedNpcsInUserAction,
    ],
    {
      mcName,
      mvuState,
      maxItems: WORKING_SCRATCHPAD_MAX_NPCS,
    },
  );
  const filteredHintNpcs =
    primaryMainSceneNpcs.length === 0
      ? filterScratchpadPresentNpcs(presentNpcsHint, {
          mcName,
          mvuState,
          maxItems: WORKING_SCRATCHPAD_MAX_NPCS,
        })
      : [];

  const presentNpcs = filterScratchpadPresentNpcs(
    [...primaryMainSceneNpcs, ...filteredHintNpcs],
    {
      mcName,
      mvuState,
      maxItems: WORKING_SCRATCHPAD_MAX_NPCS,
    },
  );

  // c) Active Items / Weapons changed or drawn (high-precision only; empty if no real item change)
  const activeItems = extractHighPrecisionActiveItems({
    text: combined,
    mvuState,
  });

  // d) Active Promises / Deals
  const promiseCueSentences = sentences.filter((s) =>
    /\b(?:hứa|thề|giao\s*kèo|chốt\s*kèo|hẹn|đồng\s*ý|thỏa\s*thuận|cam\s*kết|trả\s*nợ|bồi\s*thường|điều\s*kiện|cá\s*cược)\b/i.test(
      s,
    ),
  );
  const activePromises = sanitizeScratchpadShortList(
    [...promiseCueSentences.map((s) => trimClean(s, 140)), ...prevClean.activePromises],
    WORKING_SCRATCHPAD_MAX_PROMISES,
    145,
  );

  // Dual-layer [Tầng Trong Game (VR)] & [Tầng Đời Thực (IRL)] for Extended VRMMO mode
  let vrLayer = prevClean.vrLayer || '';
  let irlLayer = prevClean.irlLayer || '';
  if (extendedVrMode) {
    const eid =
      mvuState &&
      typeof mvuState === 'object' &&
      (mvuState as Record<string, unknown>).eidolonVrmmo &&
      typeof (mvuState as Record<string, unknown>).eidolonVrmmo === 'object'
        ? ((mvuState as Record<string, unknown>).eidolonVrmmo as Record<string, unknown>)
        : null;
    const isLoggedOutCue =
      eid?.inGame === false ||
      /\b(?:đăng\s*xuất|thoát\s*game|rời\s*khoang\s*vr|tháo\s*mũ\s*vr|ngắt\s*kết\s*nối|ngoài\s*đời\s*thực)\b/i.test(
        combined,
      );
    const isLoggedInCue =
      eid?.inGame === true ||
      /\b(?:đăng\s*nhập|vào\s*game|trong\s*game|phó\s*bản|tông\s*môn|bản\s*đồ|tổ\s*đội|bang\s*hội|nhiệm\s*vụ)\b/i.test(
        combined,
      );
    const vrLocFromMvu =
      (typeof eid?.currentLocation === 'string' && eid.currentLocation.trim()) ||
      (typeof eid?.starterVillage === 'string' && eid.starterVillage.trim()) ||
      cleanDefaultLoc;
    const irlLocFromMvu =
      typeof eid?.realWorldLocation === 'string' ? eid.realWorldLocation.trim() : '';
    const irlCashFromMvu =
      typeof eid?.realCashLabel === 'string' ? eid.realCashLabel.trim() : '';
    const irlDateFromMvu =
      typeof eid?.realDateLabel === 'string' ? eid.realDateLabel.trim() : '';

    if (!isCutawayNpcScene && (!isLoggedOutCue || !vrLayer)) {
      const vrParts = [
        vrLocFromMvu ? `Vị trí VR: ${vrLocFromMvu}` : '',
        !isLoggedOutCue && immediateGoal ? `Mục tiêu/nhiệm vụ: ${immediateGoal}` : '',
        !isLoggedOutCue && presentNpcs.length
          ? `Tổ đội/NPC đi cùng: ${presentNpcs.join(', ')}`
          : '',
      ].filter(Boolean);
      if (vrParts.length > 0) {
        vrLayer = trimClean(vrParts.join(' · '), 460);
      }
    }
    if (!vrLayer) {
      vrLayer = trimClean(
        prevClean.vrLayer ||
          mcLocationAndStatus ||
          'Chưa ghi nhận chi tiết vị trí/nhiệm vụ trong game VR',
        460,
      );
    }

    const irlCueSentence = sentences.find((s) =>
      /\b(?:đăng\s*xuất|khoang\s*vr|thiết\s*bị\s*vr|đời\s*thực|tiền\s*mặt|ngân\s*hàng|tiền\s*thuê|công\s*việc|cuộc\s*hẹn|điện\s*thoại|bệnh\s*viện|gia\s*đình)\b/i.test(
        s,
      ),
    );
    const connState = isLoggedOutCue
      ? 'Đã đăng xuất khỏi khoang/thiết bị VR (đang ở ngoài đời thực)'
      : isLoggedInCue
        ? 'Đang online kết nối trong khoang/thiết bị VR'
        : '';
    const irlParts = [
      connState,
      irlLocFromMvu ? `Nơi ở/vị trí IRL: ${irlLocFromMvu}` : '',
      irlDateFromMvu ? `Thời gian IRL: ${irlDateFromMvu}` : '',
      irlCashFromMvu ? `Tài chính IRL: ${irlCashFromMvu}` : '',
      !isCutawayNpcScene && irlCueSentence
        ? trimClean(irlCueSentence, 180)
        : '',
    ].filter(Boolean);
    if (irlParts.length > 0) {
      irlLayer = trimClean(irlParts.join(' · '), 460);
    } else if (!irlLayer) {
      irlLayer =
        'Đang kết nối trong khoang/thiết bị VR · Chưa ghi nhận cuộc hẹn/biến động đời thực mới';
    }
  }

  const presentKeySetLocal = new Set(
    presentNpcs.map((n) => normalizeCharacterKey(n)),
  );
  const absentNpcs = filterScratchpadPresentNpcs(
    prevClean.presentNpcs.filter(
      (n) => !presentKeySetLocal.has(normalizeCharacterKey(n)),
    ),
    {
      mcName,
      mvuState,
      maxItems: WORKING_SCRATCHPAD_MAX_NPCS,
    },
  );
  const currentTimeAndLocation = cleanDefaultLoc
    ? `Tại ${cleanDefaultLoc}`
    : prevClean.currentTimeAndLocation || '';

  return sanitizeWorkingScratchpad({
    ...(currentTimeAndLocation ? { currentTimeAndLocation } : {}),
    mcLocationAndStatus,
    ...(extendedVrMode ? { vrLayer, irlLayer } : {}),
    immediateGoal,
    presentNpcs,
    ...(absentNpcs.length ? { absentNpcs } : {}),
    activeItems,
    activePromises,
    lastTurnNumber: turnNumber,
    updatedAt: Date.now(),
  });
}

function accumulateCompleteSentences(
  sentences: string[],
  maxChars: number,
  maxSentences = 8,
): string {
  const picked: string[] = [];
  let totalLen = 0;
  for (const s of sentences) {
    const clean = String(s || '').replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const nextLen = totalLen ? totalLen + 1 + clean.length : clean.length;
    if (picked.length > 0 && (nextLen > maxChars || picked.length >= maxSentences)) {
      break;
    }
    picked.push(clean);
    totalLen = nextLen;
  }
  return picked.join(' ').trim();
}

function extractDialogueAndCommitmentSnippetForPage(
  rawCleanProse: string,
  excludeText: string,
  maxChars = 1150,
): string {
  const sentences = splitSentencesSafe(rawCleanProse).filter((s) => s.length >= 14);
  if (!sentences.length) return '';
  const excludeKey = normalizeMemoryTextKey(excludeText);
  const scored = sentences
    .map((sent, idx) => {
      let weight = 0;
      if (DIALOGUE_QUOTE_RE.test(sent)) weight += 6;
      if (PLOT_DEAL_AGREEMENT_RE.test(sent)) weight += 5;
      if (TURNING_POINT_RELATIONSHIP_SECRET_RE.test(sent)) weight += 4;
      if (PLOT_CONFRONTATION_RE.test(sent)) weight += 3;
      if (PLOT_MOVEMENT_TURN_RE.test(sent)) weight += 2;
      const sentNorm = normalizeMemoryTextKey(sent);
      const isAlreadyCovered =
        sentNorm.length >= 24 && excludeKey.includes(sentNorm.slice(0, 32));
      if (isAlreadyCovered) weight -= 3;
      return { sent, idx, weight };
    })
    .filter((x) => x.weight >= 3)
    .sort((a, b) => b.weight - a.weight || a.idx - b.idx);

  const chosen = scored
    .slice(0, 6)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sent);
  if (!chosen.length) {
    const midSents = sentences
      .slice(Math.floor(sentences.length * 0.2), Math.ceil(sentences.length * 0.85))
      .filter((s) => {
        const sn = normalizeMemoryTextKey(s);
        return sn.length >= 20 && !excludeKey.includes(sn.slice(0, 28));
      });
    return accumulateCompleteSentences(midSents, maxChars, 4);
  }
  // Ghép trọn câu thoại / cam kết hoàn chỉnh, TUYỆT ĐỐI không cắt cụt giữa câu
  return accumulateCompleteSentences(chosen, maxChars, 6);
}

const INTEL_LORE_AND_GOAL_RE =
  /\b(?:bí\s*mật|tình\s*báo|manh\s*mối|chân\s*tướng|sự\s*thật|tiết\s*lộ|phát\s*hiện|ẩn\s*tàng|truyền\s*thuyết|lịch\s*sử|quy\s*luật|thế\s*lực|âm\s*mưu|kế\s*hoạch|mục\s*tiêu|quyết\s*định|dự\s*định|sắp\s*tới|tiếp\s*theo|lên\s*đường|tiến\s*vào|điều\s*tra|tìm\s*hiểu|tìm\s*kiếm|nhiệm\s*vụ\s*ẩn|bí\s*cảnh|phó\s*bản|cảnh\s*báo|lời\s*đồn|tin\s*tức|thông\s*tin)\b/iu;

/**
 * Extracts newly revealed world lore / hidden intel / next decisions & goals for the 5-page journal.
 * Strictly excludes MVU/HUD stats, HP/MP, EXP, Lv, weapon durability, rewards, and currency deltas.
 */
function extractIntelAndGoalSnippetForPage(
  cleanProse: string,
  excludeText: string,
  maxChars = 850,
): string {
  const sentences = splitSentencesSafe(cleanProse).filter(
    (s) => s.length >= 16 && !isMvuHudOrStatLine(s),
  );
  if (!sentences.length) return '';
  const excludeKey = normalizeMemoryTextKey(excludeText);
  const scored = sentences
    .map((sent, idx) => {
      let weight = 0;
      if (INTEL_LORE_AND_GOAL_RE.test(sent)) weight += 5;
      if (TURNING_POINT_RELATIONSHIP_SECRET_RE.test(sent)) weight += 3;
      if (PLOT_MOVEMENT_TURN_RE.test(sent)) weight += 2;
      // Favor closing decisions / next-step hooks in the final 30% of the page
      if (idx >= Math.floor(sentences.length * 0.7)) weight += 2;
      const sentNorm = normalizeMemoryTextKey(sent);
      if (sentNorm.length >= 24 && excludeKey.includes(sentNorm.slice(0, 32))) {
        weight -= 4;
      }
      return { sent, idx, weight };
    })
    .filter((x) => x.weight >= 3)
    .sort((a, b) => b.weight - a.weight || a.idx - b.idx);

  const chosen = scored
    .slice(0, 4)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sent);
  if (!chosen.length) {
    // Take closing 1–2 intact narrative sentences not already repeated
    const tail = sentences
      .slice(-3)
      .filter((s) => {
        const sn = normalizeMemoryTextKey(s);
        return sn.length >= 20 && !excludeKey.includes(sn.slice(0, 28));
      });
    return accumulateCompleteSentences(tail, maxChars, 2);
  }
  return accumulateCompleteSentences(chosen, maxChars, 4);
}

export function buildLocalMicroJournalEntry(options: {
  fromPage: number;
  toPage: number;
  turns: Turn[];
  knownNames?: string[];
  extendedVrMode?: boolean;
}): MicroJournalEntry {
  const {
    fromPage,
    toPage,
    turns,
    knownNames = [],
  } = options;
  const slice = turns.slice(Math.max(0, fromPage - 1), Math.max(0, toPage));
  const bullets: string[] = [];
  const allActors = new Set<string>();

  for (let i = 0; i < slice.length; i += 1) {
    const t = slice[i];
    if (!t) continue;
    const pageNum = fromPage + i;
    const rawAssist = String(t.assistant || '');
    const fullCleanAssist = cleanNarrativePreserveParagraphs(rawAssist);
    // Viết dài, chi tiết (~200–350 chữ/trang) cho MỌI thế giới — không cắt cụt câu hay lời thoại, lọc sạch MVU/HUD
    const cleanAssist = extractPagePlotSummaryPreserveParagraphs(rawAssist, {
      knownNames,
      minChars: 850,
      maxChars: 1500,
    });
    const cleanUser = cleanNarrativePreserveParagraphs(t.user || '')
      .replace(/\s+/g, ' ')
      .trim();
    const pageActors = detectMentionedEntities(
      `${cleanUser} ${fullCleanAssist || cleanAssist}`,
      knownNames,
      14,
    );
    for (const name of pageActors) {
      allActors.add(name);
    }
    const pageLoc =
      extractLocationFromMvuState(undefined, rawAssist) ||
      extractGeographicalLocationFromParagraph(fullCleanAssist || cleanAssist) ||
      '';

    if (cleanAssist || cleanUser) {
      const body =
        cleanAssist ||
        extractPagePlotSummaryPreserveParagraphs(cleanUser, {
          knownNames,
          minChars: 350,
          maxChars: 750,
        });
      if (body) {
        const locPart = pageLoc ? ` (Địa điểm: ${pageLoc})` : '';
        bullets.push(`Trang ${pageNum} — Diễn biến & Địa điểm${locPart}: ${body}`);
      }

      const dialogueSnippet = extractDialogueAndCommitmentSnippetForPage(
        fullCleanAssist || cleanUser,
        body,
        1150,
      );
      if (dialogueSnippet) {
        bullets.push(
          `Trang ${pageNum} — Lời thoại & Cam kết: ${dialogueSnippet}`,
        );
      }

      const intelAndGoalSnippet = extractIntelAndGoalSnippetForPage(
        fullCleanAssist || cleanUser,
        `${body} ${dialogueSnippet}`,
        850,
      );
      const presentLabel = `[Có mặt: ${pageActors.join(', ') || 'Chưa ghi nhận rõ'}]`;
      if (intelAndGoalSnippet || pageActors.length > 0) {
        bullets.push(
          `Trang ${pageNum} — Tình báo, Mục tiêu & Nhân sự: ${intelAndGoalSnippet ? `${intelAndGoalSnippet} ` : ''}${presentLabel}`,
        );
      }
    }
  }
  if (allActors.size > 0) {
    bullets.push(
      `Tổng hợp nhân vật xuất hiện trong chặng (đầy đủ tên): ${Array.from(allActors).slice(0, 20).join(', ')}.`,
    );
  }
  if (!bullets.length) {
    bullets.push(`Diễn biến chặng Trang ${fromPage}–${toPage}.`);
  }
  // Giữ nguyên toàn bộ nội dung từng gạch đầu dòng (TUYỆT ĐỐI không cắt cứng .slice / trimClean)
  return {
    id: `micro_${fromPage}_${toPage}_${Date.now()}`,
    fromPage,
    toPage,
    bullets,
    createdAt: Date.now(),
  };
}

export function buildLocalMacroChapterSummary(options: {
  chapterIndex: number;
  sourceMicros: MicroJournalEntry[];
  extendedVrMode?: boolean;
}): MacroJournalEntry {
  const ordered = [...options.sourceMicros].sort(
    (a, b) => a.fromPage - b.fromPage,
  );
  const fromPage = ordered[0]?.fromPage || 1;
  const toPage = ordered[ordered.length - 1]?.toPage || fromPage;
  // Preserve ALL event lines across all 5 micro stages (= all 25 pages intact), stripping only technical tags/MVU HUD
  const stageBlocks = ordered
    .map((m) => {
      const cleanedLines = (m.bullets || [])
        .map((b) =>
          cleanJournalSummaryArtifactText(cleanNarrativePreserveParagraphs(b))
            .replace(/\s+/g, ' ')
            .trim(),
        )
        .filter((l) => Boolean(l) && !isPureMvuStatJournalBullet(l));
      if (!cleanedLines.length) return '';
      return `[Chặng Tr. ${m.fromPage}–${m.toPage}]\n${cleanedLines.map((l) => `• ${l}`).join('\n')}`;
    })
    .filter(Boolean)
    .join('\n\n');
  return {
    id: `macro_${options.chapterIndex}_${fromPage}_${toPage}_${Date.now()}`,
    chapterIndex: options.chapterIndex,
    fromPage,
    toPage,
    title: `Chương ${options.chapterIndex} (Tr. ${fromPage}–${toPage})`,
    summary: trimCleanMultiline(
      stageBlocks || `Tổng hợp diễn biến từ Trang ${fromPage} đến Trang ${toPage}.`,
      80000,
    ),
    sourceMicros: ordered,
    createdAt: Date.now(),
  };
}

// ============================================================================
// HYBRID LONG-TERM MEMORY SHARDS (INDEXEDDB `longTermMemories` + BM25 + VECTOR)
// ============================================================================

export interface LongTermMemorySearchHit {
  shard: LongTermMemoryShard;
  score: number;
  cosineScore: number;
  bm25Score: number;
  metadataBoost: number;
  source: 'hybrid' | 'bm25_keyword';
  isAdjacentNeighbor?: boolean;
}

const NON_LOCATION_EXACT_KEYS = new Set([
  'that nghiep',
  'vo nghe',
  'khong nghe',
  'chua co viec',
  'lao dong tu do',
  'tu do',
  'tan tu',
  'sinh vien',
  'hoc sinh',
  'nhan vien',
  'cong nhan',
  'giao vien',
  'bac si',
  'ky su',
  'lap trinh vien',
  'tai xe',
  'shipper',
  'noi mon de tu',
  'ngoai mon de tu',
  'tap dich',
  'khong ro',
  'chua ro',
  'chua ro vi tri',
  'chua ro dia diem',
  'chua co vi tri',
  'khong ro vi tri',
  'khong ro dia diem',
  'chua xac dinh',
  'khong co',
  'none',
  'null',
  'undefined',
  'n a',
]);

const NON_LOCATION_BIO_OR_TITLE_RE =
  /\b(?:truy\s*nã|mức\s*truy\s*nã|tiền\s*thưởng|beli|belly|hải\s*tặc\s*độc\s*hành|độc\s*hành|người\s*sở\s*hữu|sở\s*hữu|trái\s*ác\s*quỷ|thức\s*tỉnh|hệ\s*(?:zoan|logia|paramecia)|haki\s*(?:bá\s*vương|vũ\s*trang|quan\s*sát)|cảnh\s*giới|tu\s*vi|cấp\s*độ|danh\s*hiệu|thân\s*phận|chức\s*danh|nghề\s*nghiệp|vai\s*trò|thành\s*viên\s*băng|thuyền\s*trưởng\s*băng|sức\s*mạnh|chiến\s*lực|tỷ\s*(?:beli|belly)|triệu\s*(?:beli|belly)|hp\s*[:/]|mp\s*[:/]|đang\s*đi\s*cùng|đạo\s*lữ|người\s*yêu|bà\s*xã|phu\s*quân)\b/iu;

export function isInvalidProfessionOrStatusLocation(
  raw?: string | null,
): boolean {
  const str = String(raw || '').trim();
  if (!str) return true;
  const stripped = str
    .replace(
      /^(?:Vị\s*trí(?:\s*hiện\s*tại)?|Địa\s*điểm(?:\s*hiện\s*tại)?|Nơi\s*ở|Khu\s*vực(?:\s*hiện\s*tại)?|Nghề\s*nghiệp|Thân\s*phận|Chức\s*nghiệp)\s*[:：]\s*/i,
      '',
    )
    .trim();
  const norm = normalizeMemoryTextKey(stripped);
  if (!norm || norm.length < 2) return true;
  if (NON_LOCATION_EXACT_KEYS.has(norm)) return true;
  if (NON_LOCATION_BIO_OR_TITLE_RE.test(stripped)) return true;
  if (
    /^(?:nghe\s+nghiep|than\s+phan|chuc\s+nghiep|cong\s+viec|danh\s+hieu|canh\s+gioi|tu\s+vi|trang\s+thai)\b/.test(
      normalizeMemoryTextKey(str),
    )
  ) {
    return true;
  }
  if (/^that\s+nghiep\b/.test(norm)) return true;
  // Reject long biography/status sentences (> 96 chars or > 11 words with sentence punctuation)
  const wordCount = norm.split(' ').filter(Boolean).length;
  if (stripped.length > 96 || (wordCount > 11 && /[·•.!?]/.test(stripped))) {
    return true;
  }
  return false;
}

export function sanitizeMemoryLocation(
  raw?: string | null,
  maxLen = 88,
): string {
  const rawStr = String(raw || '')
    .replace(
      /^(?:Vị\s*trí(?:\s*hiện\s*tại)?|Địa\s*điểm(?:\s*hiện\s*tại)?|Nơi\s*ở|Khu\s*vực(?:\s*hiện\s*tại)?)\s*[:：]\s*/i,
      '',
    )
    .replace(
      /\s*\|\s*(?:Nghề\s*nghiệp|Thân\s*phận|Chức\s*nghiệp|Cảnh\s*giới|Trạng\s*thái|Tài\s*sản)[\s\S]*$/i,
      '',
    )
    .trim();
  const cleaned = trimClean(rawStr, maxLen);
  if (!cleaned || isInvalidProfessionOrStatusLocation(cleaned)) return '';
  return cleaned;
}

function readLocationCandidateFromMvuObject(mvuObj: unknown): string {
  if (!mvuObj || typeof mvuObj !== 'object') return '';
  const m = mvuObj as Record<string, unknown>;
  const candidates: unknown[] = [];

  const eid =
    m.eidolonVrmmo && typeof m.eidolonVrmmo === 'object'
      ? (m.eidolonVrmmo as Record<string, unknown>)
      : null;
  if (eid) {
    if (eid.inGame === false) {
      candidates.push(
        eid.realWorldLocation,
        eid.currentLocation,
        eid.location,
        eid.starterVillage,
      );
    } else {
      candidates.push(
        eid.currentLocation,
        eid.location,
        eid.currentZone,
        eid.zone,
        eid.area,
        eid.starterVillage,
        eid.sect,
        eid.realWorldLocation,
      );
    }
  }

  for (const subKey of [
    'vitals',
    'worldState',
    'differentLife',
    'realWorldSim',
    'apocalypse',
    'kairoStudio',
    'xianxia',
  ]) {
    const sub =
      m[subKey] && typeof m[subKey] === 'object'
        ? (m[subKey] as Record<string, unknown>)
        : null;
    if (sub) {
      candidates.push(
        sub.currentLocation,
        sub.location,
        sub.sceneLocation,
        sub.area,
        sub.region,
        sub.address,
      );
    }
  }

  candidates.push(
    m.currentLocation,
    m.location,
    m.sceneLocation,
    m.realWorldLocation,
  );

  for (const cand of candidates) {
    if (typeof cand !== 'string') continue;
    const valid = sanitizeMemoryLocation(cand, 88);
    if (valid) return valid;
  }
  return '';
}

export function extractLocationFromMvuState(
  mvuState: unknown,
  assistantText?: string,
): string {
  const fromObj = readLocationCandidateFromMvuObject(mvuState);
  if (fromObj) return fromObj;

  const rawAssist = String(assistantText || '');
  if (!rawAssist.trim()) return '';

  const mvuTagMatch = rawAssist.match(
    /<mvu_state\b[^>]*>([\s\S]*?)<\/mvu_state\s*>/i,
  );
  if (mvuTagMatch?.[1]) {
    try {
      const parsed = JSON.parse(mvuTagMatch[1].trim());
      const fromTag = readLocationCandidateFromMvuObject(parsed);
      if (fromTag) return fromTag;
    } catch {
      // ignore malformed mvu_state JSON in raw text
    }
  }

  const hudLocMatch = rawAssist.match(
    /(?:^|\n)\s*📍\s*(?:Vị\s*trí(?:\s*hiện\s*tại)?|Địa\s*điểm(?:\s*hiện\s*tại)?|Nơi\s*ở|Khu\s*vực(?:\s*hiện\s*tại)?)\s*[:：]\s*([^\n]+)/i,
  );
  if (hudLocMatch?.[1]) {
    const cleanHudLoc = sanitizeMemoryLocation(hudLocMatch[1], 88);
    if (cleanHudLoc) return cleanHudLoc;
  }

  return '';
}

export function sanitizeLongTermMemoryShard(
  raw: Partial<LongTermMemoryShard> | null | undefined,
  fallbackSessionId = '',
  options?: {
    mcName?: string;
    mcAliases?: string[];
    mvuState?: unknown;
  },
): LongTermMemoryShard | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawContent = String(raw.content || '');
  if (containsBrokenOrPollutedPresetXml(rawContent)) return null;
  const cleanedRaw = cleanNarrativePreserveParagraphs(
    cleanJournalSummaryArtifactText(rawContent),
  );
  if (
    !cleanedRaw ||
    isTrivialTransactionOrAddressClutter(cleanedRaw) ||
    isTrivialDailyLifeOrLyricGarbage(cleanedRaw)
  ) {
    return null;
  }
  // Nới giới hạn ký tự lên 5.600 ký tự để chứa trọn mảnh ký ức 600–800 chữ (không bao giờ cắt ngang câu)
  const content = trimCleanMultiline(cleanedRaw, 5600);
  if (content.length < 12) return null;
  const pageNumber =
    typeof raw.pageNumber === 'number' && Number.isFinite(raw.pageNumber)
      ? Math.max(1, Math.floor(raw.pageNumber))
      : 1;
  const sessionId = String(raw.sessionId || fallbackSessionId || '').trim();
  const location = sanitizeMemoryLocation(raw.location, 88) || undefined;
  const eventTimeLabel =
    trimClean(
      cleanJournalSummaryArtifactText(String(raw.eventTimeLabel || '')),
      80,
    ) || undefined;
  const npcs = sanitizeEntityList(raw.npcs, 12).filter(
    (n) => !isGarbageOrFakeNpcName(n),
  );
  const npcKeySet = new Set(npcs.map((n) => normalizeCharacterKey(n)));
  const absentNpcs = sanitizeEntityList(raw.absentNpcs, 12).filter(
    (n) => !isGarbageOrFakeNpcName(n) && !npcKeySet.has(normalizeCharacterKey(n)),
  );

  const mvuMcAliases = options?.mvuState
    ? extractAllMcAliasesFromMvuState(options.mvuState)
    : [];
  const resolvedMcName =
    String(options?.mcName || '').trim() || mvuMcAliases[0] || '';
  const mergedMcAliases = Array.from(
    new Set([...(options?.mcAliases || []), ...mvuMcAliases]),
  ).filter(Boolean);
  const isCutaway = /^\[Tuyến NPC:/i.test(content);

  const rawKeywordsInput = Array.isArray(raw.keywords)
    ? raw.keywords.map((k) => String(k || '').replace(/^#+/, '').trim()).filter(Boolean)
    : [];
  const filteredProvidedKw = filterAndDeduplicateShardKeywords(rawKeywordsInput, {
    knownEntities: [...npcs, ...(location ? [location] : [])],
    mcName: resolvedMcName,
    mcAliases: mergedMcAliases,
    isCutaway,
    maxKeywords: 8,
  });
  const keywords =
    filteredProvidedKw.length > 0
      ? filteredProvidedKw
      : extractProperNounKeywords(
          `${location || ''} ${content}`,
          npcs,
          6,
          {
            mcName: resolvedMcName,
            mcAliases: mergedMcAliases,
            isCutaway,
          },
        );
  const impRaw =
    typeof raw.importance === 'number' && Number.isFinite(raw.importance)
      ? Math.round(raw.importance)
      : 3;
  const importance = Math.min(5, Math.max(1, impRaw)) as LongTermShardImportance;
  const vector = Array.isArray(raw.vector)
    ? raw.vector.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : undefined;
  const nowTs = Date.now();
  return {
    id:
      String(raw.id || '').trim() ||
      `ltm_${pageNumber}_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
    sessionId,
    pageNumber,
    content,
    ...(location ? { location } : {}),
    ...(eventTimeLabel ? { eventTimeLabel } : {}),
    ...(npcs.length > 0 ? { npcs } : {}),
    ...(absentNpcs.length > 0 ? { absentNpcs } : {}),
    ...(keywords.length > 0 ? { keywords } : {}),
    importance,
    ...(vector && vector.length > 0 ? { vector } : {}),
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : nowTs,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : nowTs,
  };
}

export function sanitizeLongTermShardList(
  raw: unknown,
  fallbackSessionId = '',
  options?: {
    mcName?: string;
    mcAliases?: string[];
    mvuState?: unknown;
  },
): LongTermMemoryShard[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, LongTermMemoryShard>();
  for (const item of raw) {
    const clean = sanitizeLongTermMemoryShard(
      item as Partial<LongTermMemoryShard>,
      fallbackSessionId,
      options,
    );
    if (!clean) continue;
    const prev = byId.get(clean.id);
    if (!prev || (clean.updatedAt || 0) >= (prev.updatedAt || 0)) {
      byId.set(clean.id, clean);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => a.pageNumber - b.pageNumber || (a.createdAt || 0) - (b.createdAt || 0))
    .slice(-MAX_LONG_TERM_SHARDS_PER_SESSION);
}

export function stripVectorsFromLongTermShards(
  shards: LongTermMemoryShard[],
): LongTermMemoryShard[] {
  return (shards || []).map((s) => {
    if (!s.vector) return s;
    const copy = { ...s };
    delete copy.vector;
    return copy;
  });
}

export function mergeLongTermShardsWithFallback(
  primary: LongTermMemoryShard[],
  secondary: LongTermMemoryShard[],
  sessionId = '',
  options?: {
    mcName?: string;
    mcAliases?: string[];
    mvuState?: unknown;
  },
): LongTermMemoryShard[] {
  const map = new Map<string, LongTermMemoryShard>();
  for (const s of [...(secondary || []), ...(primary || [])]) {
    const clean = sanitizeLongTermMemoryShard(s, sessionId, options);
    if (!clean) continue;
    const prev = map.get(clean.id);
    if (!prev) {
      map.set(clean.id, clean);
    } else {
      const mergedVec =
        clean.vector && clean.vector.length > 0 ? clean.vector : prev.vector;
      const useNewer = (clean.updatedAt || 0) >= (prev.updatedAt || 0);
      map.set(clean.id, {
        ...(useNewer ? clean : prev),
        ...(mergedVec && mergedVec.length > 0 ? { vector: mergedVec } : {}),
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => a.pageNumber - b.pageNumber || (a.createdAt || 0) - (b.createdAt || 0))
    .slice(-MAX_LONG_TERM_SHARDS_PER_SESSION);
}

export async function getLongTermMemoriesBySession(
  sessionId: string,
): Promise<LongTermMemoryShard[]> {
  const cleanSession = String(sessionId || '').trim();
  if (!cleanSession) return [];

  const db = await openVectorRagDatabase();
  if (!db || !db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
    return Array.from(memoryFallbackLongTermStore.values())
      .filter((s) => s.sessionId === cleanSession)
      .sort((a, b) => a.pageNumber - b.pageNumber || a.createdAt - b.createdAt);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readonly');
      const store = tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME);
      const req = store.indexNames.contains('sessionId')
        ? store.index('sessionId').getAll(cleanSession)
        : store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result)
          ? (req.result as LongTermMemoryShard[]).filter(
              (r) => !r?.sessionId || r.sessionId === cleanSession,
            )
          : [];
        const sanitized = sanitizeLongTermShardList(rows, cleanSession);
        for (const item of sanitized) {
          memoryFallbackLongTermStore.set(item.id, item);
        }
        resolve(sanitized);
      };
      req.onerror = () =>
        resolve(
          Array.from(memoryFallbackLongTermStore.values())
            .filter((s) => s.sessionId === cleanSession)
            .sort((a, b) => a.pageNumber - b.pageNumber || a.createdAt - b.createdAt),
        );
    } catch {
      resolve([]);
    }
  });
}

export async function upsertLongTermMemoryShards(
  shards: LongTermMemoryShard[],
): Promise<void> {
  const valid = sanitizeLongTermShardList(shards);
  if (!valid.length) return;

  for (const item of valid) {
    if (!item.sessionId) continue;
    memoryFallbackLongTermStore.set(item.id, item);
  }

  const db = await openVectorRagDatabase();
  if (!db || !db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readwrite');
      const store = tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME);
      for (const item of valid) {
        if (!item.sessionId) continue;
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  // Mobile storage cap per session
  try {
    const sessionId = valid[0]?.sessionId;
    if (!sessionId) return;
    const all = await getLongTermMemoriesBySession(sessionId);
    if (all.length > MAX_LONG_TERM_SHARDS_PER_SESSION) {
      const byPriorityDesc = [...all].sort(
        (a, b) =>
          (b.importance || 3) - (a.importance || 3) ||
          b.pageNumber - a.pageNumber ||
          (b.updatedAt || 0) - (a.updatedAt || 0),
      );
      const toRemove = byPriorityDesc.slice(MAX_LONG_TERM_SHARDS_PER_SESSION);
      const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readwrite');
      const store = tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME);
      for (const victim of toRemove) {
        store.delete(victim.id);
        memoryFallbackLongTermStore.delete(victim.id);
      }
    }
  } catch {
    // ignore cleanup errors
  }
}

export async function deleteLongTermMemoryShardById(
  shardId: string,
): Promise<void> {
  const cleanId = String(shardId || '').trim();
  if (!cleanId) return;
  memoryFallbackLongTermStore.delete(cleanId);

  const db = await openVectorRagDatabase();
  if (!db || !db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readwrite');
      tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME).delete(cleanId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteLongTermMemoriesFromPage(
  sessionId: string,
  fromPageNumber: number,
): Promise<void> {
  const cleanSession = String(sessionId || '').trim();
  const minPage = Math.max(1, Math.floor(fromPageNumber || 1));
  if (!cleanSession) return;

  for (const [id, item] of memoryFallbackLongTermStore.entries()) {
    if (item.sessionId === cleanSession && item.pageNumber >= minPage) {
      memoryFallbackLongTermStore.delete(id);
    }
  }

  const db = await openVectorRagDatabase();
  if (!db || !db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
    return;
  }

  const existing = await getLongTermMemoriesBySession(cleanSession);
  const victims = existing.filter((s) => s.pageNumber >= minPage);
  if (!victims.length) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readwrite');
      const store = tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME);
      for (const victim of victims) {
        store.delete(victim.id);
        memoryFallbackLongTermStore.delete(victim.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteLongTermMemoriesInRange(
  sessionId: string,
  fromPageInclusive: number,
  toPageInclusive: number,
): Promise<void> {
  const cleanSession = String(sessionId || '').trim();
  const minPage = Math.max(1, Math.floor(fromPageInclusive || 1));
  const maxPage = Math.max(minPage, Math.floor(toPageInclusive || minPage));
  if (!cleanSession) return;

  for (const [id, item] of memoryFallbackLongTermStore.entries()) {
    if (
      item.sessionId === cleanSession &&
      item.pageNumber >= minPage &&
      item.pageNumber <= maxPage
    ) {
      memoryFallbackLongTermStore.delete(id);
    }
  }

  const db = await openVectorRagDatabase();
  if (!db || !db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
    return;
  }

  const existing = await getLongTermMemoriesBySession(cleanSession);
  const victims = existing.filter(
    (s) => s.pageNumber >= minPage && s.pageNumber <= maxPage,
  );
  if (!victims.length) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readwrite');
      const store = tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME);
      for (const victim of victims) {
        store.delete(victim.id);
        memoryFallbackLongTermStore.delete(victim.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function replaceSessionLongTermMemories(
  sessionId: string,
  shards: LongTermMemoryShard[],
): Promise<void> {
  const cleanSession = String(sessionId || '').trim();
  if (!cleanSession) return;

  await deleteLongTermMemoriesFromPage(cleanSession, 1);
  const normalized = sanitizeLongTermShardList(
    (shards || []).map((s) => ({ ...s, sessionId: cleanSession })),
    cleanSession,
  );
  if (normalized.length > 0) {
    await upsertLongTermMemoryShards(normalized);
  }
}

function tokenizeBm25Terms(text: string): string[] {
  const norm = normalizeMemoryTextKey(text);
  if (!norm) return [];
  const raw = norm.split(' ');
  const out: string[] = [];
  for (const tok of raw) {
    if (tok.length < 2 || STOP_WORDS.has(tok)) continue;
    out.push(tok);
  }
  return out;
}

export function hybridRetrieveLongTermMemories(options: {
  shards: LongTermMemoryShard[];
  queryText: string;
  queryVector?: number[] | null;
  maxPageInclusive: number;
  topK?: number;
  maxChars?: number;
  includeAdjacentNeighbors?: boolean;
}): LongTermMemorySearchHit[] {
  const {
    shards,
    queryText,
    queryVector,
    maxPageInclusive,
    topK = 15,
    maxChars = 14000,
    includeAdjacentNeighbors = true,
  } = options;
  if (maxPageInclusive < 1 || !Array.isArray(shards) || shards.length === 0) {
    return [];
  }

  // Strictly restrict search to shards outside the 5-turn raw sliding window and filter out UI/receipt clutter
  const eligible = shards.filter(
    (s) =>
      s &&
      typeof s.pageNumber === 'number' &&
      s.pageNumber >= 1 &&
      s.pageNumber <= maxPageInclusive &&
      s.content &&
      s.content.trim().length >= 8 &&
      !isTrivialTransactionOrAddressClutter(s.content),
  );
  if (!eligible.length) return [];

  const qTerms = Array.from(new Set(tokenizeBm25Terms(queryText)));
  const normQueryPadded = ` ${normalizeMemoryTextKey(queryText)} `;
  const qVec = Array.isArray(queryVector) ? queryVector : [];

  // Precompute BM25 document frequency & average length over eligible corpus
  const docTokensList = eligible.map((s) =>
    tokenizeBm25Terms(
      [s.content, s.location || '', ...(s.npcs || []), ...(s.keywords || [])].join(' '),
    ),
  );
  const N = eligible.length;
  const avgDl =
    docTokensList.reduce((sum, arr) => sum + arr.length, 0) / Math.max(1, N);
  const dfMap = new Map<string, number>();
  for (const docTerms of docTokensList) {
    const uniq = new Set(docTerms);
    for (const term of qTerms) {
      if (uniq.has(term)) {
        dfMap.set(term, (dfMap.get(term) || 0) + 1);
      }
    }
  }

  const k1 = 1.2;
  const b = 0.75;
  const scored: LongTermMemorySearchHit[] = [];

  for (let i = 0; i < eligible.length; i += 1) {
    const shard = eligible[i];
    const docTerms = docTokensList[i];
    const dl = Math.max(1, docTerms.length);
    const tfMap = new Map<string, number>();
    for (const term of docTerms) {
      tfMap.set(term, (tfMap.get(term) || 0) + 1);
    }

    let rawBm25 = 0;
    for (const term of qTerms) {
      const tf = tfMap.get(term) || 0;
      if (tf === 0) continue;
      const df = dfMap.get(term) || 0;
      const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
      const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * dl) / Math.max(1, avgDl)));
      rawBm25 += idf * tfNorm;
    }
    const bm25Score = rawBm25 > 0 ? rawBm25 / (rawBm25 + 2.2) : 0;

    // Exact metadata / proper-noun / location / NPC / keyword boost
    let metaPoints = 0;
    const metaTags = [
      shard.location || '',
      ...(shard.npcs || []),
      ...(shard.keywords || []),
    ];
    for (const tag of metaTags) {
      const cleanTag = normalizeMemoryTextKey(tag);
      if (cleanTag.length < 2) continue;
      if (normQueryPadded.includes(` ${cleanTag} `)) {
        metaPoints += cleanTag.includes(' ') ? 0.36 : 0.22;
      } else if (cleanTag.length >= 4 && normQueryPadded.includes(cleanTag)) {
        metaPoints += 0.16;
      }
    }
    const metadataBoost = Math.min(1, metaPoints);

    const hasComparableVector =
      qVec.length > 0 &&
      Array.isArray(shard.vector) &&
      shard.vector.length === qVec.length;
    const cosineScore = hasComparableVector
      ? Math.max(0, Math.min(1, cosineSimilarity(qVec, shard.vector!)))
      : 0;

    const impNorm = Math.min(5, Math.max(1, shard.importance || 3)) / 5;
    const combinedScore = hasComparableVector && cosineScore > 0
      ? cosineScore * 0.50 + bm25Score * 0.28 + metadataBoost * 0.14 + impNorm * 0.08
      : bm25Score * 0.56 + metadataBoost * 0.30 + impNorm * 0.14;

    const passesRelevanceGate = hasComparableVector
      ? cosineScore >= 0.48 || bm25Score >= 0.18 || metadataBoost >= 0.18
      : bm25Score >= 0.16 || metadataBoost >= 0.18;

    if (!passesRelevanceGate) continue;

    scored.push({
      shard,
      score: combinedScore,
      cosineScore,
      bm25Score,
      metadataBoost,
      source: hasComparableVector && cosineScore > 0 ? 'hybrid' : 'bm25_keyword',
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (b.shard.importance || 3) - (a.shard.importance || 3) ||
      b.shard.pageNumber - a.shard.pageNumber,
  );

  // Pack Top-K primary shards within budget (leaving room for adjacent continuity neighbors)
  const estimateHitChars = (shard: LongTermMemoryShard) =>
    shard.content.length +
    (shard.location?.length || 0) +
    (shard.npcs?.join(', ').length || 0) +
    48;

  const primaryBudget = includeAdjacentNeighbors
    ? Math.floor(maxChars * 0.78)
    : maxChars;
  const picked: LongTermMemorySearchHit[] = [];
  const pickedIds = new Set<string>();
  let charAcc = 64;
  for (const hit of scored) {
    if (picked.length >= topK) break;
    const estLineChars = estimateHitChars(hit.shard);
    if (picked.length > 0 && charAcc + estLineChars > primaryBudget) continue;
    picked.push(hit);
    pickedIds.add(hit.shard.id);
    charAcc += estLineChars;
  }

  if (!includeAdjacentNeighbors || picked.length === 0) {
    return picked;
  }

  // Group eligible shards by pageNumber for O(1) adjacent neighbor lookup (`page + 1` preferred, else `page - 1`)
  const shardsByPage = new Map<number, LongTermMemoryShard[]>();
  for (const s of eligible) {
    const bucket = shardsByPage.get(s.pageNumber);
    if (bucket) bucket.push(s);
    else shardsByPage.set(s.pageNumber, [s]);
  }

  const getTagSet = (s: LongTermMemoryShard): Set<string> => {
    const out = new Set<string>();
    for (const raw of [s.location || '', ...(s.npcs || []), ...(s.keywords || [])]) {
      const k = normalizeMemoryTextKey(raw);
      if (k.length >= 2) out.add(k);
    }
    return out;
  };

  const scoreNeighborAffinity = (anchor: LongTermMemoryShard, cand: LongTermMemoryShard): number => {
    const anchorTags = getTagSet(anchor);
    let overlap = 0;
    for (const tag of getTagSet(cand)) {
      if (anchorTags.has(tag)) overlap += 1;
    }
    return overlap * 10 + (cand.importance || 3);
  };

  const maxNeighborsToAdd = Math.min(4, Math.max(2, Math.floor(topK / 2)));
  const attachedByAnchorId = new Map<string, { before?: LongTermMemorySearchHit; after?: LongTermMemorySearchHit }>();
  let addedNeighbors = 0;

  for (const anchorHit of picked) {
    if (addedNeighbors >= maxNeighborsToAdd) break;
    const anchorPage = anchorHit.shard.pageNumber;
    const candidatePages = [anchorPage + 1, anchorPage - 1].filter(
      (p) => p >= 1 && p <= maxPageInclusive,
    );

    let chosenNeighbor: LongTermMemoryShard | null = null;
    for (const targetPage of candidatePages) {
      const pageShards = (shardsByPage.get(targetPage) || []).filter(
        (cand) => !pickedIds.has(cand.id),
      );
      if (!pageShards.length) continue;
      pageShards.sort(
        (a, b) =>
          scoreNeighborAffinity(anchorHit.shard, b) -
            scoreNeighborAffinity(anchorHit.shard, a) ||
          (b.importance || 3) - (a.importance || 3),
      );
      const best = pageShards[0];
      const estChars = estimateHitChars(best);
      if (charAcc + estChars <= maxChars) {
        chosenNeighbor = best;
        break;
      }
    }

    if (!chosenNeighbor) continue;
    pickedIds.add(chosenNeighbor.id);
    charAcc += estimateHitChars(chosenNeighbor);
    addedNeighbors += 1;

    const neighborHit: LongTermMemorySearchHit = {
      shard: chosenNeighbor,
      score: Math.max(0.05, anchorHit.score * 0.92),
      cosineScore: 0,
      bm25Score: 0,
      metadataBoost: 0,
      source: anchorHit.source,
      isAdjacentNeighbor: true,
    };
    const slot = attachedByAnchorId.get(anchorHit.shard.id) || {};
    if (chosenNeighbor.pageNumber < anchorPage) {
      slot.before = neighborHit;
    } else {
      slot.after = neighborHit;
    }
    attachedByAnchorId.set(anchorHit.shard.id, slot);
  }

  // Emit primary hits with their adjacent neighbor placed immediately before (page - 1) or after (page + 1)
  const expanded: LongTermMemorySearchHit[] = [];
  for (const anchorHit of picked) {
    const slot = attachedByAnchorId.get(anchorHit.shard.id);
    if (slot?.before) expanded.push(slot.before);
    expanded.push(anchorHit);
    if (slot?.after) expanded.push(slot.after);
  }
  return expanded;
}

export function buildHybridLongTermRagPromptBlock(
  hits: LongTermMemorySearchHit[],
  options?: {
    maxItems?: number;
    maxShardChars?: number;
    extendedVrMode?: boolean;
  },
): string {
  if (!hits || hits.length === 0) return '';
  const maxItems = options?.maxItems ?? 15;
  const maxShardChars = options?.maxShardChars ?? 4800;
  const sliced = hits.slice(0, maxItems);
  const lines = sliced.map((h) => {
    const s = h.shard;
    const adjTag = h.isAdjacentNeighbor ? ' · Liền kề' : '';
    const timeTag = s.eventTimeLabel ? ` · ${s.eventTimeLabel}` : '';
    const locTag = s.location ? ` [${s.location}]` : '';
    const npcTag =
      s.npcs && s.npcs.length > 0 ? ` (Có mặt: ${s.npcs.join(', ')})` : '';
    const absentTag =
      s.absentNpcs && s.absentNpcs.length > 0
        ? ` (Vắng mặt / về trước: ${s.absentNpcs.join(', ')})`
        : '';
    const cleanParagraph = cleanNarrativePreserveParagraphs(s.content);
    return `- [Tr. ${s.pageNumber}${adjTag}${timeTag}]${locTag}${npcTag}${absentTag}: ${trimCleanMultiline(cleanParagraph, maxShardChars)}`;
  });
  return [
    options?.extendedVrMode
      ? `[NGĂN 2 · SỰ KIỆN CỐT TRUYỆN: KÝ ỨC DÀI HẠN ĐƯỢC GỢI NHỚ (CHẾ ĐỘ VRMMO · TOP ${sliced.length})]`
      : `[NGĂN 2 · SỰ KIỆN CỐT TRUYỆN: KÝ ỨC DÀI HẠN ĐƯỢC GỢI NHỚ (TOP ${sliced.length} ĐOẠN VĂN HOÀN CHỈNH + MẠCH LIỀN KỀ)]`,
    options?.extendedVrMode
      ? '(Chuỗi nhiệm vụ ẩn, trang bị/pháp bảo & phẩm cấp, công pháp/kỹ năng, tổ đội/bang hội, danh vọng và quan hệ VR/IRL liên quan trực tiếp tới bối cảnh hiện tại; CHỈ nhân vật có tên trong "Có mặt" mới nhớ sự kiện tương ứng):'
      : '(Các sự kiện, lời hứa, vật phẩm, bí mật và mạch trước/sau liền kề liên quan trực tiếp tới bối cảnh/hành động hiện tại; CHỈ nhân vật có tên trong "Có mặt" mới có ký ức về sự kiện đó):',
    ...lines,
  ].join('\n');
}

// ============================================================================
// NGĂN 1: HỒ SƠ NHÂN VẬT (NPC) ĐỘC LẬP — TỐI ĐA 100 NPC, 800 KÝ TỰ/HỒ SƠ
// ============================================================================

export const MAX_DYNAMIC_NPC_DOSSIERS = 100;
export const MAX_NPC_DOSSIER_PROFILE_CHARS = 960;
export const MAX_NPC_SNAPSHOTS_PER_DOSSIER = 30;
export const MAX_NPC_TIMELINE_MILESTONES = 16;

export const UNKNOWN_NPC_LOCATION_LABEL = 'Chưa rõ vị trí';

const NPC_DOSSIER_SCHEMA_KEY_STOPWORDS = new Set([
  'name',
  'ten',
  'location',
  'vitri',
  'diadiem',
  'status',
  'trangthai',
  'role',
  'vaitro',
  'relation',
  'relationship',
  'quanhe',
  'level',
  'capdo',
  'realm',
  'canhgioi',
  'title',
  'chucdanh',
  'hp',
  'mp',
  'sp',
  'exp',
  'xp',
  'gold',
  'money',
  'belly',
  'beli',
  'bounty',
  'inventory',
  'skills',
  'stats',
  'attributes',
  'equipment',
  'notes',
  'note',
  'summary',
  'description',
  'age',
  'gender',
  'race',
  'faction',
  'guild',
  'rank',
  'class',
  'job',
  'affection',
  'haocam',
  'bond',
  'loyalty',
  'trust',
  'mood',
  'state',
  'id',
  'uid',
  'key',
  'type',
  'value',
  'count',
  'max',
  'min',
  'current',
  'total',
]);

// Absolute non-NPC entities: Devil Fruits, skills, ships, locations, organizations, rarities & common Vietnamese words
const NON_NPC_DOMAIN_AND_GARBAGE_EXACT = new Set([
  'cai',
  'loi',
  'phat',
  'nhiet',
  'cuoc',
  'tac',
  'than',
  'chung',
  'kinh',
  'vay',
  'doc',
  'do doc',
  'model',
  'tori',
  'tori tori',
  'yatagarasu',
  'karasu',
  'karasu bunshin',
  'bunshin',
  'jolly roger',
  'jolly',
  'pacifista',
  'amazon lily',
  'amazon',
  'lily',
  'kuja',
  'grove',
  'vanh dai tinh',
  'vanh dai',
  'cay duong thu',
  'duong thu',
  'yarukiman',
  'quyen the',
  'thuong pham',
  'cuc pham',
  'ha pham',
  'trung pham',
  'than thoai',
  'marineford',
  'impel down',
  'chinh quyen the gioi',
  'chinh phu the gioi',
  'hai quan',
  'long cung',
  'long cung thanh',
  'cung dien ryugu',
  'ryugu',
  'sabaody',
  'quan dao sabaody',
  'dao nguoi ca',
  'enies lobby',
  'water 7',
  'wano',
  'wano quoc',
  'dressrosa',
  'alabasta',
  'skypiea',
  'punk hazard',
  'whole cake',
  'elbaf',
  'mariejois',
  'mary geoise',
  'red line',
  'grand line',
  'calm belt',
  'tan the gioi',
  'dai hai trinh',
  'thousand sunny',
  'going merry',
  'moby dick',
  'oro jackson',
  'red force',
  'haki',
  'zoan',
  'logia',
  'paramecia',
  'trai ac quy',
  'thuc tinh',
  'that vu hai',
  'tu hoang',
  'ngu lao tinh',
  'thien long nhan',
  'cach mang quan',
  'quan cach mang',
  'hai tac',
  'bang mu rom',
  'mu rom',
  'nguoi ca',
  'tien ca',
  // Common Vietnamese capitalized sentence-start words & ordinary nouns/adjectives/verbs
  'anh',
  'bong',
  'tieng',
  'con',
  'ngon',
  'dong',
  'lan',
  'bau',
  'khi',
  'hoi',
  'suc',
  'luc',
  'don',
  'chieu',
  'kiem',
  'dao',
  'thuong',
  'mui',
  'buoc',
  'mat',
  'tay',
  'chan',
  'dau',
  'vai',
  'nguc',
  'tim',
  'mau',
  'nuoc',
  'lua',
  'gio',
  'set',
  'dat',
  'troi',
  'bien',
  'song',
  'may',
  'mua',
  'dem',
  'ngay',
  'sang',
  'chieu',
  'toi',
  'noi',
  'cho',
  'phia',
  'ben',
  'tren',
  'duoi',
  'trong',
  'ngoai',
  'giua',
  'truoc',
  'sau',
  'canh',
  'gan',
  'xa',
  'moi',
  'tat',
  'tung',
  'nhieu',
  'hon',
  'kem',
  'rat',
  'qua',
  'that',
  'chi',
  'da',
  'dang',
  'se',
  'van',
  'cu',
  'lien',
  'chot',
  'dot',
  'bay',
  'nay',
  'mai',
  'xua',
  'lon',
  'nho',
  'cao',
  'thap',
  'dai',
  'ngan',
  'manh',
  'yeu',
  'nhanh',
  'cham',
  'nong',
  'lanh',
  'trang',
  'den',
  'xanh',
  'vang',
  'xam',
  'bac',
  'ngoc',
  'sat',
  'thep',
  'cat',
  'bui',
  'khoi',
  'suong',
  'tuyet',
  'bang',
  'bao',
  'giong',
  'sam',
  'chop',
  'tran',
  'buoi',
  'chuong',
  'phan',
  'muc',
  'khung',
  'hop',
  'tui',
  'ruong',
  'kho',
  'cua',
  'cong',
  'tuong',
  'san',
  'cau',
  'duong',
  'pho',
  'vuon',
  'phong',
  'sanh',
  'dien',
  'thap',
  'thanh',
  'lang',
  'thi',
  'quan',
  'huyen',
  'tinh',
  'vinh',
  'cang',
  'tau',
  'thuyen',
  'buom',
  'cot',
  'neo',
  'bai',
  'nui',
  'doi',
  'rung',
  'cay',
  'hoa',
  'goc',
  'hang',
  'vuc',
  'suoi',
  'thac',
  'dam',
  'lay',
  'thien',
  'dia',
  'nhan',
  'quy',
  'tien',
  'vuong',
  'hoang',
  'hau',
  'soai',
  'binh',
  'linh',
  'doan',
  'hoi',
  'phai',
  'tong',
  'mon',
  'gia',
  'toc',
  'nha',
  'nguoi',
  'khach',
  'chu',
  'thay',
  'tro',
  'ban',
  'thu',
  'dich',
  'ngai',
  'han',
  'nang',
  'chang',
  'thiep',
  'tram',
  'chinh',
  'nhung',
  'tuy',
  'boi',
  'nen',
  'neu',
  'cung',
  'voi',
  'hay',
  'hoac',
  'deu',
  'lai',
  'nua',
  'them',
  'bot',
  'thoi',
  'luon',
  'danh',
  'von',
  'thuc',
  'hien',
  'bat',
  'ngo',
  'hinh',
  'khac',
  'dac',
  'biet',
  'nguy',
  'hiem',
  'khung',
  'khiep',
  'tuyet',
  'hoan',
  'hao',
  'toan',
  'rieng',
  'dung',
  'sai',
  'tot',
  'xau',
  'dep',
  'song',
  'chet',
  'sinh',
  'nhin',
  'nghe',
  'hieu',
  'nghi',
  'muon',
  'phai',
  'can',
  'khong',
  'chua',
  'the',
  'nao',
  'sao',
  'day',
  'kia',
  'roi',
  'xong',
  'het',
  'the gioi',
  'hien tai',
  'tinh hinh',
  'tinh trang',
  'trang thai',
  'hau dai',
  'thong so',
  'chi tiet',
  'ket qua',
  'muc tieu',
  'nhiem vu',
  'su kien',
  'bi mat',
  'kho bau',
  'truyen thuyet',
  'thoi dai',
  'thoi gian',
  'khong gian',
  'khi tuc',
  'ap luc',
  'uy ap',
  'sat khi',
  'linh khi',
  'cuoc chien',
  'tran chien',
  'dai chien',
  'loi noi',
  'loi hua',
  'cai chet',
  'cai gia',
  'cai ten',
  'nhiet do',
  'nhiet huyet',
  'kinh hai',
  'kinh ngac',
  'kinh hoang',
  'chung ta',
  'chung toi',
  'chung no',
  'chung han',
]);

// Regex rejecting Devil Fruits, techniques, ships, places, organizations, rarities & broken quote fragments
const NON_NPC_DOMAIN_AND_GARBAGE_RE =
  /(?:['’"“”`]|^\d|\b(?:trái\s+ác\s+quỷ|model|mô\s*hình|thức\s*tỉnh|bunshin|yatagarasu|karasu|tori\s+tori|gomu\s+gomu|mero\s+mero|gura\s+gura|pika\s+pika|magu\s+magu|hie\s+hie|ope\s+ope|suna\s+suna|mera\s+mera|yami\s+yami|goro\s+goro|hana\s+hana|hito\s+hito|uo\s+uo|haki|nhẫn\s*thuật|công\s*pháp|tâm\s*pháp|chiêu\s*thức|kỹ\s*năng|bí\s*kíp|tuyệt\s*kỹ|hệ\s*(?:zoan|logia|paramecia)|thần\s*thoại|thượng\s*phẩm|cực\s*phẩm|hạ\s*phẩm|trung\s*phẩm|quyền\s*thế|jolly\s*roger|pacifista|vành\s*đai|cây\s*dương\s*thụ|dương\s*thụ|yarukiman|grove|amazon\s*lily|kuja|marineford|impel\s*down|enies\s*lobby|sabaody|thousand\s*sunny|going\s*merry|moby\s*dick|oro\s*jackson|red\s*force|mary\s*geoise|mariejois|long\s*cung|ryugu|red\s*line|grand\s*line|calm\s*belt|chính\s*quyền|chính\s*phủ|hải\s*quân|thế\s*giới|tân\s*thế\s*giới|đại\s*hải\s*trình|quần\s*đảo|hòn\s*đảo|đảo\s+|cung\s*điện|vương\s*quốc|tổng\s*bộ|căn\s*cứ|nhà\s*ngục|ngục\s*tối|thành\s*phố|thị\s*trấn|bến\s*cảng|thương\s*cảng|chiến\s*hạm|hạm\s*đội|con\s*tàu|chiếc\s*tàu|băng\s*hải\s*tặc|băng\s*mũ\s*rơm|bộ\s*tộc|đế\s*chế|liên\s*minh|tổ\s*chức|hiệp\s*hội|công\s*hội|tông\s*môn|học\s*viện|gia\s*tộc|vùng\s*biển|biển\s*(?:đông|tây|nam|bắc|xanh|đỏ)|khu\s*rừng|khu\s*vực|cái\s+|lời\s+|cuộc\s+)\b)/iu;

// Canonical deduplication table for recurring multi-alias characters
const CANONICAL_NPC_ALIAS_MAP: Record<string, string> = {
  luffy: 'Monkey D. Luffy',
  'monkey d luffy': 'Monkey D. Luffy',
  'monkey d. luffy': 'Monkey D. Luffy',
  'mu rom luffy': 'Monkey D. Luffy',
  zoro: 'Roronoa Zoro',
  'roronoa zoro': 'Roronoa Zoro',
  chopper: 'Tony Tony Chopper',
  'tony chopper': 'Tony Tony Chopper',
  'tony tony chopper': 'Tony Tony Chopper',
  robin: 'Nico Robin',
  'nico robin': 'Nico Robin',
  sanji: 'Vinsmoke Sanji',
  'vinsmoke sanji': 'Vinsmoke Sanji',
  nami: 'Nami',
  usopp: 'Usopp',
  franky: 'Franky',
  brook: 'Brook',
  jinbe: 'Jinbe',
  jinbei: 'Jinbe',
  hancock: 'Boa Hancock',
  'boa hancock': 'Boa Hancock',
  'nu hoang boa': 'Boa Hancock',
  'nu hoang hancock': 'Boa Hancock',
  'nu hoang boa hancock': 'Boa Hancock',
  'nu hoang hai tac boa': 'Boa Hancock',
  'nu hoang hai tac hancock': 'Boa Hancock',
  'nu hoang hai tac boa hancock': 'Boa Hancock',
  'nu de boa': 'Boa Hancock',
  'nu de hancock': 'Boa Hancock',
  'nu de boa hancock': 'Boa Hancock',
  'xa co boa': 'Boa Hancock',
  'xa co hancock': 'Boa Hancock',
  'xa co boa hancock': 'Boa Hancock',
  rayleigh: 'Silvers Rayleigh',
  'silvers rayleigh': 'Silvers Rayleigh',
  'vua bong toi rayleigh': 'Silvers Rayleigh',
  'vua bong toi silvers rayleigh': 'Silvers Rayleigh',
  sakazuki: 'Akainu / Sakazuki',
  akainu: 'Akainu / Sakazuki',
  'akainu sakazuki': 'Akainu / Sakazuki',
  'doc sakazuki': 'Akainu / Sakazuki',
  'do doc sakazuki': 'Akainu / Sakazuki',
  'thuy su do doc sakazuki': 'Akainu / Sakazuki',
  'do doc akainu': 'Akainu / Sakazuki',
  'thuy su do doc akainu': 'Akainu / Sakazuki',
  kizaru: 'Kizaru / Borsalino',
  borsalino: 'Kizaru / Borsalino',
  'kizaru borsalino': 'Kizaru / Borsalino',
  'doc kizaru': 'Kizaru / Borsalino',
  'do doc kizaru': 'Kizaru / Borsalino',
  'do doc borsalino': 'Kizaru / Borsalino',
  aokiji: 'Aokiji / Kuzan',
  kuzan: 'Aokiji / Kuzan',
  'aokiji kuzan': 'Aokiji / Kuzan',
  'doc aokiji': 'Aokiji / Kuzan',
  'do doc aokiji': 'Aokiji / Kuzan',
  'do doc kuzan': 'Aokiji / Kuzan',
  neptune: 'Vua Neptune',
  'vua neptune': 'Vua Neptune',
  'vua nguoi ca neptune': 'Vua Neptune',
  shirahoshi: 'Công chúa Shirahoshi',
  'cong chua shirahoshi': 'Công chúa Shirahoshi',
  'cong chua tien ca shirahoshi': 'Công chúa Shirahoshi',
  sengoku: 'Sengoku',
  'thuy su do doc sengoku': 'Sengoku',
  garp: 'Monkey D. Garp',
  'monkey d garp': 'Monkey D. Garp',
  'pho do doc garp': 'Monkey D. Garp',
  mihawk: 'Dracule Mihawk',
  'dracule mihawk': 'Dracule Mihawk',
  shanks: 'Shanks',
  'toc do shanks': 'Shanks',
  roger: 'Gol D. Roger',
  'gol d roger': 'Gol D. Roger',
  'vua hai tac roger': 'Gol D. Roger',
  ace: 'Portgas D. Ace',
  'portgas d ace': 'Portgas D. Ace',
  law: 'Trafalgar Law',
  'trafalgar law': 'Trafalgar Law',
  'trafalgar d water law': 'Trafalgar Law',
  doflamingo: 'Donquixote Doflamingo',
  'donquixote doflamingo': 'Donquixote Doflamingo',
  kuma: 'Bartholomew Kuma',
  'bartholomew kuma': 'Bartholomew Kuma',
  shakky: 'Shakky',
  gloriosa: 'Gloriosa',
  nyon: 'Bà Nyon',
  sandersonia: 'Boa Sandersonia',
  'boa sandersonia': 'Boa Sandersonia',
  marigold: 'Boa Marigold',
  'boa marigold': 'Boa Marigold',
};

// Ordered longest-compound-first so multi-word titles like "Nữ Hoàng Hải Tặc " or "Thủy Sư Đô Đốc " strip cleanly
const BROKEN_TITLE_PREFIX_STRIP_RE =
  /^(?:nữ\s+hoàng\s+hải\s+tặc|nữ\s+đế\s+hải\s+tặc|vua\s+hải\s+tặc|vua\s+bóng\s+tối|vua\s+người\s+cá|công\s+chúa\s+tiên\s+cá|công\s+chúa\s+người\s+cá|hoàng\s+đế\s+hải\s+tặc|thủy\s+sư\s+đô\s+đốc(?:\s+hải\s+quân)?|phó\s+đô\s+đốc(?:\s+hải\s+quân)?|chuẩn\s+đô\s+đốc(?:\s+hải\s+quân)?|đại\s+đô\s+đốc|đô\s+đốc(?:\s+hải\s+quân)?|đại\s+tướng(?:\s+hải\s+quân)?|đại\s+tá(?:\s+hải\s+quân)?|trung\s+tá|thiếu\s+tá|phó\s+thuyền\s+trưởng|thuyền\s+trưởng(?:\s+hải\s+tặc)?|tứ\s+hoàng|thất\s+vũ\s+hải|ngũ\s+lão\s+tinh|siêu\s+tân\s+tinh|đại\s+trưởng\s+lão|xà\s+cơ|nữ\s+hoàng|nữ\s+đế|hoàng\s+hậu|quốc\s+vương|hoàng\s+đế|vua|công\s+chúa|hoàng\s+tử|thái\s+tử|vương\s+tử|đội\s+trưởng|tướng\s+quân|tiến\s+sĩ|bác\s+sĩ|giáo\s+sư|sư\s+phụ|trưởng\s+lão|tông\s+chủ|bang\s+chủ|giáo\s+chủ|môn\s+chủ|điện\s+chủ|cung\s+chủ|thành\s+chủ|đảo\s+chủ|tộc\s+trưởng|hiệu\s+trưởng|thủ\s+lĩnh|lãnh\s+chúa|công\s+tước|hầu\s+tước|bá\s+tước|tử\s+tước|nam\s+tước|thánh\s+nữ|thần\s+nữ|ma\s+vương|quỷ\s+vương|kiếm\s+thánh|kiếm\s+vương|võ\s+thánh|đại\s+sư|tiên\s+tử|ma\s+tôn|đạo\s+tôn|thiên\s+đế|thiên\s+tôn|nhà\s+khảo\s+cổ|thợ\s+đóng\s+tàu|kiếm\s+sĩ|hoa\s+tiêu|xạ\s+thủ|đầu\s+bếp|nhạc\s+công|thiếu\s+gia|tiểu\s+thư|công\s+tử|phu\s+nhân|lão\s+gia|lão\s+bà|bà\s+lão|hải\s+tặc|hải\s+quân|đốc)\s+/iu;

const PURE_NPC_TITLE_ONLY_RE =
  /^(?:nữ\s+hoàng\s+hải\s+tặc|nữ\s+đế\s+hải\s+tặc|vua\s+hải\s+tặc|vua\s+bóng\s+tối|vua\s+người\s+cá|công\s+chúa\s+tiên\s+cá|thủy\s+sư\s+đô\s+đốc(?:\s+hải\s+quân)?|phó\s+đô\s+đốc(?:\s+hải\s+quân)?|đô\s+đốc(?:\s+hải\s+quân)?|phó\s+thuyền\s+trưởng|thuyền\s+trưởng(?:\s+hải\s+tặc)?|tứ\s+hoàng|thất\s+vũ\s+hải|ngũ\s+lão\s+tinh|siêu\s+tân\s+tinh|xà\s+cơ|nữ\s+hoàng|nữ\s+đế|hoàng\s+hậu|quốc\s+vương|hoàng\s+đế|vua|công\s+chúa|hoàng\s+tử|thái\s+tử|vương\s+tử|đội\s+trưởng|tướng\s+quân|đại\s+tướng|tiến\s+sĩ|bác\s+sĩ|sư\s+phụ|trưởng\s+lão|tông\s+chủ|bang\s+chủ|giáo\s+chủ|hiệu\s+trưởng|tộc\s+trưởng|thủ\s+lĩnh|lãnh\s+chúa)$/iu;

function stripLeadingNpcTitlePrefix(raw: string): string {
  let cur = String(raw || '').trim();
  for (let i = 0; i < 3; i += 1) {
    const next = cur.replace(BROKEN_TITLE_PREFIX_STRIP_RE, '').trim();
    if (!next || next === cur) break;
    cur = next;
  }
  return cur;
}

const MC_EPITHET_STOP_TOKENS = new Set([
  'qua',
  'than',
  'dai',
  'nhan',
  'vua',
  'hai',
  'tac',
  'thuyen',
  'truong',
  'do',
  'doc',
  'ngai',
  'ten',
  'ke',
  'chua',
  'chu',
  'de',
  'vuong',
  'ton',
  'su',
  'phu',
  'tien',
  'ma',
  'quy',
  'thanh',
  'hoang',
  'cong',
  'tu',
  'thieu',
  'gia',
  'lao',
  'to',
  'cao',
  'thu',
]);

function buildMcCoreTokenSet(options?: {
  mcName?: string;
  mvuState?: unknown;
  extraAliases?: string[];
}): Set<string> {
  const out = new Set<string>();
  const rawNames = [
    options?.mcName || '',
    extractMcNameFromMvuState(options?.mvuState),
    ...(options?.extraAliases || []),
  ];
  for (const raw of rawNames) {
    const rawStr = String(raw || '').trim();
    if (!rawStr) continue;
    // Split compound strings like "Jin — Quạ Thần" or "Quạ Thần (Jin)" into clean segments
    const segments = rawStr
      .split(/[()[\]—–\-·|/,;:]+/)
      .map((s) => s.replace(/['’"“”`*_]+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const allPieces = [
      rawStr.replace(/\([^)]*\)/g, ' ').replace(/['’"“”`*_]+/g, ' ').replace(/\s+/g, ' ').trim(),
      ...segments,
    ];
    for (const piece of allPieces) {
      const norm = normalizeMemoryTextKey(piece);
      if (!norm || norm.length < 2) continue;
      out.add(norm);
      const parts = norm.split(' ').filter((p) => p.length >= 2);
      if (parts.length === 1) {
        if (!MC_EPITHET_STOP_TOKENS.has(parts[0])) {
          out.add(parts[0]);
        }
      } else if (parts.length >= 2) {
        const last = parts[parts.length - 1];
        if (last.length >= 2 && !MC_EPITHET_STOP_TOKENS.has(last)) {
          out.add(last);
        }
        const first = parts[0];
        if (first.length >= 3 && !MC_EPITHET_STOP_TOKENS.has(first)) {
          out.add(first);
        }
      }
    }
  }
  return out;
}

export function isMcNameOrVariant(
  rawName: string,
  mcKeys: Set<string>,
  mcCoreTokens?: Set<string>,
): boolean {
  const clean = String(rawName || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/['’"“”`*_—–\-·|/,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return true;
  const norm = normalizeMemoryTextKey(clean);
  const charKey = normalizeCharacterKey(clean);
  if (!norm || !charKey) return true;
  if (mcKeys.has(norm) || mcKeys.has(charKey)) return true;

  const strippedTitle = stripLeadingNpcTitlePrefix(clean);
  if (strippedTitle) {
    const stNorm = normalizeMemoryTextKey(strippedTitle);
    const stKey = normalizeCharacterKey(strippedTitle);
    if (mcKeys.has(stNorm) || mcKeys.has(stKey)) return true;
  }

  if (mcCoreTokens && mcCoreTokens.size > 0) {
    const tokens = norm.split(' ').filter(Boolean);
    for (const mcTok of mcCoreTokens) {
      if (!mcTok || mcTok.length < 2) continue;
      if (mcTok.includes(' ')) {
        if (norm === mcTok || ` ${norm} `.includes(` ${mcTok} `)) return true;
      } else {
        // Exact token-level match blocks "Thần Jin", "Quạ Thần Jin", "Jin đại nhân", "Thần' Jin" while sparing "Jinbe"
        if (tokens.includes(mcTok)) return true;
      }
    }
  }
  return false;
}

const CANONICAL_ALIAS_TARGET_KEYS = new Set(
  Object.values(CANONICAL_NPC_ALIAS_MAP).map((v) => normalizeMemoryTextKey(v)),
);

function rankRosterCandidateName(display: string): [number, number, number, number] {
  const norm = normalizeMemoryTextKey(display);
  const stripped = stripLeadingNpcTitlePrefix(display);
  const strippedNorm = normalizeMemoryTextKey(stripped);
  const isAliasTarget = CANONICAL_ALIAS_TARGET_KEYS.has(norm) ? 1 : 0;
  const hasLeadingTitle = strippedNorm && strippedNorm !== norm ? 1 : 0;
  const coreWordCount = strippedNorm ? strippedNorm.split(' ').filter(Boolean).length : 0;
  return [isAliasTarget, hasLeadingTitle ? 0 : 1, coreWordCount, stripped.length];
}

function compareRosterRankDesc(
  a: [number, number, number, number],
  b: [number, number, number, number],
): number {
  for (let i = 0; i < 4; i += 1) {
    if (b[i] !== a[i]) return b[i] - a[i];
  }
  return 0;
}

function resolveNameAgainstRoster(
  clean: string,
  extraRosterNames: string[],
): string {
  if (!extraRosterNames.length) return '';
  const selfNorm = normalizeMemoryTextKey(clean);
  const selfStripped = stripLeadingNpcTitlePrefix(clean);
  const selfCoreNorm = normalizeMemoryTextKey(selfStripped) || selfNorm;
  if (!selfCoreNorm) return '';
  const selfHasTitle = selfCoreNorm !== selfNorm;
  const selfCoreTokens = selfCoreNorm.split(' ').filter(Boolean);
  const selfRank = rankRosterCandidateName(clean);

  // Build normalized & ranked roster candidates (preferring canonical/untitled fuller names)
  interface RankedRosterEntry {
    display: string;
    norm: string;
    coreNorm: string;
    coreTokens: string[];
    slashParts: string[];
    rank: [number, number, number, number];
  }
  const uniqueByNorm = new Map<string, RankedRosterEntry>();
  for (const rawR of extraRosterNames) {
    const rClean = trimClean(
      String(rawR || '')
        .replace(/^[-•*]\s*/, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/[*_`]+/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
      64,
    );
    if (!rClean) continue;
    const rNorm = normalizeMemoryTextKey(rClean);
    if (!rNorm) continue;
    const rStripped = stripLeadingNpcTitlePrefix(rClean);
    const rCoreNorm = normalizeMemoryTextKey(rStripped) || rNorm;
    if (!rCoreNorm || PURE_NPC_TITLE_ONLY_RE.test(rClean)) continue;
    // Map through CANONICAL_NPC_ALIAS_MAP if possible so roster itself reflects canonical full names
    const mapped =
      CANONICAL_NPC_ALIAS_MAP[rNorm] ||
      CANONICAL_NPC_ALIAS_MAP[rCoreNorm] ||
      rClean;
    const mNorm = normalizeMemoryTextKey(mapped);
    if (!mNorm || uniqueByNorm.has(mNorm)) continue;
    const mStripped = stripLeadingNpcTitlePrefix(mapped);
    const mCoreNorm = normalizeMemoryTextKey(mStripped) || mNorm;
    const slashParts = mapped
      .split('/')
      .map((p) => normalizeMemoryTextKey(stripLeadingNpcTitlePrefix(p.trim())))
      .filter((p) => p.length >= 2);
    uniqueByNorm.set(mNorm, {
      display: mapped,
      norm: mNorm,
      coreNorm: mCoreNorm,
      coreTokens: mCoreNorm.split(' ').filter(Boolean),
      slashParts,
      rank: rankRosterCandidateName(mapped),
    });
  }

  const ranked = Array.from(uniqueByNorm.values()).sort((a, b) =>
    compareRosterRankDesc(a.rank, b.rank),
  );
  if (!ranked.length) return '';

  // 1) Exact stripped-base match (e.g., "Đô Đốc Zephyr" <-> "Zephyr", "Thuyền trưởng Kuro" <-> "Kuro")
  for (const cand of ranked) {
    if (cand.norm === selfNorm) continue;
    if (
      cand.coreNorm === selfCoreNorm ||
      cand.slashParts.includes(selfCoreNorm)
    ) {
      if (compareRosterRankDesc(cand.rank, selfRank) < 0) {
        return cand.display;
      }
    }
  }

  // 2) Prefix or Suffix token match against fuller multi-word roster NPCs
  // e.g. "Nữ Hoàng Hải Tặc Boa" (core: ["boa"]) -> "Boa Hancock" (["boa", "hancock"])
  //      "Công chúa Vivi" (core: ["vivi"]) -> "Nefertari Vivi" (["nefertari", "vivi"])
  //      "Vua Arthur" (core: ["arthur"]) -> "Arthur Pendragon" (["arthur", "pendragon"])
  const canMatchSubTokens =
    selfCoreTokens.length >= 2 ||
    (selfCoreTokens.length === 1 && selfCoreTokens[0].length >= 3);
  if (canMatchSubTokens) {
    const matchedTargets = new Map<string, RankedRosterEntry>();
    for (const cand of ranked) {
      if (cand.norm === selfNorm) continue;
      if (cand.coreTokens.length <= selfCoreTokens.length) continue;
      const isPrefix = selfCoreTokens.every((t, idx) => cand.coreTokens[idx] === t);
      const offset = cand.coreTokens.length - selfCoreTokens.length;
      const isSuffix = selfCoreTokens.every(
        (t, idx) => cand.coreTokens[offset + idx] === t,
      );
      if (!isPrefix && !isSuffix) continue;
      // Group matches by their coreNorm so titled duplicates of the same person count as 1 target
      const prevTarget = matchedTargets.get(cand.coreNorm);
      if (!prevTarget || compareRosterRankDesc(cand.rank, prevTarget.rank) < 0) {
        matchedTargets.set(cand.coreNorm, cand);
      }
    }
    if (matchedTargets.size === 1) {
      const only = Array.from(matchedTargets.values())[0];
      if (selfHasTitle || compareRosterRankDesc(only.rank, selfRank) < 0 || only.coreTokens.length > selfCoreTokens.length) {
        return only.display;
      }
    }
  }

  return '';
}

export function canonicalizeNpcDossierName(
  rawName: string,
  extraRosterNames: string[] = [],
): string {
  const clean = trimClean(
    String(rawName || '')
      .replace(/^[-•*]\s*/, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/[*_`]+/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
    64,
  );
  if (!clean) return '';

  const fullNorm = normalizeMemoryTextKey(clean);
  if (CANONICAL_NPC_ALIAS_MAP[fullNorm]) {
    return CANONICAL_NPC_ALIAS_MAP[fullNorm];
  }

  let stepStr = clean;
  for (let i = 0; i < 3; i += 1) {
    const nextStep = stepStr.replace(BROKEN_TITLE_PREFIX_STRIP_RE, '').trim();
    if (!nextStep || nextStep === stepStr) break;
    stepStr = nextStep;
    const stepNorm = normalizeMemoryTextKey(stepStr);
    if (stepNorm && CANONICAL_NPC_ALIAS_MAP[stepNorm]) {
      return CANONICAL_NPC_ALIAS_MAP[stepNorm];
    }
  }
  const stripped = stepStr;

  if (extraRosterNames.length > 0) {
    const rosterMatch = resolveNameAgainstRoster(clean, extraRosterNames);
    if (rosterMatch) return rosterMatch;
  }

  const withoutBrokenPrefix = /^đốc\s+/iu.test(clean) && stripped ? stripped : clean;
  return withoutBrokenPrefix;
}

function buildTrustedShortNameKeySet(
  trustedShortNames?: Iterable<string> | null,
): Set<string> {
  const out = new Set<string>();
  if (!trustedShortNames) return out;
  for (const raw of trustedShortNames) {
    const clean = trimClean(String(raw || ''), 64);
    if (!clean) continue;
    const norm = normalizeMemoryTextKey(clean);
    if (norm && !norm.includes(' ') && clean.length >= 2 && clean.length < 4) {
      out.add(norm);
    }
  }
  return out;
}

// Single-letter abbreviation with dot (e.g. "Y. Ngồi", "Y. Trước", "X. ...", "A. ...", "B. ...", "Ally X. Cậu", "Hầm B. Thấy", "Studio A. Các")
const SINGLE_LETTER_DOT_NPC_RE = /(?:^|[\s\-/])[\p{L}]\.(?=[\s\-/]|$)/u;

// Diacritic-preserving Vietnamese & English non-NPC tokens that can NEVER appear anywhere inside a real character name
// (carefully avoids colliding with real names like Tuấn vs tuần, Thắng vs thằng, Đen vs đến, Thiều vs thiếu, Cảnh vs cánh, Trần, Hồ, Đường, Park, Mark, Max)
const HARD_NON_NPC_ANY_TOKEN_VI = new Set([
  // Explicit user-reported & high-frequency prose junk
  'studio', 'hầm', 'tuần', 'ngồi', 'trước', 'đến', 'trên', 'cậu', 'khi', 'cánh',
  'các', 'model', 'ally', 'thằng', 'thấy', 'bởi',
  // Locations, rooms, venues & architectural spaces
  'phòng', 'tầng', 'sảnh', 'cổng', 'cửa', 'quán', 'tiệm', 'xưởng', 'rạp',
  'ngõ', 'hẻm', 'bàn', 'ghế', 'giường', 'tủ', 'kệ', 'tường', 'mái', 'lối',
  'chỗ', 'cõi', 'room', 'floor', 'office', 'lobby', 'lounge', 'club', 'cafe',
  'hotel', 'resort', 'villa', 'suite', 'penthouse', 'garage', 'basement',
  'stage', 'backstage', 'booth', 'arena', 'stadium', 'theater', 'cinema',
  'mall', 'plaza', 'street', 'avenue', 'road', 'district', 'shop', 'store',
  'agency', 'company', 'sector', 'block', 'building', 'tower', 'apartment',
  // Devices, equipment, vehicles & tech/media nouns
  'máy', 'thiết', 'mic', 'micro', 'loa', 'amply', 'mixer', 'console',
  'laptop', 'phone', 'iphone', 'ipad', 'macbook', 'camera', 'monitor',
  'screen', 'guitar', 'piano', 'đèn', 'ôtô', 'video', 'clip', 'album',
  'single', 'track', 'beat', 'demo', 'verse', 'hook', 'chorus', 'lyric',
  'lyrics', 'server', 'app', 'web', 'link', 'file', 'code', 'data', 'wifi',
  'wav', 'mp3', 'mp4', 'system', 'status', 'dossier', 'profile', 'preset',
  'prompt', 'playlist', 'podcast', 'livestream', 'stream', 'channel',
  // Time & sequence words
  'ngày', 'tháng', 'giờ', 'phút', 'giây', 'buổi', 'trưa', 'chiều', 'tối',
  'đêm', 'khuya', 'hôm', 'mốt', 'lúc', 'khoảnh', 'khắc', 'đợt', 'lượt',
  'phiên', 'chương', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday',
  'saturday', 'sunday', 'week', 'month', 'year', 'today', 'tomorrow', 'yesterday',
  // Pronouns, plural markers & generic fillers
  'đứa', 'bọn', 'đám', 'lũ', 'tụi', 'mấy', 'những', 'mọi', 'tất', 'họ',
  'nó', 'hắn', 'gã', 'ả', 'ngài', 'nàng', 'chàng', 'thiếp', 'tôi', 'mình',
  'tao', 'mày', 'ngươi', 'kẻ', 'nhóc', 'người',
  // Verbs, prepositions, conjunctions, adverbs & sentence particles
  'đứng', 'chạy', 'bước', 'nhìn', 'nghe', 'nói', 'đáp', 'hỏi', 'cười',
  'khóc', 'cầm', 'nắm', 'đặt', 'để', 'lấy', 'đưa', 'mở', 'đóng', 'quay',
  'xoay', 'gật', 'lắc', 'thở', 'hít', 'uống', 'ăn', 'ngủ', 'nằm', 'dậy',
  'nghĩ', 'biết', 'hiểu', 'muốn', 'cần', 'phải', 'nên', 'làm', 'viết',
  'đọc', 'hát', 'đánh', 'chơi', 'bấm', 'gõ', 'lướt', 'xem', 'chờ', 'đợi',
  'tìm', 'gặp', 'gọi', 'nhắn', 'gửi', 'nhận', 'trả', 'mua', 'bán', 'thuê',
  'mượn', 'đổi', 'chọn', 'giữ', 'bỏ', 'quên', 'nhớ', 'kể', 'nhắc', 'hẹn',
  'chào', 'xin', 'đẩy', 'kéo', 'chạm', 'vuốt', 'vỗ', 'ôm', 'hôn', 'rời',
  'về', 'vào', 'lên', 'xuống', 'theo', 'cùng', 'với', 'của', 'tại', 'ở',
  'dưới', 'trong', 'ngoài', 'giữa', 'cạnh', 'phía', 'gần', 'nếu', 'nhưng',
  'tuy', 'vì', 'mà', 'thì', 'là', 'không', 'chưa', 'đã', 'đang', 'sẽ',
  'vẫn', 'cũng', 'đều', 'chỉ', 'còn', 'vừa', 'mới', 'sắp', 'liền', 'bỗng',
  'chợt', 'ngay', 'rồi', 'xong', 'hết', 'thêm', 'nữa', 'quá', 'rất', 'khá',
  'hơi', 'thật', 'đúng', 'sai', 'khác', 'riêng', 'này', 'đó', 'kia', 'ấy',
  'đây', 'đấy', 'nào', 'sao', 'gì', 'đâu', 'chiếc', 'cái', 'cuộc', 'trận',
  'bữa', 'chuyến', 'đoạn', 'khúc', 'câu', 'chữ', 'lời', 'việc', 'chuyện',
  'điều', 'loại', 'kiểu', 'dạng', 'tiếng', 'giọng', 'mùi', 'làn', 'cơn', 'màu',
  // Common English structural / filler words
  'the', 'this', 'that', 'these', 'those', 'when', 'where', 'what', 'which',
  'who', 'how', 'why', 'with', 'from', 'into', 'onto', 'over', 'under',
  'after', 'before', 'during', 'about', 'above', 'below', 'between', 'through',
  'chapter', 'scene', 'turn', 'page', 'note', 'mode', 'panel', 'menu', 'board',
  'chart', 'report', 'news', 'post', 'thread', 'comment', 'chat', 'inbox',
  'message', 'update', 'alert', 'record',
]);

// Words invalid as a standalone NPC name OR as the leading word of an NPC name
// (still permitted in middle/given position for valid multi-word names like "Lâm Thiếu Vũ")
const HARD_NON_NPC_LEADING_OR_SINGLE_VI = new Set([
  'thiếu', 'bối', 'bãi', 'sân', 'khu', 'tòa', 'nhà', 'nơi', 'vùng', 'miền',
  'xứ', 'bến', 'cảng', 'đảo', 'biển', 'núi', 'đồi', 'rừng', 'làng', 'quận',
  'huyện', 'tỉnh', 'phường', 'xã', 'hãng', 'trạm', 'đài', 'vườn', 'phố',
  'góc', 'cột', 'bậc', 'sáng', 'năm', 'sau', 'tới', 'kế', 'tiếp', 'mùa',
  'thứ', 'cuối', 'đầu', 'hiện', 'thời', 'kỳ', 'lần', 'tập', 'hồi', 'con',
  'cả', 'y', 'bộ', 'tấm', 'tờ', 'bản', 'cuốn', 'quyển', 'hộp', 'túi',
  'rương', 'chai', 'ly', 'cốc', 'chén', 'tách', 'bát', 'đĩa', 'xe', 'thang',
  'hệ', 'thống', 'kênh', 'điện', 'thoại', 'màn', 'ống', 'kính', 'dây', 'cáp',
  'pin', 'sạc', 'tai', 'một', 'hai', 'ba', 'bốn', 'sáu', 'bảy', 'tám', 'chín',
  'mười', 'trăm', 'nghìn', 'ngàn', 'triệu', 'tỷ', 'vài', 'nhiều', 'ít', 'cực',
  'siêu', 'ánh', 'bóng', 'dáng', 'vẻ', 'phần', 'mục', 'hạng', 'cấp', 'đi',
  'cho', 'ra', 'bên', 'xa', 'có', 'chung', 'nâng', 'tạo', 'tên', 'vị',
  'khách', 'bé', 'mũ', 'nón', 'áo', 'quần', 'váy', 'giày', 'dép', 'súng',
  'kiếm', 'dao', 'hành', 'lầu', 'gác', 'buồng', 'trại', 'đồn', 'tháp',
  'miếu', 'chùa', 'đền', 'kho',
]);

// Words invalid as the final token of a multi-word NPC name
const HARD_NON_NPC_TRAILING_VI = new Set([
  'bối', 'thiếu', 'sau', 'tới', 'qua', 'nay', 'ra', 'đi', 'lại', 'cho',
  'hơn', 'nhất', 'lắm', 'luôn', 'được', 'bị', 'khu', 'nhà', 'tòa', 'sân',
  'bãi', 'hãng', 'trạm', 'đài', 'kho', 'bộ', 'xe', 'thang', 'hệ', 'thống',
  'điện', 'thoại', 'màn', 'kính', 'pin', 'sạc', 'con', 'bé', 'cả', 'y',
]);

const HARD_MONSTER_OR_GENERIC_NPC_TITLE_RE =
  /^(?:(?:quái\s*vật|quái\s*thú|yêu\s*thú|ma\s*thú|linh\s*thú|hung\s*thú|hải\s*thú|cự\s*thú|quái\s*nhân|tang\s*thi|xác\s*sống|thây\s*ma|cương\s*thi|ác\s*quỷ|ác\s*ma|tinh\s*linh|người\s*cá\s*lạ|slime|goblin|orc|troll|ogre|skeleton|zombie|ghoul|wyvern|griffin|golem|mimic|kraken|boss(?:\s+ẩn|\s+cuối|\s+tầng|\s+khu)?)|(?:(?:hộ\s*vệ|thị\s*vệ|ám\s*vệ|lính\s*gác|lính\s*canh|tuần\s*tra|bảo\s*vệ|vệ\s*sĩ|lễ\s*tân|phục\s*vụ|tiểu\s*nhị|chưởng\s*quỹ|chủ\s*(?:quán|tiệm|sạp)|lão\s*(?:nhân|giả)|ông\s*lão|bà\s*lão|trưởng\s*lão|sư\s*(?:phụ|huynh|tỷ|đệ|muội)|đệ\s*tử|công\s*tử|tiểu\s*thư|cô\s*gái|chàng\s*trai|thanh\s*niên|người\s*đàn\s*ông|người\s*phụ\s*nữ|bóng\s*người)\s+(?:áo\s+\S+|nón\s+\S+|mũ\s+\S+|khăn\s+\S+|mặt\s+\S+|tóc\s+\S+|râu\s+\S+|lạ(?:\s*mặt)?|bí\s*ẩn|vô\s*danh|qua\s*đường|tiệm\s+\S+|quán\s+\S+|trực\s*nhật|gác\s*cổng|ngoại\s*môn|nội\s*môn|tuần\s*tra))|(?:(?:hắc|bạch|thanh|hồng|lam|tử|hoàng|lục)\s*y\s*nhân)|(?:(?:hắc|bạch|huyết|kim|hỏa|lôi|băng|độc|ám|cự|độc\s*giác|hắc\s*ám|địa\s*ngục|thâm\s*uyên)\s+(?:lang|hổ|báo|sư|xà|mãng|hùng|ưng|cưu|viên|chu|tích|long|thú|quái|trùng|nghĩ|nhện|rết|bọ\s*cạp|sói|gấu|rắn|cá\s*sấu)))$/iu;

const VALID_MULTI_LETTER_TITLE_DOT_RE = /^(?:dr|mr|mrs|ms|prof|st|jr|sr)\.$/i;

/**
 * Detects fake/garbage NPC names scraped across sentence punctuation, single-letter initials
 * (e.g. "Y. Ngồi", "Y. Trước", "Ally X. Cậu", "Hầm B. Thấy", "Studio A. Các"), newlines,
 * generic unnamed roles/monsters, or non-person locations/devices/time nouns/generic pronouns/verbs.
 */
export function isGarbageOrFakeNpcName(rawName: string): boolean {
  const raw = String(rawName || '');
  if (!raw.trim()) return true;
  // Strictly forbid newlines or sentence/clause punctuation inside a candidate name
  if (/[\r\n,!?;:…'"“”‘’`[\]{}<>=+*#\\]/.test(raw)) return true;

  const clean = raw.replace(/[ \t]+/g, ' ').trim();
  if (clean.length < 2) return true;

  const norm = normalizeMemoryTextKey(clean);
  if (!norm || norm.length < 2) return true;

  // Preserve explicitly whitelisted canonical characters (e.g. "Monkey D. Luffy", "Portgas D. Ace", "Gol D. Roger", "Monkey D. Garp", "Bà Nyon")
  if (CANONICAL_ALIAS_TARGET_KEYS.has(norm)) return false;

  // 0. Block monster/beast/creature names and unnamed descriptive role fillers ("Hộ vệ áo đen", "Lão nhân nón lá", "Quái vật", ...)
  if (HARD_MONSTER_OR_GENERIC_NPC_TITLE_RE.test(clean)) return true;

  // 1. Block ANY single-letter abbreviation with a dot ("Y. ...", "X. ...", "A. ...", "B. ...", "Ally X. Cậu", "Hầm B. Thấy", "Studio A. Các")
  if (SINGLE_LETTER_DOT_NPC_RE.test(clean)) return true;

  // 2. Block ANY other period '.' unless it's a valid multi-letter honorific like "Dr." / "Mr." / "Ms." followed by a non-garbage proper name
  if (clean.includes('.')) {
    const dotWords = clean.split(' ').filter(Boolean);
    const hasOnlyValidTitleDot =
      dotWords.length >= 2 &&
      dotWords.every(
        (w, idx) =>
          !w.includes('.') ||
          (idx === 0 && VALID_MULTI_LETTER_TITLE_DOT_RE.test(w)) ||
          (idx === dotWords.length - 1 && /^(?:jr|sr)\.$/i.test(w)),
      );
    if (!hasOnlyValidTitleDot) return true;
  }

  const rawWords = clean.split(' ').filter(Boolean);
  if (!rawWords.length) return true;

  // 3. Block standalone single-letter tokens (e.g. "Studio A", "Hầm B", "Ally X", "Y Ngồi", "Model Y", "A")
  if (rawWords.some((w) => w.replace(/[-']/g, '').length <= 1)) {
    return true;
  }

  const lowerWords = rawWords.map((w) => w.toLowerCase());
  const firstLower = lowerWords[0];
  const lastLower = lowerWords[lowerWords.length - 1];

  // 4. Reject if ANY token is an absolute non-person location/device/time/pronoun/verb word
  if (lowerWords.some((w) => HARD_NON_NPC_ANY_TOKEN_VI.has(w))) {
    return true;
  }

  // 5. Reject if standalone or leading/trailing token is in leading/trailing garbage sets
  if (HARD_NON_NPC_LEADING_OR_SINGLE_VI.has(firstLower)) {
    return true;
  }
  if (rawWords.length >= 2 && HARD_NON_NPC_TRAILING_VI.has(lastLower)) {
    return true;
  }

  // 6. Reject single-word pure uppercase/alphanumeric codes or labels containing digits (e.g. "A1", "Studio1", "Model3")
  if (/\d/.test(clean) && !/^(?:vua|đội|thứ)/i.test(clean)) {
    return true;
  }

  return false;
}

export function isValidNpcDossierName(
  name: string,
  options?: {
    trustedShortNames?: Iterable<string> | null;
  },
): boolean {
  const rawInput = String(name || '');
  if (isGarbageOrFakeNpcName(rawInput)) return false;
  const clean = trimClean(rawInput, 64);
  if (clean.length < 2) return false;
  if (/['’"“”`:;!?,\r\n[\]{}<>=+*#\\]/.test(clean)) return false;
  const norm = normalizeMemoryTextKey(clean);
  if (!norm || norm.length < 2) return false;
  if (PURE_NPC_TITLE_ONLY_RE.test(clean)) return false;
  const compactAscii = norm.replace(/\s+/g, '');
  if (
    NPC_DOSSIER_SCHEMA_KEY_STOPWORDS.has(norm) ||
    NPC_DOSSIER_SCHEMA_KEY_STOPWORDS.has(compactAscii)
  ) {
    return false;
  }
  if (VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(norm)) return false;
  if (GENERIC_NON_NPC_KEYS.has(norm)) return false;
  const trustedShortKeys = buildTrustedShortNameKeySet(options?.trustedShortNames);
  const tokens = norm.split(' ').filter(Boolean);
  if (tokens.length > 5) return false;

  // Strict rule: 1-word names shorter than 4 characters (e.g., "Doc") are ONLY allowed if explicitly listed in MVU / Lorebook
  if (tokens.length === 1 && clean.length < 4) {
    if (!/\p{Lu}/u.test(clean)) return false;
    if (
      NON_NPC_SINGLE_WORDS.has(tokens[0]) ||
      COMMON_CAPITALIZED_STARTERS.has(tokens[0]) ||
      STOP_WORDS.has(tokens[0])
    ) {
      return false;
    }
    if (!trustedShortKeys.has(norm)) return false;
    return true;
  }

  if (NON_NPC_DOMAIN_AND_GARBAGE_EXACT.has(norm)) return false;
  const isCanonicalTarget = CANONICAL_ALIAS_TARGET_KEYS.has(norm);
  if (!isCanonicalTarget) {
    if (NON_NPC_GROUP_OR_PLACE_RE.test(clean)) return false;
    if (NON_NPC_DOMAIN_AND_GARBAGE_RE.test(clean)) return false;
    // If name carries a leading title (e.g. "Đô Đốc Doc"), its core name must also be valid
    const strippedCore = stripLeadingNpcTitlePrefix(clean);
    if (
      strippedCore &&
      normalizeMemoryTextKey(strippedCore) !== norm &&
      !isValidNpcDossierName(strippedCore, options)
    ) {
      return false;
    }
  }
  // Reject repeated syllable Devil Fruit patterns (e.g. "Tori Tori", "Gomu Gomu")
  if (tokens.length === 2 && tokens[0] === tokens[1]) return false;
  // Reject all-lowercase single ASCII/key-like tokens (e.g. "name", "location", "status")
  if (tokens.length === 1 && !/\p{Lu}/u.test(clean)) return false;
  if (
    tokens.length === 1 &&
    (NON_NPC_SINGLE_WORDS.has(tokens[0]) ||
      COMMON_CAPITALIZED_STARTERS.has(tokens[0]) ||
      STOP_WORDS.has(tokens[0]) ||
      BLOCKED_GARBAGE_KEYWORDS.has(tokens[0]))
  ) {
    return false;
  }
  if (
    tokens.length >= 2 &&
    !isCanonicalTarget &&
    tokens.every(
      (t) =>
        NON_NPC_SINGLE_WORDS.has(t) ||
        COMMON_CAPITALIZED_STARTERS.has(t) ||
        STOP_WORDS.has(t) ||
        VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(t) ||
        NON_NPC_DOMAIN_AND_GARBAGE_EXACT.has(t),
    )
  ) {
    return false;
  }
  return true;
}

export function validateAndCanonicalizeNpcDossierName(
  rawName: string,
  options?: {
    mcName?: string;
    mvuState?: unknown;
    extraAliases?: string[];
    rosterNames?: string[];
    trustedShortNames?: Iterable<string> | null;
  },
): string {
  const rawStr = String(rawName || '').trim();
  if (!rawStr || isGarbageOrFakeNpcName(rawStr)) return '';
  const mcKeys = buildMcExclusionKeySet(options);
  const mcCoreTokens = buildMcCoreTokenSet(options);
  if (isMcNameOrVariant(rawStr, mcKeys, mcCoreTokens)) return '';
  const canonical = canonicalizeNpcDossierName(rawStr, options?.rosterNames || []);
  if (!canonical) return '';
  if (isMcNameOrVariant(canonical, mcKeys, mcCoreTokens)) return '';
  if (!isValidNpcDossierName(canonical, { trustedShortNames: options?.trustedShortNames })) {
    return '';
  }
  return canonical;
}

// ============================================================================
// PARAGRAPH-LOCAL GEOGRAPHICAL LOCATION EXTRACTOR (NEVER USES MC TITLES)
// ============================================================================

const KNOWN_GEOGRAPHICAL_PLACES: Array<{ re: RegExp; label: string }> = [
  { re: /(?:^|[^\p{L}\p{N}])(?:đảo\s*người\s*cá)(?=$|[^\p{L}\p{N}])/iu, label: 'Đảo Người Cá' },
  { re: /(?:^|[^\p{L}\p{N}])(?:cung\s*điện\s*ryugu|long\s*cung\s*thành|long\s*cung|ryugu)(?=$|[^\p{L}\p{N}])/iu, label: 'Cung điện Ryugu' },
  { re: /(?:^|[^\p{L}\p{N}])(?:amazon\s*lily|đảo\s*nữ\s*nhi|vương\s*quốc\s*kuja)(?=$|[^\p{L}\p{N}])/iu, label: 'Amazon Lily' },
  { re: /(?:^|[^\p{L}\p{N}])(?:quần\s*đảo\s*sabaody|sabaody)(?=$|[^\p{L}\p{N}])/iu, label: 'Quần đảo Sabaody' },
  { re: /(?:^|[^\p{L}\p{N}])(?:impel\s*down|đại\s*ngục\s*impel\s*down)(?=$|[^\p{L}\p{N}])/iu, label: 'Impel Down' },
  { re: /(?:^|[^\p{L}\p{N}])(?:marineford|tổng\s*bộ\s*hải\s*quân)(?=$|[^\p{L}\p{N}])/iu, label: 'Marineford' },
  { re: /(?:^|[^\p{L}\p{N}])(?:enies\s*lobby)(?=$|[^\p{L}\p{N}])/iu, label: 'Enies Lobby' },
  { re: /(?:^|[^\p{L}\p{N}])(?:water\s*7)(?=$|[^\p{L}\p{N}])/iu, label: 'Water 7' },
  { re: /(?:^|[^\p{L}\p{N}])(?:wano\s*quốc|đất\s*nước\s*wano)(?=$|[^\p{L}\p{N}])/iu, label: 'Wano Quốc' },
  { re: /(?:^|[^\p{L}\p{N}])(?:dressrosa)(?=$|[^\p{L}\p{N}])/iu, label: 'Dressrosa' },
  { re: /(?:^|[^\p{L}\p{N}])(?:alabasta)(?=$|[^\p{L}\p{N}])/iu, label: 'Alabasta' },
  { re: /(?:^|[^\p{L}\p{N}])(?:skypiea|đảo\s*trên\s*trời)(?=$|[^\p{L}\p{N}])/iu, label: 'Skypiea' },
  { re: /(?:^|[^\p{L}\p{N}])(?:punk\s*hazard)(?=$|[^\p{L}\p{N}])/iu, label: 'Punk Hazard' },
  { re: /(?:^|[^\p{L}\p{N}])(?:đảo\s*bánh|whole\s*cake(?:\s*island)?)(?=$|[^\p{L}\p{N}])/iu, label: 'Whole Cake Island' },
  { re: /(?:^|[^\p{L}\p{N}])(?:elbaf)(?=$|[^\p{L}\p{N}])/iu, label: 'Elbaf' },
  { re: /(?:^|[^\p{L}\p{N}])(?:mariejois|mary\s*geoise|thánh\s*địa\s*mary\s*geoise)(?=$|[^\p{L}\p{N}])/iu, label: 'Thánh địa Mary Geoise' },
  { re: /(?:^|[^\p{L}\p{N}])(?:thousand\s*sunny)(?=$|[^\p{L}\p{N}])/iu, label: 'Tàu Thousand Sunny' },
  { re: /(?:^|[^\p{L}\p{N}])(?:quán\s*bar\s*(?:của\s*)?shakky)(?=$|[^\p{L}\p{N}])/iu, label: 'Quán bar của Shakky' },
  { re: /(?:^|[^\p{L}\p{N}])(?:tân\s*thế\s*giới)(?=$|[^\p{L}\p{N}])/iu, label: 'Tân Thế Giới' },
  { re: /(?:^|[^\p{L}\p{N}])(?:biển\s*đông|east\s*blue)(?=$|[^\p{L}\p{N}])/iu, label: 'Biển Đông' },
  { re: /(?:^|[^\p{L}\p{N}])(?:biển\s*tây|west\s*blue)(?=$|[^\p{L}\p{N}])/iu, label: 'Biển Tây' },
  { re: /(?:^|[^\p{L}\p{N}])(?:biển\s*nam|south\s*blue)(?=$|[^\p{L}\p{N}])/iu, label: 'Biển Nam' },
  { re: /(?:^|[^\p{L}\p{N}])(?:biển\s*bắc|north\s*blue)(?=$|[^\p{L}\p{N}])/iu, label: 'Biển Bắc' },
];

const GENERIC_GEO_PLACE_PHRASE_RE =
  /\b(?:tại|ở|đến|tới|trên|trong|rời|về|đặt\s*chân\s*tới|tiến\s*vào|đóng\s*quân\s*tại)\s+((?:Đảo|Quần\s*đảo|Cung\s*điện|Long\s*Cung|Vương\s*quốc|Thành\s*phố|Thành|Cảng|Bến\s*cảng|Khu\s*rừng|Rừng|Quảng\s*trường|Vùng\s*biển|Tàu|Thị\s*trấn|Làng|Học\s*viện|Pháo\s*đài|Tổng\s*bộ|Nhà\s*ngục|Tông\s*môn|Sơn\s*cốc|Phủ|Quán)\s+[\p{Lu}][\p{L}0-9' -]{1,36})/gu;

export function extractGeographicalLocationFromParagraph(paragraph: string): string {
  const clean = stripInlineMarkdownForNpcScan(String(paragraph || '')).trim();
  if (!clean) return '';

  const matchedKnown: string[] = [];
  for (const item of KNOWN_GEOGRAPHICAL_PLACES) {
    if (item.re.test(clean) && !matchedKnown.includes(item.label)) {
      matchedKnown.push(item.label);
      if (matchedKnown.length >= 2) break;
    }
  }
  if (matchedKnown.length > 0) {
    const joined = matchedKnown.join(' / ');
    return sanitizeMemoryLocation(joined, 90);
  }

  GENERIC_GEO_PLACE_PHRASE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = GENERIC_GEO_PLACE_PHRASE_RE.exec(clean)) !== null) {
    const candidate = String(m[1] || '')
      .replace(/[,.;:!?—–\-].*$/, '')
      .replace(/\s+(?:và|với|khi|nơi|cùng|để|nhưng|rồi|đang|đã|sẽ|của|cho|từ|bên|phía)\b[\s\S]*$/i, '')
      .trim();
    const valid = sanitizeMemoryLocation(candidate, 80);
    if (valid) return valid;
  }
  return '';
}

export interface NpcDossierFilterOptions {
  mcName?: string;
  mvuState?: unknown;
  extraAliases?: string[];
  trustedShortNames?: Iterable<string> | null;
  rosterNames?: string[];
}

function pickLongerCleanText(a?: string, b?: string): string {
  const ca = String(a || '').trim();
  const cb = String(b || '').trim();
  if (!ca) return cb;
  if (!cb) return ca;
  return ca.length >= cb.length ? ca : cb;
}

function extractTimelinePagePrefix(line: string): number {
  const m = String(line || '').match(/\[(?:Tr\.|Trang)\s*(\d+)/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : Number.MAX_SAFE_INTEGER;
}

function sanitizeChronologicalTimelineList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const dedup = new Map<string, string>();
  for (const item of raw) {
    const clean = trimClean(cleanJournalSummaryArtifactText(String(item || '')), 220);
    if (clean.length < 4 || isTrivialTransactionOrAddressClutter(clean)) continue;
    const key = normalizeMemoryTextKey(clean.replace(/^\[(?:Tr\.|Trang)\s*\d+[^\]]*\]\s*/i, ''));
    if (!key) continue;
    const prev = dedup.get(key);
    if (!prev || clean.length > prev.length) {
      dedup.set(key, clean);
    }
  }
  return Array.from(dedup.values())
    .sort((a, b) => extractTimelinePagePrefix(a) - extractTimelinePagePrefix(b))
    .slice(0, MAX_NPC_TIMELINE_MILESTONES);
}

function mergeChronologicalTimelines(
  olderList?: string[],
  newerList?: string[],
): string[] {
  return sanitizeChronologicalTimelineList([
    ...(olderList || []),
    ...(newerList || []),
  ]);
}

function pickImmutableFirstEncounter(
  olderText?: string,
  newerText?: string,
  olderPage?: number,
  newerPage?: number,
): string {
  const cleanOlder = trimClean(cleanJournalSummaryArtifactText(String(olderText || '')), 260);
  const cleanNewer = trimClean(cleanJournalSummaryArtifactText(String(newerText || '')), 260);
  if (!cleanOlder) return cleanNewer;
  if (!cleanNewer) return cleanOlder;
  const op = extractTimelinePagePrefix(cleanOlder);
  const np = extractTimelinePagePrefix(cleanNewer);
  const effOlderPage = op !== Number.MAX_SAFE_INTEGER ? op : (olderPage || Number.MAX_SAFE_INTEGER);
  const effNewerPage = np !== Number.MAX_SAFE_INTEGER ? np : (newerPage || Number.MAX_SAFE_INTEGER);
  if (effNewerPage < effOlderPage) return cleanNewer;
  return cleanOlder;
}

function mergeTwoNpcDossierCards(
  prev: DynamicNpcDossier,
  incoming: DynamicNpcDossier,
  canonicalName: string,
): DynamicNpcDossier {
  const key = normalizeCharacterKey(canonicalName);
  const newer = incoming.lastSeenPage >= prev.lastSeenPage ? incoming : prev;
  const older = newer === incoming ? prev : incoming;
  const bestLoc =
    sanitizeMemoryLocation(newer.location, 120) ||
    sanitizeMemoryLocation(older.location, 120) ||
    UNKNOWN_NPC_LOCATION_LABEL;
  const snapMap = new Map<number, NpcDossierSnapshot>();
  for (const s of [...(older.snapshotsByPage || []), ...(newer.snapshotsByPage || [])]) {
    if (!s || typeof s.pageNumber !== 'number') continue;
    const prevSnap = snapMap.get(s.pageNumber);
    if (!prevSnap) {
      snapMap.set(s.pageNumber, s);
    } else {
      const mIdentity = pickLongerCleanText(s.identity, prevSnap.identity);
      const mPersonality = pickLongerCleanText(s.personality, prevSnap.personality);
      const mRelationship = s.relationship || prevSnap.relationship;
      const mFirstEncounter = pickImmutableFirstEncounter(
        prevSnap.firstEncounter,
        s.firstEncounter,
        prevSnap.pageNumber,
        s.pageNumber,
      );
      const mTimeline = mergeChronologicalTimelines(
        prevSnap.chronologicalTimeline,
        s.chronologicalTimeline,
      );
      const mKeyEvents = pickLongerCleanText(s.keyEvents, prevSnap.keyEvents);
      const newerSnap = s.pageNumber >= prevSnap.pageNumber ? s : prevSnap;
      const olderSnap = newerSnap === s ? prevSnap : s;
      const mLastMetTime = newerSnap.lastMetTime || olderSnap.lastMetTime;
      const mLastMetLocation = newerSnap.lastMetLocation || olderSnap.lastMetLocation;
      const mLastMetWith =
        newerSnap.lastMetWith && newerSnap.lastMetWith.length > 0
          ? newerSnap.lastMetWith
          : olderSnap.lastMetWith;
      snapMap.set(s.pageNumber, {
        pageNumber: s.pageNumber,
        ...(mIdentity ? { identity: mIdentity } : {}),
        ...(mPersonality ? { personality: mPersonality } : {}),
        ...(mRelationship ? { relationship: mRelationship } : {}),
        ...(mFirstEncounter ? { firstEncounter: mFirstEncounter } : {}),
        ...(mTimeline.length ? { chronologicalTimeline: mTimeline } : {}),
        ...(mKeyEvents ? { keyEvents: mKeyEvents } : {}),
        latestImpression: s.latestImpression || prevSnap.latestImpression,
        activeGoalOrSecret:
          (s.activeGoalOrSecret || '').length >= (prevSnap.activeGoalOrSecret || '').length
            ? s.activeGoalOrSecret
            : prevSnap.activeGoalOrSecret,
        ...(s.resources || prevSnap.resources
          ? { resources: s.resources || prevSnap.resources }
          : {}),
        location:
          sanitizeMemoryLocation(s.location, 120) ||
          sanitizeMemoryLocation(prevSnap.location, 120) ||
          UNKNOWN_NPC_LOCATION_LABEL,
        ...(mLastMetTime ? { lastMetTime: mLastMetTime } : {}),
        ...(mLastMetLocation ? { lastMetLocation: mLastMetLocation } : {}),
        ...(mLastMetWith?.length ? { lastMetWith: mLastMetWith } : {}),
        ...(s.vrIdentityAndLocation || prevSnap.vrIdentityAndLocation
          ? { vrIdentityAndLocation: s.vrIdentityAndLocation || prevSnap.vrIdentityAndLocation }
          : {}),
        ...(s.irlIdentityAndLocation || prevSnap.irlIdentityAndLocation
          ? { irlIdentityAndLocation: s.irlIdentityAndLocation || prevSnap.irlIdentityAndLocation }
          : {}),
      });
    }
  }
  const mergedSnapshots = Array.from(snapMap.values())
    .sort((a, b) => a.pageNumber - b.pageNumber)
    .slice(-MAX_NPC_SNAPSHOTS_PER_DOSSIER);
  const mergedIdentity = pickLongerCleanText(newer.identity, older.identity);
  const mergedPersonality = pickLongerCleanText(newer.personality, older.personality);
  const mergedRelationship = newer.relationship || older.relationship;
  const mergedFirstEncounter = pickImmutableFirstEncounter(
    older.firstEncounter,
    newer.firstEncounter,
    older.lastSeenPage,
    newer.lastSeenPage,
  );
  const mergedChronologicalTimeline = mergeChronologicalTimelines(
    older.chronologicalTimeline,
    newer.chronologicalTimeline,
  );
  const mergedKeyEvents = pickLongerCleanText(newer.keyEvents, older.keyEvents);
  const mergedLastMetTime = newer.lastMetTime || older.lastMetTime;
  const mergedLastMetLocation = newer.lastMetLocation || older.lastMetLocation;
  const mergedLastMetWith =
    newer.lastMetWith && newer.lastMetWith.length > 0
      ? newer.lastMetWith
      : older.lastMetWith;
  return {
    ...newer,
    id: `npcd_${key.replace(/\s+/g, '_').slice(0, 24)}`,
    name: canonicalName,
    ...(mergedIdentity ? { identity: mergedIdentity } : {}),
    ...(mergedPersonality ? { personality: mergedPersonality } : {}),
    ...(mergedRelationship ? { relationship: mergedRelationship } : {}),
    ...(mergedFirstEncounter ? { firstEncounter: mergedFirstEncounter } : {}),
    ...(mergedChronologicalTimeline.length
      ? { chronologicalTimeline: mergedChronologicalTimeline }
      : {}),
    ...(mergedKeyEvents ? { keyEvents: mergedKeyEvents } : {}),
    location: bestLoc,
    ...(mergedLastMetTime ? { lastMetTime: mergedLastMetTime } : {}),
    ...(mergedLastMetLocation ? { lastMetLocation: mergedLastMetLocation } : {}),
    ...(mergedLastMetWith?.length ? { lastMetWith: mergedLastMetWith } : {}),
    latestImpression: newer.latestImpression || older.latestImpression,
    activeGoalOrSecret:
      (newer.activeGoalOrSecret || '').length >= (older.activeGoalOrSecret || '').length
        ? newer.activeGoalOrSecret
        : older.activeGoalOrSecret,
    resources: newer.resources || older.resources,
    vrIdentityAndLocation: newer.vrIdentityAndLocation || older.vrIdentityAndLocation,
    irlIdentityAndLocation: newer.irlIdentityAndLocation || older.irlIdentityAndLocation,
    lastSeenPage: Math.max(prev.lastSeenPage, incoming.lastSeenPage),
    updatedAt: Math.max(prev.updatedAt || 0, incoming.updatedAt || 0),
    snapshotsByPage: mergedSnapshots,
  };
}

function buildNpcDossierMcMatchers(filterOpts?: NpcDossierFilterOptions): {
  hasMcFilter: boolean;
  mcKeys: Set<string>;
  mcCoreTokens: Set<string>;
} {
  const hasMcFilter = Boolean(
    filterOpts &&
      (filterOpts.mcName ||
        filterOpts.mvuState ||
        (Array.isArray(filterOpts.extraAliases) && filterOpts.extraAliases.length > 0)),
  );
  if (!hasMcFilter) {
    return {
      hasMcFilter: false,
      mcKeys: new Set<string>(),
      mcCoreTokens: new Set<string>(),
    };
  }
  return {
    hasMcFilter: true,
    mcKeys: buildMcExclusionKeySet(filterOpts),
    mcCoreTokens: buildMcCoreTokenSet(filterOpts),
  };
}

export function sanitizeDynamicNpcDossier(
  raw: Partial<DynamicNpcDossier> | null | undefined,
  filterOpts?: NpcDossierFilterOptions,
): DynamicNpcDossier | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawOrigName = cleanJournalSummaryArtifactText(String(raw.name || ''));
  if (!rawOrigName || isGarbageOrFakeNpcName(rawOrigName)) return null;
  const rawName = trimClean(rawOrigName, 64);
  if (!rawName) return null;
  const { hasMcFilter, mcKeys, mcCoreTokens } = buildNpcDossierMcMatchers(filterOpts);
  if (hasMcFilter && isMcNameOrVariant(rawName, mcKeys, mcCoreTokens)) return null;
  const name = canonicalizeNpcDossierName(rawName, filterOpts?.rosterNames || []);
  if (!name) return null;
  if (hasMcFilter && isMcNameOrVariant(name, mcKeys, mcCoreTokens)) return null;
  if (!isValidNpcDossierName(name, { trustedShortNames: filterOpts?.trustedShortNames })) {
    return null;
  }

  const cleanField = (val: unknown, maxLen: number): string => {
    const cleaned = cleanJournalSummaryArtifactText(String(val || ''));
    if (!cleaned || isTrivialTransactionOrAddressClutter(cleaned)) return '';
    return trimClean(cleaned, maxLen);
  };

  const identity = cleanField(raw.identity, 160);
  const personality = cleanField(raw.personality, 180);
  const relationship = cleanField(raw.relationship, 220);
  const firstEncounter = cleanField(raw.firstEncounter, 260);
  const chronologicalTimeline = sanitizeChronologicalTimelineList(
    raw.chronologicalTimeline,
  );
  const keyEvents = cleanField(raw.keyEvents, 420);
  const latestImpression = cleanField(raw.latestImpression, 320);
  const activeGoalOrSecret = cleanField(raw.activeGoalOrSecret, 480);
  const resources = cleanField(raw.resources, 240);
  const validLocation = sanitizeMemoryLocation(
    cleanJournalSummaryArtifactText(String(raw.location || '')),
    120,
  );
  const location = validLocation || UNKNOWN_NPC_LOCATION_LABEL;
  const vrIdentityAndLocation = cleanField(raw.vrIdentityAndLocation, 260);
  const irlIdentityAndLocation = cleanField(raw.irlIdentityAndLocation, 260);
  const lastMetTime = cleanField(raw.lastMetTime, 120);
  const lastMetLocation = sanitizeMemoryLocation(
    cleanJournalSummaryArtifactText(String(raw.lastMetLocation || '')),
    120,
  );
  const lastMetWith = sanitizeEntityList(raw.lastMetWith, 12);
  if (
    !identity &&
    !personality &&
    !relationship &&
    !firstEncounter &&
    chronologicalTimeline.length === 0 &&
    !keyEvents &&
    !latestImpression &&
    !activeGoalOrSecret &&
    !resources &&
    !validLocation &&
    !lastMetTime &&
    !lastMetLocation &&
    lastMetWith.length === 0 &&
    !vrIdentityAndLocation &&
    !irlIdentityAndLocation
  ) {
    return null;
  }

  const lastSeenPage =
    typeof raw.lastSeenPage === 'number' && Number.isFinite(raw.lastSeenPage)
      ? Math.max(1, Math.floor(raw.lastSeenPage))
      : 1;
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : Date.now();
  const snapshotsRaw = Array.isArray(raw.snapshotsByPage) ? raw.snapshotsByPage : [];
  const snapMap = new Map<number, NpcDossierSnapshot>();
  for (const snap of snapshotsRaw) {
    if (!snap || typeof snap !== 'object') continue;
    const p =
      typeof snap.pageNumber === 'number' && Number.isFinite(snap.pageNumber)
        ? Math.max(1, Math.floor(snap.pageNumber))
        : 0;
    if (!p) continue;
    const snapIdentity = cleanField(snap.identity, 160);
    const snapPersonality = cleanField(snap.personality, 180);
    const snapRelationship = cleanField(snap.relationship, 220);
    const snapFirstEncounter = cleanField(snap.firstEncounter, 260);
    const snapTimeline = sanitizeChronologicalTimelineList(
      snap.chronologicalTimeline,
    );
    const snapKeyEvents = cleanField(snap.keyEvents, 420);
    const snapResources = cleanField(snap.resources, 240);
    const snapValidLoc = sanitizeMemoryLocation(
      cleanJournalSummaryArtifactText(String(snap.location || '')),
      120,
    );
    const snapLastMetTime = cleanField(snap.lastMetTime, 120);
    const snapLastMetLocation = sanitizeMemoryLocation(
      cleanJournalSummaryArtifactText(String(snap.lastMetLocation || '')),
      120,
    );
    const snapLastMetWith = sanitizeEntityList(snap.lastMetWith, 12);
    const snapVr = cleanField(snap.vrIdentityAndLocation, 260);
    const snapIrl = cleanField(snap.irlIdentityAndLocation, 260);
    snapMap.set(p, {
      pageNumber: p,
      ...(snapIdentity ? { identity: snapIdentity } : {}),
      ...(snapPersonality ? { personality: snapPersonality } : {}),
      ...(snapRelationship ? { relationship: snapRelationship } : {}),
      ...(snapFirstEncounter ? { firstEncounter: snapFirstEncounter } : {}),
      ...(snapTimeline.length ? { chronologicalTimeline: snapTimeline } : {}),
      ...(snapKeyEvents ? { keyEvents: snapKeyEvents } : {}),
      latestImpression: cleanField(snap.latestImpression, 320),
      activeGoalOrSecret: cleanField(snap.activeGoalOrSecret, 480),
      ...(snapResources ? { resources: snapResources } : {}),
      location: snapValidLoc || UNKNOWN_NPC_LOCATION_LABEL,
      ...(snapLastMetTime ? { lastMetTime: snapLastMetTime } : {}),
      ...(snapLastMetLocation ? { lastMetLocation: snapLastMetLocation } : {}),
      ...(snapLastMetWith.length ? { lastMetWith: snapLastMetWith } : {}),
      ...(snapVr ? { vrIdentityAndLocation: snapVr } : {}),
      ...(snapIrl ? { irlIdentityAndLocation: snapIrl } : {}),
    });
  }
  if (!snapMap.has(lastSeenPage)) {
    snapMap.set(lastSeenPage, {
      pageNumber: lastSeenPage,
      ...(identity ? { identity } : {}),
      ...(personality ? { personality } : {}),
      ...(relationship ? { relationship } : {}),
      ...(firstEncounter ? { firstEncounter } : {}),
      ...(chronologicalTimeline.length ? { chronologicalTimeline } : {}),
      ...(keyEvents ? { keyEvents } : {}),
      latestImpression,
      activeGoalOrSecret,
      ...(resources ? { resources } : {}),
      location,
      ...(lastMetTime ? { lastMetTime } : {}),
      ...(lastMetLocation ? { lastMetLocation } : {}),
      ...(lastMetWith.length ? { lastMetWith } : {}),
      ...(vrIdentityAndLocation ? { vrIdentityAndLocation } : {}),
      ...(irlIdentityAndLocation ? { irlIdentityAndLocation } : {}),
    });
  }
  const snapshotsByPage = Array.from(snapMap.values())
    .sort((a, b) => a.pageNumber - b.pageNumber)
    .slice(-MAX_NPC_SNAPSHOTS_PER_DOSSIER);

  return {
    id: `npcd_${normalizeCharacterKey(name).replace(/\s+/g, '_').slice(0, 24)}`,
    name,
    ...(identity ? { identity } : {}),
    ...(personality ? { personality } : {}),
    ...(relationship ? { relationship } : {}),
    ...(firstEncounter ? { firstEncounter } : {}),
    ...(chronologicalTimeline.length ? { chronologicalTimeline } : {}),
    ...(keyEvents ? { keyEvents } : {}),
    latestImpression,
    activeGoalOrSecret,
    ...(resources ? { resources } : {}),
    location,
    ...(lastMetTime ? { lastMetTime } : {}),
    ...(lastMetLocation ? { lastMetLocation } : {}),
    ...(lastMetWith.length ? { lastMetWith } : {}),
    ...(vrIdentityAndLocation ? { vrIdentityAndLocation } : {}),
    ...(irlIdentityAndLocation ? { irlIdentityAndLocation } : {}),
    lastSeenPage,
    updatedAt,
    snapshotsByPage,
  };
}

export function sanitizeDynamicNpcDossierList(
  raw: unknown,
  filterOpts?: NpcDossierFilterOptions,
): DynamicNpcDossier[] {
  if (!Array.isArray(raw)) return [];
  const { hasMcFilter, mcKeys, mcCoreTokens } = buildNpcDossierMcMatchers(filterOpts);
  const rawCandidateNames = Array.from(
    new Set([
      ...(filterOpts?.rosterNames || []),
      ...raw
        .map((item) => trimClean(String((item as Partial<DynamicNpcDossier>)?.name || ''), 64))
        .filter((n) => n && !(hasMcFilter && isMcNameOrVariant(n, mcKeys, mcCoreTokens))),
    ]),
  );
  const pass1Opts: NpcDossierFilterOptions = {
    ...(filterOpts || {}),
    rosterNames: rawCandidateNames,
  };
  const prelim: DynamicNpcDossier[] = [];
  for (const item of raw) {
    const clean = sanitizeDynamicNpcDossier(
      item as Partial<DynamicNpcDossier>,
      pass1Opts,
    );
    if (clean) prelim.push(clean);
  }
  const allRosterNames = Array.from(
    new Set([...rawCandidateNames, ...prelim.map((d) => d.name)]),
  );
  const byKey = new Map<string, DynamicNpcDossier>();
  for (const item of prelim) {
    const resolvedName = canonicalizeNpcDossierName(item.name, allRosterNames);
    if (hasMcFilter && isMcNameOrVariant(resolvedName, mcKeys, mcCoreTokens)) continue;
    if (
      !isValidNpcDossierName(resolvedName, {
        trustedShortNames: filterOpts?.trustedShortNames,
      })
    ) {
      continue;
    }
    const key = normalizeCharacterKey(resolvedName);
    if (!key) continue;
    const normalizedItem: DynamicNpcDossier = {
      ...item,
      id: `npcd_${key.replace(/\s+/g, '_').slice(0, 24)}`,
      name: resolvedName,
    };
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, normalizedItem);
    } else {
      byKey.set(key, mergeTwoNpcDossierCards(prev, normalizedItem, resolvedName));
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => b.lastSeenPage - a.lastSeenPage || (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, MAX_DYNAMIC_NPC_DOSSIERS);
}

export function mergeUpdatedNpcDossiers(
  existing: DynamicNpcDossier[] | undefined,
  updates: Array<{
    name: string;
    identity?: string;
    personality?: string;
    relationship?: string;
    firstEncounter?: string;
    chronologicalTimeline?: string[];
    timelineMilestone?: string;
    keyEvents?: string;
    latestImpression?: string;
    activeGoalOrSecret?: string;
    resources?: string;
    location?: string;
    lastMetTime?: string;
    lastMetLocation?: string;
    lastMetWith?: string[];
    vrIdentityAndLocation?: string;
    irlIdentityAndLocation?: string;
  }>,
  pageNumber: number,
  filterOpts?: NpcDossierFilterOptions,
): DynamicNpcDossier[] {
  const safePage = Math.max(1, Math.floor(pageNumber || 1));
  const { hasMcFilter, mcKeys, mcCoreTokens } = buildNpcDossierMcMatchers(filterOpts);
  const rawCombinedRoster = Array.from(
    new Set([
      ...(filterOpts?.rosterNames || []),
      ...(existing || [])
        .map((d) => String(d?.name || '').trim())
        .filter((n) => n && !(hasMcFilter && isMcNameOrVariant(n, mcKeys, mcCoreTokens))),
      ...(updates || [])
        .map((u) => String(u?.name || '').trim())
        .filter((n) => n && !(hasMcFilter && isMcNameOrVariant(n, mcKeys, mcCoreTokens))),
    ]),
  );
  const sanitizedExisting = sanitizeDynamicNpcDossierList(existing || [], {
    ...(filterOpts || {}),
    rosterNames: rawCombinedRoster,
  });
  const rosterNames = Array.from(
    new Set([
      ...rawCombinedRoster,
      ...sanitizedExisting.map((d) => d.name),
      ...(updates || [])
        .map((u) => String(u?.name || '').trim())
        .filter((n) => n && !(hasMcFilter && isMcNameOrVariant(n, mcKeys, mcCoreTokens)))
        .map((n) => canonicalizeNpcDossierName(n, rawCombinedRoster))
        .filter(Boolean),
    ]),
  );
  const byKey = new Map<string, DynamicNpcDossier>();
  for (const item of sanitizedExisting) {
    const canonName = canonicalizeNpcDossierName(item.name, rosterNames);
    if (hasMcFilter && isMcNameOrVariant(canonName, mcKeys, mcCoreTokens)) continue;
    if (
      !isValidNpcDossierName(canonName, {
        trustedShortNames: filterOpts?.trustedShortNames,
      })
    ) {
      continue;
    }
    const key = normalizeCharacterKey(canonName);
    if (!key) continue;
    const normalizedItem: DynamicNpcDossier = {
      ...item,
      id: `npcd_${key.replace(/\s+/g, '_').slice(0, 24)}`,
      name: canonName,
    };
    const prev = byKey.get(key);
    byKey.set(
      key,
      prev ? mergeTwoNpcDossierCards(prev, normalizedItem, canonName) : normalizedItem,
    );
  }
  const nowTs = Date.now();
  const cleanUpdText = (val: unknown, maxLen: number): string => {
    const cleaned = cleanJournalSummaryArtifactText(String(val || ''));
    if (!cleaned || isTrivialTransactionOrAddressClutter(cleaned)) return '';
    return trimClean(cleaned, maxLen);
  };
  for (const upd of updates || []) {
    const rawUpdName = String(upd?.name || '').trim();
    if (!rawUpdName) continue;
    if (hasMcFilter && isMcNameOrVariant(rawUpdName, mcKeys, mcCoreTokens)) continue;
    const cleanName = canonicalizeNpcDossierName(rawUpdName, rosterNames);
    if (hasMcFilter && isMcNameOrVariant(cleanName, mcKeys, mcCoreTokens)) continue;
    if (
      !isValidNpcDossierName(cleanName, {
        trustedShortNames: filterOpts?.trustedShortNames,
      })
    ) {
      continue;
    }
    const key = normalizeCharacterKey(cleanName);
    if (!key) continue;
    const prev = byKey.get(key);
    const nextIdentity =
      cleanUpdText(upd.identity, 160) || prev?.identity || '';
    const nextPersonality =
      cleanUpdText(upd.personality, 180) || prev?.personality || '';
    const nextRelationship =
      cleanUpdText(upd.relationship, 220) || prev?.relationship || '';
    const incomingFirstEnc = cleanUpdText(upd.firstEncounter, 260);
    const formattedIncomingFirstEnc =
      incomingFirstEnc && !/^\[(?:Tr\.|Trang)\s*\d+/i.test(incomingFirstEnc)
        ? `[Tr. ${safePage}] ${incomingFirstEnc}`
        : incomingFirstEnc;
    // Bảo vệ tuyệt đối mốc gặp gỡ đầu tiên: KHÔNG BAO GIỜ ghi đè bằng lần gặp sau
    const earliestPrevPage = prev?.snapshotsByPage?.length
      ? Math.min(...prev.snapshotsByPage.map((s) => s.pageNumber))
      : prev?.lastSeenPage;
    const nextFirstEncounter = pickImmutableFirstEncounter(
      prev?.firstEncounter,
      formattedIncomingFirstEnc,
      earliestPrevPage,
      safePage,
    );
    const rawMilestone = cleanUpdText(upd.timelineMilestone, 200);
    const formattedMilestone =
      rawMilestone && !/^\[(?:Tr\.|Trang)\s*\d+/i.test(rawMilestone)
        ? `[Tr. ${safePage}] ${rawMilestone}`
        : rawMilestone;
    const incomingTimelineArr = [
      ...(Array.isArray(upd.chronologicalTimeline) ? upd.chronologicalTimeline : []),
      ...(formattedMilestone ? [formattedMilestone] : []),
    ];
    const nextChronologicalTimeline = mergeChronologicalTimelines(
      prev?.chronologicalTimeline,
      incomingTimelineArr,
    );
    const incomingEvents = cleanUpdText(upd.keyEvents, 420);
    const nextKeyEvents = incomingEvents
      ? incomingEvents.length >= (prev?.keyEvents || '').length
        ? incomingEvents
        : prev?.keyEvents || incomingEvents
      : prev?.keyEvents || '';
    const nextImp =
      cleanUpdText(upd.latestImpression, 320) ||
      prev?.latestImpression ||
      '';
    const nextGoal =
      cleanUpdText(upd.activeGoalOrSecret, 480) ||
      prev?.activeGoalOrSecret ||
      '';
    const nextResources =
      cleanUpdText(upd.resources, 240) ||
      prev?.resources ||
      '';
    const nextLocation =
      sanitizeMemoryLocation(cleanJournalSummaryArtifactText(String(upd.location || '')), 120) ||
      sanitizeMemoryLocation(prev?.location, 120) ||
      UNKNOWN_NPC_LOCATION_LABEL;
    const nextLastMetTime =
      cleanUpdText(upd.lastMetTime, 120) ||
      prev?.lastMetTime ||
      '';
    const nextLastMetLocation =
      sanitizeMemoryLocation(
        cleanJournalSummaryArtifactText(String(upd.lastMetLocation || '')),
        120,
      ) ||
      (nextLocation !== UNKNOWN_NPC_LOCATION_LABEL ? nextLocation : '') ||
      prev?.lastMetLocation ||
      '';
    const updMetWith = sanitizeEntityList(upd.lastMetWith, 12);
    const nextLastMetWith =
      updMetWith.length > 0 ? updMetWith : prev?.lastMetWith || [];
    const nextVr =
      cleanUpdText(upd.vrIdentityAndLocation, 260) ||
      prev?.vrIdentityAndLocation ||
      '';
    const rawIrlCand = cleanUpdText(upd.irlIdentityAndLocation, 260);
    const isUnknownIrlPlaceholder =
      !rawIrlCand ||
      /^(?:chưa\s*(?:rõ|biết|tiết\s*lộ|hé\s*lộ)|không\s*(?:rõ|biết)|ẩn\s*danh|unknown|none|n\/a|-|—)/i.test(
        rawIrlCand,
      );
    const nextIrl =
      (!isUnknownIrlPlaceholder ? rawIrlCand : '') ||
      prev?.irlIdentityAndLocation ||
      '';
    if (
      !nextIdentity &&
      !nextPersonality &&
      !nextRelationship &&
      !nextFirstEncounter &&
      nextChronologicalTimeline.length === 0 &&
      !nextKeyEvents &&
      !nextImp &&
      !nextGoal &&
      !nextResources &&
      nextLocation === UNKNOWN_NPC_LOCATION_LABEL &&
      !nextLastMetTime &&
      !nextLastMetLocation &&
      nextLastMetWith.length === 0 &&
      !nextVr &&
      !nextIrl
    ) {
      continue;
    }

    const prevSnaps = Array.isArray(prev?.snapshotsByPage)
      ? [...prev.snapshotsByPage]
      : prev
        ? [
            {
              pageNumber: prev.lastSeenPage,
              ...(prev.identity ? { identity: prev.identity } : {}),
              ...(prev.personality ? { personality: prev.personality } : {}),
              ...(prev.relationship ? { relationship: prev.relationship } : {}),
              ...(prev.firstEncounter ? { firstEncounter: prev.firstEncounter } : {}),
              ...(prev.chronologicalTimeline?.length
                ? { chronologicalTimeline: prev.chronologicalTimeline }
                : {}),
              ...(prev.keyEvents ? { keyEvents: prev.keyEvents } : {}),
              latestImpression: prev.latestImpression,
              activeGoalOrSecret: prev.activeGoalOrSecret,
              ...(prev.resources ? { resources: prev.resources } : {}),
              location: sanitizeMemoryLocation(prev.location, 120) || UNKNOWN_NPC_LOCATION_LABEL,
              ...(prev.lastMetTime ? { lastMetTime: prev.lastMetTime } : {}),
              ...(prev.lastMetLocation ? { lastMetLocation: prev.lastMetLocation } : {}),
              ...(prev.lastMetWith?.length ? { lastMetWith: prev.lastMetWith } : {}),
              ...(prev.vrIdentityAndLocation
                ? { vrIdentityAndLocation: prev.vrIdentityAndLocation }
                : {}),
              ...(prev.irlIdentityAndLocation
                ? { irlIdentityAndLocation: prev.irlIdentityAndLocation }
                : {}),
            },
          ]
        : [];
    const filteredSnaps = prevSnaps.filter((s) => s.pageNumber !== safePage);
    filteredSnaps.push({
      pageNumber: safePage,
      ...(nextIdentity ? { identity: nextIdentity } : {}),
      ...(nextPersonality ? { personality: nextPersonality } : {}),
      ...(nextRelationship ? { relationship: nextRelationship } : {}),
      ...(nextFirstEncounter ? { firstEncounter: nextFirstEncounter } : {}),
      ...(nextChronologicalTimeline.length
        ? { chronologicalTimeline: nextChronologicalTimeline }
        : {}),
      ...(nextKeyEvents ? { keyEvents: nextKeyEvents } : {}),
      latestImpression: nextImp,
      activeGoalOrSecret: nextGoal,
      ...(nextResources ? { resources: nextResources } : {}),
      location: nextLocation,
      ...(nextLastMetTime ? { lastMetTime: nextLastMetTime } : {}),
      ...(nextLastMetLocation ? { lastMetLocation: nextLastMetLocation } : {}),
      ...(nextLastMetWith.length ? { lastMetWith: nextLastMetWith } : {}),
      ...(nextVr ? { vrIdentityAndLocation: nextVr } : {}),
      ...(nextIrl ? { irlIdentityAndLocation: nextIrl } : {}),
    });
    filteredSnaps.sort((a, b) => a.pageNumber - b.pageNumber);

    byKey.set(key, {
      id: `npcd_${key.replace(/\s+/g, '_').slice(0, 24)}`,
      name: cleanName,
      ...(nextIdentity ? { identity: nextIdentity } : {}),
      ...(nextPersonality ? { personality: nextPersonality } : {}),
      ...(nextRelationship ? { relationship: nextRelationship } : {}),
      ...(nextFirstEncounter ? { firstEncounter: nextFirstEncounter } : {}),
      ...(nextChronologicalTimeline.length
        ? { chronologicalTimeline: nextChronologicalTimeline }
        : {}),
      ...(nextKeyEvents ? { keyEvents: nextKeyEvents } : {}),
      latestImpression: nextImp,
      activeGoalOrSecret: nextGoal,
      ...(nextResources ? { resources: nextResources } : {}),
      location: nextLocation,
      ...(nextLastMetTime ? { lastMetTime: nextLastMetTime } : {}),
      ...(nextLastMetLocation ? { lastMetLocation: nextLastMetLocation } : {}),
      ...(nextLastMetWith.length ? { lastMetWith: nextLastMetWith } : {}),
      ...(nextVr ? { vrIdentityAndLocation: nextVr } : {}),
      ...(nextIrl ? { irlIdentityAndLocation: nextIrl } : {}),
      lastSeenPage: Math.max(prev?.lastSeenPage || 1, safePage),
      updatedAt: nowTs,
      snapshotsByPage: filteredSnaps.slice(-MAX_NPC_SNAPSHOTS_PER_DOSSIER),
    });
  }
  return Array.from(byKey.values())
    .sort((a, b) => b.lastSeenPage - a.lastSeenPage || (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, MAX_DYNAMIC_NPC_DOSSIERS);
}

interface MvuNpcRichHint {
  name: string;
  roleOrRelation?: string;
  status?: string;
  location?: string;
  affection?: string;
}

function extractNpcRichMetadataFromMvuState(
  mvuState: unknown,
): Map<string, MvuNpcRichHint> {
  const out = new Map<string, MvuNpcRichHint>();
  if (!mvuState || typeof mvuState !== 'object') return out;

  const register = (hint: MvuNpcRichHint) => {
    const cleanName = trimClean(hint.name, 64);
    if (!isValidNpcDossierName(cleanName, { trustedShortNames: [cleanName] })) return;
    const key = normalizeCharacterKey(cleanName);
    if (!key) return;
    const prev = out.get(key);
    out.set(key, {
      name: prev?.name || cleanName,
      roleOrRelation: hint.roleOrRelation || prev?.roleOrRelation,
      status: hint.status || prev?.status,
      location: hint.location || prev?.location,
      affection: hint.affection || prev?.affection,
    });
  };

  const inspectObjectEntry = (fallbackName: string, obj: Record<string, unknown>) => {
    const explicitName = obj.name ?? obj.ten ?? obj.characterName ?? obj.npcName;
    const name = isCleanNameString(explicitName)
      ? String(explicitName).trim()
      : fallbackName;
    if (!isCleanNameString(name)) return;
    const roleVal =
      obj.role ?? obj.vaiTro ?? obj.relation ?? obj.relationship ?? obj.quanHe ?? obj.title ?? obj.chucDanh ?? obj.faction;
    const statusVal =
      obj.status ?? obj.trangThai ?? obj.mood ?? obj.note ?? obj.notes ?? obj.summary ?? obj.state;
    const locVal = obj.location ?? obj.viTri ?? obj.diaDiem ?? obj.currentLocation;
    const affVal = obj.affection ?? obj.haoCam ?? obj.bond ?? obj.loyalty ?? obj.trust ?? obj.level;
    register({
      name,
      roleOrRelation: typeof roleVal === 'string' ? trimClean(roleVal, 80) : undefined,
      status: typeof statusVal === 'string' ? trimClean(statusVal, 120) : undefined,
      location: typeof locVal === 'string' ? sanitizeMemoryLocation(locVal, 90) : undefined,
      affection:
        typeof affVal === 'number' || typeof affVal === 'string'
          ? trimClean(String(affVal), 40)
          : undefined,
    });
  };

  const root = mvuState as Record<string, unknown>;
  const containers: Array<Record<string, unknown>> = [root];
  for (const val of Object.values(root)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      containers.push(val as Record<string, unknown>);
    }
  }
  const npcFieldRe =
    /^(?:companions?|party|crew|crewmembers?|dongdoi|npcs|npclist|relationships?|quanhe|affection|haocam|harem|allies|friends|characters|team|guildmembers?|bonds?|social|contacts?|members?|nakama|thuyenvien|bandonghanh|danhsachnpc|nhanvatphu|cacnhanvat)$/i;

  for (const box of containers) {
    for (const [key, val] of Object.entries(box)) {
      const compact = key.replace(/[^a-zA-Z0-9]/g, '');
      if (!npcFieldRe.test(compact) || !val) continue;
      if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === 'string') {
            const clean = item.replace(/\([^)]*\)/g, '').trim();
            if (isCleanNameString(clean)) register({ name: clean });
          } else if (item && typeof item === 'object' && !Array.isArray(item)) {
            inspectObjectEntry('', item as Record<string, unknown>);
          }
        }
      } else if (typeof val === 'object') {
        const objVal = val as Record<string, unknown>;
        if (
          typeof objVal.name === 'string' &&
          ('location' in objVal ||
            'status' in objVal ||
            'hp' in objVal ||
            'level' in objVal ||
            'role' in objVal ||
            'relation' in objVal)
        ) {
          inspectObjectEntry('', objVal);
          continue;
        }
        for (const [k, v] of Object.entries(objVal)) {
          const compactSub = k.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (
            MVU_META_MAP_KEYS.has(compactSub) ||
            NPC_DOSSIER_SCHEMA_KEY_STOPWORDS.has(compactSub)
          ) {
            continue;
          }
          const cleanKey = k.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
          if (v && typeof v === 'object' && !Array.isArray(v)) {
            inspectObjectEntry(cleanKey, v as Record<string, unknown>);
          } else if (isCleanNameString(cleanKey) && isValidNpcDossierName(cleanKey)) {
            const valStr =
              typeof v === 'string' || typeof v === 'number'
                ? trimClean(String(v), 80)
                : undefined;
            register({
              name: cleanKey,
              status: valStr,
            });
          }
        }
      }
    }
  }
  return out;
}

const NPC_ROLE_CUE_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /\b(?:nữ\s*hoàng\s*hải\s*tặc|xà\s*cơ|nữ\s*đế|hoàng\s*hậu|nữ\s*hoàng)\b/iu, label: 'Nữ hoàng / Vương tộc' },
  { re: /\b(?:quốc\s*vương|đức\s*vua|nhà\s*vua|vua\s*hải\s*tặc|hoàng\s*đế)\b/iu, label: 'Quốc vương / Lãnh tụ' },
  { re: /\b(?:thủy\s*sư\s*đô\s*đốc|đô\s*đốc|phó\s*đô\s*đốc|hải\s*quân)\b/iu, label: 'Sĩ quan Hải quân' },
  { re: /\b(?:tứ\s*hoàng|thất\s*vũ\s*hải)\b/iu, label: 'Cường giả Đại Hải Trình' },
  { re: /\b(?:thuyền\s*trưởng|đội\s*trưởng|tông\s*chủ|bang\s*chủ)\b/iu, label: 'Thuyền trưởng / Thủ lĩnh' },
  { re: /\b(?:phó\s*thuyền\s*trưởng|vua\s*bóng\s*tối|kiếm\s*sĩ)\b/iu, label: 'Kiếm sĩ / Phó thuyền trưởng' },
  { re: /\b(?:hoa\s*tiêu|hàng\s*hải)\b/iu, label: 'Hoa tiêu' },
  { re: /\b(?:bác\s*sĩ|thầy\s*thuốc|y\s*sư)\b/iu, label: 'Bác sĩ' },
  { re: /\b(?:đầu\s*bếp)\b/iu, label: 'Đầu bếp' },
  { re: /\b(?:xạ\s*thủ)\b/iu, label: 'Xạ thủ' },
  { re: /\b(?:khảo\s*cổ|nhà\s*khảo\s*cổ)\b/iu, label: 'Nhà khảo cổ' },
  { re: /\b(?:thợ\s*đóng\s*tàu)\b/iu, label: 'Thợ đóng tàu' },
  { re: /\b(?:nhạc\s*công)\b/iu, label: 'Nhạc công' },
  { re: /\b(?:lái\s*tàu|người\s*cá)\b/iu, label: 'Người lái tàu / Chiến binh' },
  { re: /\b(?:vợ|phu\s*nhân|người\s*yêu|bà\s*xã|ái\s*thê|đạo\s*lữ)\b/iu, label: 'Người thương / Bạn đời' },
  { re: /\b(?:đồng\s*đội|đồng\s*hành|thuyền\s*viên|nakama|bạn\s*đồng\s*hành)\b/iu, label: 'Đồng đội / Bạn đồng hành' },
  { re: /\b(?:sư\s*phụ|tiền\s*bối|trưởng\s*lão)\b/iu, label: 'Sư phụ / Tiền bối' },
  { re: /\b(?:đối\s*thủ|kẻ\s*thù|kẻ\s*địch|phản\s*diện)\b/iu, label: 'Đối thủ / Thế lực đối địch' },
];

export interface LocalNpcDossierExtractedUpdate {
  name: string;
  lastSeenPage: number;
  identity?: string;
  personality?: string;
  relationship?: string;
  firstEncounter?: string;
  chronologicalTimeline?: string[];
  keyEvents?: string;
  latestImpression: string;
  activeGoalOrSecret: string;
  location?: string;
  lastMetTime?: string;
  lastMetLocation?: string;
  lastMetWith?: string[];
  resources?: string;
}

// Strict dialogue-attribution & titled-name patterns ONLY (NO blind capitalized scraping, NEVER crossing '.', ',', '!', '?', or newlines)
const STRICT_DIALOGUE_SPEAKER_VERB_PATTERN =
  '(?:nói|đáp|trả\\s*lời|hỏi|cười|mỉm\\s*cười|bật\\s*cười|khẽ\\s*cười|cười\\s*(?:nhạt|lớn|lạnh|tươi|khẽ|vang|ha\\s*hả|khà\\s*khà|khúc\\s*khích)|lên\\s*tiếng|cất\\s*tiếng|thì\\s*thầm|quát|gầm|hét(?:\\s*lên)?|gào\\s*lên|kêu\\s*lên|thốt\\s*(?:lên|ra)|buột\\s*miệng|tiếp\\s*lời|cắt\\s*ngang|trầm\\s*giọng|lạnh\\s*giọng|gằn\\s*giọng|lẩm\\s*bẩm|thở\\s*dài|nhíu\\s*mày|cau\\s*mày|gật\\s*đầu|lắc\\s*đầu|bảo|khẽ\\s*bảo|gọi|nhắc|cảnh\\s*báo|tuyên\\s*bố|giải\\s*thích|đề\\s*nghị|reo\\s*lên|hừ\\s*lạnh)';

const STRICT_NAME_TOKEN_PATTERN = '[\\p{Lu}][\\p{L}-]{1,18}';
// Strictly horizontal spaces ONLY — NEVER bridge across '.', ',', '!', '?', single-letter initials, or newlines
const STRICT_NAME_PHRASE_PATTERN = `${STRICT_NAME_TOKEN_PATTERN}(?:[ \\t]+${STRICT_NAME_TOKEN_PATTERN}){0,3}`;
const STRICT_ADVERB_BRIDGE = '(?:[ \\t]+[\\p{Ll}-]{1,12}){0,2}';

// Rule 2A-1: Closing quote "..." immediately followed by Name + speaking/reacting verb on the SAME line
const STRICT_AFTER_QUOTE_SPEAKER_RE = new RegExp(
  `["”」』»][ \\t]*(?:—[ \\t]*|-[ \\t]*)?(${STRICT_NAME_PHRASE_PATTERN})${STRICT_ADVERB_BRIDGE}[ \\t]+${STRICT_DIALOGUE_SPEAKER_VERB_PATTERN}\\b`,
  'gu',
);

// Rule 2A-2: Name + speaking/reacting verb immediately before opening quote "..." within the SAME sentence/line
const STRICT_BEFORE_QUOTE_SPEAKER_RE = new RegExp(
  `(?:^|[.!?;…,][ \\t]+)(${STRICT_NAME_PHRASE_PATTERN})${STRICT_ADVERB_BRIDGE}[ \\t]+${STRICT_DIALOGUE_SPEAKER_VERB_PATTERN}[^"“「『\\n.!?,]{0,44}[:：,]?[ \\t]*["“「『]`,
  'gu',
);

// Rule 2A-3: Direct Name: "..." on the SAME line
const STRICT_COLON_QUOTE_SPEAKER_RE = new RegExp(
  `(?:^|[.!?;…][ \\t]+)(${STRICT_NAME_PHRASE_PATTERN})[ \\t]*[:：][ \\t]*["“「『]`,
  'gu',
);

// Rule 2B-1: Explicit Honorific Title + Proper Name within the SAME clause (e.g. "Thủy Sư Đô Đốc Sakazuki", "Vua Neptune", "Đô Đốc Kizaru")
const STRICT_TITLED_PERSON_RE = new RegExp(
  `\\b((?:Thủy[ \\t]+Sư[ \\t]+Đô[ \\t]+Đốc|Phó[ \\t]+Đô[ \\t]+Đốc|Đô[ \\t]+Đốc|Vua|Quốc[ \\t]+Vương|Nữ[ \\t]+Hoàng|Hoàng[ \\t]+Đế|Công[ \\t]+Chúa|Hoàng[ \\t]+Tử|Thuyền[ \\t]+Trưởng|Phó[ \\t]+Thuyền[ \\t]+Trưởng|Tứ[ \\t]+Hoàng|Thất[ \\t]+Vũ[ \\t]+Hải|Đại[ \\t]+Tướng|Tướng[ \\t]+Quân|Tiến[ \\t]+Sĩ|Bác[ \\t]+Sĩ|Sư[ \\t]+Phụ|Trưởng[ \\t]+Lão|Tông[ \\t]+Chủ|Bang[ \\t]+Chủ|Giáo[ \\t]+Chủ|Hiệu[ \\t]+Trưởng|Đội[ \\t]+Trưởng)[ \\t]+${STRICT_NAME_TOKEN_PATTERN}(?:[ \\t]+${STRICT_NAME_TOKEN_PATTERN}){0,2})\\b`,
  'gu',
);

function detectStrictDialogueAndTitledNpcsInText(
  text: string,
  mcKeys: Set<string>,
  mcCoreTokens: Set<string>,
  rosterNames: string[],
  trustedShortNames?: Iterable<string> | null,
): string[] {
  const cleanText = stripInlineMarkdownForNpcScan(text);
  if (!cleanText.trim()) return [];
  const found = new Map<string, string>();

  const tryRegister = (rawCand: string) => {
    const rawTrimmed = String(rawCand || '').trim();
    if (!rawTrimmed || /[.,!?;:\r\n]/.test(rawTrimmed)) return;
    if (isMcNameOrVariant(rawTrimmed, mcKeys, mcCoreTokens)) return;

    // Strip leading common sentence-start filler words (e.g., "Còn Nami" -> "Nami"),
    // while strictly preserving real Vietnamese surnames (e.g., "Trần", "Hoàng", "Vương", "Trương", "Hồ")
    const VIETNAMESE_SURNAME_LEADING_GUARD = new Set<string>([
      'nguyễn', 'trần', 'lê', 'phạm', 'hoàng', 'huỳnh', 'phan', 'vũ', 'võ',
      'đặng', 'bùi', 'đỗ', 'hồ', 'ngô', 'dương', 'lý', 'đinh', 'vương',
      'trương', 'đoàn', 'lâm', 'cao', 'tô', 'hà', 'tạ', 'trịnh', 'chu',
      'đào', 'lưu', 'kiều', 'tống', 'lương', 'thái', 'mai', 'châu', 'đường',
      'triệu', 'tôn', 'phùng', 'quách', 'nghiêm', 'khổng', 'diệp', 'hứa',
    ]);
    const words = rawTrimmed.split(/[ \t]+/).filter(Boolean);
    while (words.length > 1) {
      const firstLower = words[0].toLowerCase();
      if (VIETNAMESE_SURNAME_LEADING_GUARD.has(firstLower)) {
        break;
      }
      const firstNorm = normalizeMemoryTextKey(words[0]);
      if (
        HARD_NON_NPC_ANY_TOKEN_VI.has(firstLower) ||
        HARD_NON_NPC_LEADING_OR_SINGLE_VI.has(firstLower) ||
        COMMON_CAPITALIZED_STARTERS.has(firstNorm) ||
        STOP_WORDS.has(firstNorm) ||
        NON_NPC_SINGLE_WORDS.has(firstNorm) ||
        VIETNAMESE_NPC_PRONOUN_TITLE_STOPWORDS.has(firstNorm) ||
        NON_NPC_DOMAIN_AND_GARBAGE_EXACT.has(firstNorm)
      ) {
        words.shift();
      } else {
        break;
      }
    }
    if (!words.length) return;
    const cleanedCandidate = words.join(' ');
    if (isGarbageOrFakeNpcName(cleanedCandidate)) return;
    const canonical = validateAndCanonicalizeNpcDossierName(cleanedCandidate, {
      rosterNames,
      trustedShortNames,
    });
    if (!canonical) return;
    if (isMcNameOrVariant(canonical, mcKeys, mcCoreTokens)) return;
    const key = normalizeCharacterKey(canonical);
    if (!key) return;
    if (!found.has(key)) found.set(key, canonical);
  };

  // Scan strictly line-by-line (NEVER bridging across newlines)
  const lines = cleanText.split(/\r?\n+/);
  for (const line of lines) {
    if (!line.trim()) continue;
    for (const re of [
      STRICT_AFTER_QUOTE_SPEAKER_RE,
      STRICT_BEFORE_QUOTE_SPEAKER_RE,
      STRICT_COLON_QUOTE_SPEAKER_RE,
    ]) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line)) !== null) {
        if (m[1]) tryRegister(m[1]);
      }
    }
    // For titled proper names, split strictly by clause punctuation so titles NEVER bridge '.', ',', '!', '?'
    for (const clause of line.split(/[.,!?;:…]+/)) {
      if (!clause.trim()) continue;
      STRICT_TITLED_PERSON_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = STRICT_TITLED_PERSON_RE.exec(clause)) !== null) {
        if (m[1]) tryRegister(m[1]);
      }
    }
  }

  // Also detect exact mentions of canonical multi-word character names from CANONICAL_NPC_ALIAS_MAP (e.g. "Monkey D. Luffy", "Roronoa Zoro", "Tony Tony Chopper", "Nico Robin", "Boa Hancock")
  const normPadded = ` ${normalizeMemoryTextKey(cleanText)} `;
  for (const [aliasNorm, canonicalDisplay] of Object.entries(CANONICAL_NPC_ALIAS_MAP)) {
    if (!aliasNorm.includes(' ')) continue;
    if (normPadded.includes(` ${aliasNorm} `)) {
      if (!isMcNameOrVariant(canonicalDisplay, mcKeys, mcCoreTokens)) {
        const key = normalizeCharacterKey(canonicalDisplay);
        if (key && !found.has(key)) found.set(key, canonicalDisplay);
      }
    }
  }

  return Array.from(found.values());
}

/**
 * Deterministically extracts & updates clean, deduplicated NPC dossiers strictly from 2 trusted sources:
 * 1) `mvu_state` companions/crew/relationships + active World Lorebook characters
 * 2) Strict dialogue attribution ("..." + speaking verb) and Honorific Title + Full Proper Name
 * Never runs blind capitalized-word scraping; strictly excludes MC & MC variants, Devil Fruits/skills/ships/places/orgs;
 * blocks 1-word names under 4 characters unless explicitly present in MVU or active Lorebook;
 * extracts real geographical locations from the nearest paragraph mentioning each NPC (falling back to 'Chưa rõ vị trí').
 */
export function extractLocalNpcDossierUpdatesFromTurns(options: {
  turns: Turn[];
  mcName?: string;
  latestMvuState?: unknown;
  mvuSnapshotsByPage?: Record<number, unknown>;
  knownNames?: string[];
  lorebookCharacterNames?: string[];
  existingDossiers?: DynamicNpcDossier[];
  defaultLocation?: string;
  minMentionsForDiscoveredNpc?: number;
  focusPageNumber?: number;
}): LocalNpcDossierExtractedUpdate[] {
  const turns = Array.isArray(options.turns) ? options.turns : [];
  if (!turns.length) return [];

  // Collect MC aliases from explicit mcName, latest MVU state, and all per-page MVU snapshots
  const allMcAliasesSet = new Set<string>();
  const pushMcAlias = (v?: string) => {
    const t = String(v || '').trim();
    if (t.length >= 2) allMcAliasesSet.add(t);
  };
  pushMcAlias(options.mcName);
  pushMcAlias(extractMcNameFromMvuState(options.latestMvuState));
  if (options.mvuSnapshotsByPage) {
    for (const snap of Object.values(options.mvuSnapshotsByPage)) {
      pushMcAlias(extractMcNameFromMvuState(snap));
    }
  }
  const allMcAliases = Array.from(allMcAliasesSet);

  const mcKeys = buildMcExclusionKeySet({
    mcName: options.mcName,
    mvuState: options.latestMvuState,
    extraAliases: allMcAliases,
  });
  const mcCoreTokens = buildMcCoreTokenSet({
    mcName: options.mcName,
    mvuState: options.latestMvuState,
    extraAliases: allMcAliases,
  });

  // 1) Gather Source 1A: MVU rich hints across latest state & per-page snapshots
  const rawMvuHints = extractNpcRichMetadataFromMvuState(options.latestMvuState);
  if (options.mvuSnapshotsByPage) {
    for (const snap of Object.values(options.mvuSnapshotsByPage)) {
      const subHints = extractNpcRichMetadataFromMvuState(snap);
      for (const [k, h] of subHints.entries()) {
        if (!rawMvuHints.has(k)) {
          rawMvuHints.set(k, h);
        } else {
          const prev = rawMvuHints.get(k)!;
          rawMvuHints.set(k, {
            name: prev.name,
            roleOrRelation: prev.roleOrRelation || h.roleOrRelation,
            status: prev.status || h.status,
            location: prev.location || h.location,
            affection: prev.affection || h.affection,
          });
        }
      }
    }
  }

  // Trusted 2–3 character 1-word NPC names come STRICTLY from MVU roster + active Lorebook (NEVER prose or stale dossiers)
  const trustedShortNames: string[] = [
    ...Array.from(rawMvuHints.values()).map((h) => h.name),
    ...(options.lorebookCharacterNames || []),
  ];

  // Canonicalize & strictly validate MVU hints
  const mvuHints = new Map<string, MvuNpcRichHint>();
  for (const h of rawMvuHints.values()) {
    const canon = validateAndCanonicalizeNpcDossierName(h.name, {
      mcName: options.mcName,
      mvuState: options.latestMvuState,
      extraAliases: allMcAliases,
      trustedShortNames,
    });
    if (!canon) continue;
    const key = normalizeCharacterKey(canon);
    if (!key) continue;
    const prev = mvuHints.get(key);
    mvuHints.set(key, {
      name: canon,
      roleOrRelation: h.roleOrRelation || prev?.roleOrRelation,
      status: h.status || prev?.status,
      location:
        sanitizeMemoryLocation(h.location, 120) ||
        sanitizeMemoryLocation(prev?.location, 120) ||
        undefined,
      affection: h.affection || prev?.affection,
    });
  }

  // Existing valid dossiers (sanitized, deduplicated, and strictly filtered against MC variants & short non-roster names)
  const existingByKey = new Map<string, DynamicNpcDossier>();
  for (const d of sanitizeDynamicNpcDossierList(options.existingDossiers || [], {
    mcName: options.mcName,
    mvuState: options.latestMvuState,
    extraAliases: allMcAliases,
    trustedShortNames,
  })) {
    if (isMcNameOrVariant(d.name, mcKeys, mcCoreTokens)) continue;
    existingByKey.set(normalizeCharacterKey(d.name), d);
  }

  // Source 1B: Active World Lorebook characters + known character names (strictly validated; knownNames NEVER bypass <4-char rule)
  const source1NamesMap = new Map<string, string>();
  const registerSource1 = (raw: string) => {
    const canon = validateAndCanonicalizeNpcDossierName(raw, {
      mcName: options.mcName,
      mvuState: options.latestMvuState,
      extraAliases: allMcAliases,
      trustedShortNames,
    });
    if (!canon) return;
    const key = normalizeCharacterKey(canon);
    if (key && !source1NamesMap.has(key)) {
      source1NamesMap.set(key, canon);
    }
  };
  for (const h of mvuHints.values()) registerSource1(h.name);
  for (const d of existingByKey.values()) registerSource1(d.name);
  for (const lbName of options.lorebookCharacterNames || []) registerSource1(lbName);
  for (const kn of options.knownNames || []) registerSource1(kn);

  const trustedRosterList = Array.from(source1NamesMap.values());

  // Pre-clean all turns once (splitting into clean paragraphs for paragraph-local location lookup)
  const preparedPages = turns.map((turn, idx) => {
    const pageNumber = idx + 1;
    const cleanedAssist = cleanNarrativePreserveParagraphs(turn?.assistant || '');
    const cleanedUser = cleanNarrativePreserveParagraphs(turn?.user || '');
    const combined = `${cleanedUser}\n${cleanedAssist}`.trim();
    const rawDoubleParas = cleanedAssist
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 16);
    const paragraphs =
      rawDoubleParas.length >= 2
        ? rawDoubleParas
        : cleanedAssist
            .split(/\n+/)
            .map((p) => p.trim())
            .filter((p) => p.length >= 16);
    const sentences = splitSentencesSafe(cleanedAssist).filter(
      (s) =>
        s.length >= 20 &&
        s.length <= 420 &&
        !isTrivialTransactionOrAddressClutter(s),
    );
    return {
      pageNumber,
      combined,
      cleanedAssist,
      paragraphs,
      sentences,
    };
  });

  // Pass 1 (Source 2 ONLY): discover genuine NPCs via strict dialogue quotes + verb or Title + Full Name
  const discoveredByKey = new Map<string, { display: string; pages: Set<number> }>();
  for (const p of preparedPages) {
    if (!p.cleanedAssist) continue;
    const strictFound = detectStrictDialogueAndTitledNpcsInText(
      p.cleanedAssist,
      mcKeys,
      mcCoreTokens,
      trustedRosterList,
      trustedShortNames,
    );
    for (const rawName of strictFound) {
      const canon = validateAndCanonicalizeNpcDossierName(rawName, {
        mcName: options.mcName,
        mvuState: options.latestMvuState,
        extraAliases: allMcAliases,
        rosterNames: trustedRosterList,
        trustedShortNames,
      });
      if (!canon) continue;
      const key = normalizeCharacterKey(canon);
      if (!key) continue;
      const prev = discoveredByKey.get(key);
      if (prev) {
        prev.pages.add(p.pageNumber);
        if (canon.length > prev.display.length) prev.display = canon;
      } else {
        discoveredByKey.set(key, {
          display: canon,
          pages: new Set([p.pageNumber]),
        });
      }
    }
  }

  // Merge titled/prefixed/suffixed aliases into canonical full names across ALL trusted & discovered NPCs
  const allCombinedRosterNames = Array.from(
    new Set([
      ...trustedRosterList,
      ...Array.from(discoveredByKey.values()).map((d) => d.display),
    ]),
  );
  const allMultiWordNames = allCombinedRosterNames.filter((n) => n.includes(' '));
  const fullSuffixMap = buildTrustedSuffixCanonicalMap(allMultiWordNames);

  const finalRosterMap = new Map<string, { display: string; fromMvu: boolean }>();
  for (const name of trustedRosterList) {
    const canon = canonicalizeNpcDossierName(name, allCombinedRosterNames);
    if (
      !isValidNpcDossierName(canon, { trustedShortNames }) ||
      isMcNameOrVariant(canon, mcKeys, mcCoreTokens)
    ) {
      continue;
    }
    const key = normalizeCharacterKey(canon);
    if (!key) continue;
    finalRosterMap.set(key, {
      display: canon,
      fromMvu: Boolean(finalRosterMap.get(key)?.fromMvu) || mvuHints.has(key),
    });
  }
  for (const entry of discoveredByKey.values()) {
    const canon = canonicalizeNpcDossierName(entry.display, allCombinedRosterNames);
    if (
      !isValidNpcDossierName(canon, { trustedShortNames }) ||
      isMcNameOrVariant(canon, mcKeys, mcCoreTokens)
    ) {
      continue;
    }
    const key = normalizeCharacterKey(canon);
    if (!key) continue;
    if (!finalRosterMap.has(key)) {
      finalRosterMap.set(key, { display: canon, fromMvu: mvuHints.has(key) });
    }
  }

  // Build search aliases per canonical roster character (full name + alias keys + unambiguous surname/given-name suffix)
  const rosterEntries = Array.from(finalRosterMap.entries()).map(([key, info]) => {
    const aliases = new Set<string>();
    const fullNorm = normalizeMemoryTextKey(info.display);
    if (fullNorm) aliases.add(fullNorm);
    // Split slash aliases like "Akainu / Sakazuki" -> "akainu", "sakazuki"
    for (const part of info.display.split('/')) {
      const pn = normalizeMemoryTextKey(part.trim());
      if (pn.length >= 3) aliases.add(pn);
    }
    // Add known aliases from CANONICAL_NPC_ALIAS_MAP pointing to this canonical name
    for (const [aliasNorm, targetDisplay] of Object.entries(CANONICAL_NPC_ALIAS_MAP)) {
      if (normalizeCharacterKey(targetDisplay) === key && aliasNorm.length >= 3) {
        aliases.add(aliasNorm);
      }
    }
    const strippedTitleNorm = normalizeMemoryTextKey(
      stripLeadingNpcTitlePrefix(info.display),
    );
    if (strippedTitleNorm.length >= 3) aliases.add(strippedTitleNorm);
    const parts = fullNorm.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      const last = parts[parts.length - 1];
      if (last.length >= 4 && fullSuffixMap.get(last) === info.display) {
        aliases.add(last);
      }
    }
    return {
      key,
      display: info.display,
      fromMvu: info.fromMvu,
      aliases: Array.from(aliases),
    };
  });

  interface PageMention {
    pageNumber: number;
    paragraphLocation: string;
    bestSentence: string;
    score: number;
    mentionCount: number;
    roleCue?: string;
  }

  const npcLedger = new Map<
    string,
    {
      displayName: string;
      totalMentions: number;
      pages: Map<number, PageMention>;
    }
  >();

  // Pass 2: scan every page for exact mentions, paragraph-local geographical locations, role cues & best memorable events
  for (const p of preparedPages) {
    if (!p.combined) continue;
    const paddedNorm = ` ${normalizeMemoryTextKey(p.combined)} `;
    for (const npc of rosterEntries) {
      let mentionCount = 0;
      for (const alias of npc.aliases) {
        const needle = ` ${alias} `;
        let idx = paddedNorm.indexOf(needle);
        while (idx >= 0) {
          mentionCount += 1;
          idx = paddedNorm.indexOf(needle, idx + needle.length - 1);
        }
      }
      if (mentionCount === 0) continue;

      // Extract geographical location ONLY from paragraphs mentioning this NPC (latest paragraph first)
      let paragraphLocation = '';
      for (let pi = p.paragraphs.length - 1; pi >= 0; pi -= 1) {
        const para = p.paragraphs[pi];
        const paraNorm = ` ${normalizeMemoryTextKey(para)} `;
        if (npc.aliases.some((a) => paraNorm.includes(` ${a} `))) {
          const foundLoc = extractGeographicalLocationFromParagraph(para);
          if (foundLoc) {
            paragraphLocation = foundLoc;
            break;
          }
        }
      }

      let bestSentence = '';
      let bestScore = -1;
      let detectedRole = '';

      for (const sent of p.sentences) {
        const sentPadded = ` ${normalizeMemoryTextKey(sent)} `;
        const mentionsHere = npc.aliases.some((a) => sentPadded.includes(` ${a} `));
        if (!mentionsHere) continue;

        if (!detectedRole) {
          for (const rc of NPC_ROLE_CUE_PATTERNS) {
            if (rc.re.test(sent)) {
              detectedRole = rc.label;
              break;
            }
          }
        }

        let sc = mentionCount;
        if (DIALOGUE_QUOTE_RE.test(sent)) sc += 6;
        if (PLOT_CONFRONTATION_RE.test(sent)) sc += 8;
        if (PLOT_DEAL_AGREEMENT_RE.test(sent)) sc += 8;
        if (PLOT_MOVEMENT_TURN_RE.test(sent)) sc += 6;
        if (PLOT_SKILL_ITEM_QUEST_RE.test(sent)) sc += 5;
        if (CHARACTER_INTERACTION_VERB_RE.test(sent)) sc += 4;
        if (sent.length >= 45 && sent.length <= 220) sc += 4;
        if (sc > bestScore) {
          bestScore = sc;
          bestSentence = sent;
        }
      }

      let ledger = npcLedger.get(npc.key);
      if (!ledger) {
        ledger = {
          displayName: npc.display,
          totalMentions: 0,
          pages: new Map(),
        };
        npcLedger.set(npc.key, ledger);
      }
      ledger.totalMentions += mentionCount;
      ledger.pages.set(p.pageNumber, {
        pageNumber: p.pageNumber,
        paragraphLocation,
        bestSentence: bestSentence || trimClean(p.sentences[0] || '', 160),
        score: bestScore,
        mentionCount,
        roleCue: detectedRole || undefined,
      });
    }
  }

  // Ensure MVU companions/relationships with zero prose mentions still receive a clean dossier card
  for (const [key, hint] of mvuHints.entries()) {
    if (isMcNameOrVariant(hint.name, mcKeys, mcCoreTokens) || npcLedger.has(key)) continue;
    npcLedger.set(key, {
      displayName: hint.name,
      totalMentions: 1,
      pages: new Map([
        [
          turns.length,
          {
            pageNumber: turns.length,
            paragraphLocation: sanitizeMemoryLocation(hint.location, 120),
            bestSentence: hint.status || '',
            score: 1,
            mentionCount: 1,
            roleCue: hint.roleOrRelation,
          },
        ],
      ]),
    });
  }

  const updates: LocalNpcDossierExtractedUpdate[] = [];
  for (const [key, ledger] of npcLedger.entries()) {
    const sortedPages = Array.from(ledger.pages.values()).sort(
      (a, b) => a.pageNumber - b.pageNumber,
    );
    if (!sortedPages.length) continue;

    // If focusPageNumber is specified (per-turn incremental update), only emit NPCs present on that page
    if (
      typeof options.focusPageNumber === 'number' &&
      options.focusPageNumber >= 1 &&
      !ledger.pages.has(options.focusPageNumber)
    ) {
      continue;
    }

    const latestMention = sortedPages[sortedPages.length - 1];
    const hint = mvuHints.get(key);
    const existing = existingByKey.get(key);

    const roleLabel =
      hint?.roleOrRelation ||
      sortedPages.find((pm) => pm.roleCue)?.roleCue ||
      '';
    const affLabel = hint?.affection ? `Hảo cảm/Mức độ: ${hint.affection}` : '';

    // Location STRICTLY comes from this NPC's own MVU location or nearest paragraph mentioning this NPC (NEVER MC's title/defaultLoc)
    const latestRealLoc =
      sanitizeMemoryLocation(hint?.location, 120) ||
      sanitizeMemoryLocation(latestMention.paragraphLocation, 120) ||
      sanitizeMemoryLocation(
        [...sortedPages].reverse().find((pm) => pm.paragraphLocation)?.paragraphLocation,
        120,
      ) ||
      sanitizeMemoryLocation(existing?.location, 120) ||
      '';
    const finalLocation = latestRealLoc || UNKNOWN_NPC_LOCATION_LABEL;

    const latestStatusSnippet = trimClean(
      hint?.status || latestMention.bestSentence || '',
      170,
    );
    const impressionParts = [
      roleLabel ? `Vai trò: ${roleLabel}` : '',
      affLabel,
      latestStatusSnippet ? `Hiện tại (Tr. ${latestMention.pageNumber}): ${latestStatusSnippet}` : '',
    ].filter(Boolean);
    const computedImpression = trimClean(impressionParts.join(' · '), 295);

    // Pick 2–3 most memorable events across distinct pages (preserving chronological order)
    const rankedMoments = [...sortedPages]
      .filter((pm) => pm.bestSentence && pm.bestSentence.length >= 18)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.mentionCount - a.mentionCount ||
          b.pageNumber - a.pageNumber,
      )
      .slice(0, 3)
      .sort((a, b) => a.pageNumber - b.pageNumber);

    const memorableEventsText = rankedMoments
      .map((pm) => `[Tr. ${pm.pageNumber}] ${trimClean(pm.bestSentence, 140)}`)
      .join(' ; ');

    const firstMention = sortedPages[0];
    const computedFirstEncounter =
      firstMention && firstMention.bestSentence
        ? trimClean(
            `[Tr. ${firstMention.pageNumber}] ${roleLabel ? `${roleLabel} · ` : ''}${firstMention.bestSentence}`,
            240,
          )
        : firstMention
          ? `[Tr. ${firstMention.pageNumber}] Xuất hiện lần đầu${finalLocation !== UNKNOWN_NPC_LOCATION_LABEL ? ` tại ${finalLocation}` : ''}.`
          : '';
    const finalFirstEncounter = pickImmutableFirstEncounter(
      existing?.firstEncounter,
      computedFirstEncounter,
      existing?.snapshotsByPage?.[0]?.pageNumber ?? existing?.lastSeenPage,
      firstMention?.pageNumber,
    );
    const localMilestones = rankedMoments.map(
      (pm) => `[Tr. ${pm.pageNumber}] ${trimClean(pm.bestSentence, 150)}`,
    );
    const finalChronologicalTimeline = mergeChronologicalTimelines(
      existing?.chronologicalTimeline,
      localMilestones,
    );

    const finalIdentity = trimClean(
      roleLabel || existing?.identity || '',
      160,
    );
    const finalRelationship = trimClean(
      [affLabel, existing?.relationship]
        .filter(Boolean)
        .join(' · '),
      200,
    );
    const finalKeyEvents = trimClean(
      memorableEventsText || existing?.keyEvents || '',
      380,
    );

    const finalImpression =
      existing?.latestImpression &&
      existing.latestImpression.length >= 60 &&
      existing.lastSeenPage >= latestMention.pageNumber
        ? existing.latestImpression
        : computedImpression ||
          existing?.latestImpression ||
          `Xuất hiện gần nhất tại Trang ${latestMention.pageNumber}.`;

    const finalEvents =
      existing?.activeGoalOrSecret &&
      existing.activeGoalOrSecret.length >= 120 &&
      existing.lastSeenPage >= latestMention.pageNumber
        ? existing.activeGoalOrSecret
        : trimClean(
            memorableEventsText ||
              existing?.activeGoalOrSecret ||
              `Gắn liền với diễn biến tại Trang ${latestMention.pageNumber}.`,
            470,
          );

    const pageCompanions: string[] = [];
    for (const [otherKey, otherLedger] of npcLedger.entries()) {
      if (otherKey === key) continue;
      if (otherLedger.pages.has(latestMention.pageNumber)) {
        pageCompanions.push(otherLedger.displayName);
      }
    }
    const lastMetLoc =
      finalLocation !== UNKNOWN_NPC_LOCATION_LABEL ? finalLocation : undefined;
    const lastMetTime = `Trang ${latestMention.pageNumber}`;

    updates.push({
      name: ledger.displayName,
      lastSeenPage: Math.max(latestMention.pageNumber, existing?.lastSeenPage || 1),
      ...(finalIdentity ? { identity: finalIdentity } : {}),
      ...(existing?.personality ? { personality: existing.personality } : {}),
      ...(finalRelationship ? { relationship: finalRelationship } : {}),
      ...(finalFirstEncounter ? { firstEncounter: finalFirstEncounter } : {}),
      ...(finalChronologicalTimeline.length
        ? { chronologicalTimeline: finalChronologicalTimeline }
        : {}),
      ...(finalKeyEvents ? { keyEvents: finalKeyEvents } : {}),
      latestImpression: finalImpression,
      activeGoalOrSecret: finalEvents,
      location: finalLocation,
      lastMetTime,
      ...(lastMetLoc ? { lastMetLocation: lastMetLoc } : {}),
      ...(pageCompanions.length ? { lastMetWith: pageCompanions.slice(0, 10) } : {}),
    });
  }

  return updates
    .sort((a, b) => b.lastSeenPage - a.lastSeenPage)
    .slice(0, MAX_DYNAMIC_NPC_DOSSIERS);
}

export function rollbackNpcDossiersToPage(
  dossiers: DynamicNpcDossier[] | undefined,
  survivingPageCount: number,
): DynamicNpcDossier[] {
  const safeMaxPage = Math.max(0, Math.floor(survivingPageCount || 0));
  if (safeMaxPage === 0) return [];
  const next: DynamicNpcDossier[] = [];
  for (const item of sanitizeDynamicNpcDossierList(dossiers || [])) {
    const snaps = Array.isArray(item.snapshotsByPage) ? item.snapshotsByPage : [];
    const validSnaps = snaps
      .filter((s) => s.pageNumber <= safeMaxPage)
      .sort((a, b) => a.pageNumber - b.pageNumber);
    if (validSnaps.length > 0) {
      const latest = validSnaps[validSnaps.length - 1];
      const nextIdentity = latest.identity ?? item.identity;
      const nextPersonality = latest.personality ?? item.personality;
      const nextRelationship = latest.relationship ?? item.relationship;
      const nextFirstEncounter = latest.firstEncounter ?? item.firstEncounter;
      const nextTimeline = (
        latest.chronologicalTimeline ??
        item.chronologicalTimeline ??
        []
      ).filter((line) => {
        const p = extractTimelinePagePrefix(line);
        return p === Number.MAX_SAFE_INTEGER || p <= safeMaxPage;
      });
      const nextKeyEvents = latest.keyEvents ?? item.keyEvents;
      const nextResources = latest.resources ?? item.resources;
      const nextLocation = latest.location ?? item.location;
      const nextLastMetTime = latest.lastMetTime ?? item.lastMetTime;
      const nextLastMetLocation = latest.lastMetLocation ?? item.lastMetLocation;
      const nextLastMetWith = latest.lastMetWith ?? item.lastMetWith;
      const nextVr = latest.vrIdentityAndLocation ?? item.vrIdentityAndLocation;
      const nextIrl = latest.irlIdentityAndLocation ?? item.irlIdentityAndLocation;
      next.push({
        ...item,
        ...(nextIdentity ? { identity: nextIdentity } : {}),
        ...(nextPersonality ? { personality: nextPersonality } : {}),
        ...(nextRelationship ? { relationship: nextRelationship } : {}),
        ...(nextFirstEncounter ? { firstEncounter: nextFirstEncounter } : {}),
        ...(nextTimeline.length ? { chronologicalTimeline: nextTimeline } : {}),
        ...(nextKeyEvents ? { keyEvents: nextKeyEvents } : {}),
        latestImpression: latest.latestImpression || item.latestImpression,
        activeGoalOrSecret: latest.activeGoalOrSecret || item.activeGoalOrSecret,
        ...(nextResources ? { resources: nextResources } : {}),
        ...(nextLocation ? { location: nextLocation } : {}),
        ...(nextLastMetTime ? { lastMetTime: nextLastMetTime } : {}),
        ...(nextLastMetLocation ? { lastMetLocation: nextLastMetLocation } : {}),
        ...(nextLastMetWith?.length ? { lastMetWith: nextLastMetWith } : {}),
        ...(nextVr ? { vrIdentityAndLocation: nextVr } : {}),
        ...(nextIrl ? { irlIdentityAndLocation: nextIrl } : {}),
        lastSeenPage: latest.pageNumber,
        snapshotsByPage: validSnaps.slice(-MAX_NPC_SNAPSHOTS_PER_DOSSIER),
      });
    } else if (item.lastSeenPage <= safeMaxPage) {
      next.push(item);
    }
  }
  return next;
}

export function reindexNpcDossiersOnPageDelete(
  dossiers: DynamicNpcDossier[] | undefined,
  deletedPageNumber: number,
): DynamicNpcDossier[] {
  const delPage = Math.max(1, Math.floor(deletedPageNumber || 1));
  const next: DynamicNpcDossier[] = [];
  for (const item of sanitizeDynamicNpcDossierList(dossiers || [])) {
    const snaps = (item.snapshotsByPage || [])
      .filter((s) => s.pageNumber !== delPage)
      .map((s) => ({
        ...s,
        pageNumber: s.pageNumber > delPage ? s.pageNumber - 1 : s.pageNumber,
      }))
      .sort((a, b) => a.pageNumber - b.pageNumber);
    if (snaps.length > 0) {
      const latest = snaps[snaps.length - 1];
      const nextIdentity = latest.identity ?? item.identity;
      const nextPersonality = latest.personality ?? item.personality;
      const nextRelationship = latest.relationship ?? item.relationship;
      const nextFirstEncounter = latest.firstEncounter ?? item.firstEncounter;
      const nextTimeline = latest.chronologicalTimeline ?? item.chronologicalTimeline;
      const nextKeyEvents = latest.keyEvents ?? item.keyEvents;
      const nextResources = latest.resources ?? item.resources;
      const nextLocation = latest.location ?? item.location;
      const nextLastMetTime = latest.lastMetTime ?? item.lastMetTime;
      const nextLastMetLocation = latest.lastMetLocation ?? item.lastMetLocation;
      const nextLastMetWith = latest.lastMetWith ?? item.lastMetWith;
      const nextVr = latest.vrIdentityAndLocation ?? item.vrIdentityAndLocation;
      const nextIrl = latest.irlIdentityAndLocation ?? item.irlIdentityAndLocation;
      next.push({
        ...item,
        ...(nextIdentity ? { identity: nextIdentity } : {}),
        ...(nextPersonality ? { personality: nextPersonality } : {}),
        ...(nextRelationship ? { relationship: nextRelationship } : {}),
        ...(nextFirstEncounter ? { firstEncounter: nextFirstEncounter } : {}),
        ...(nextTimeline?.length ? { chronologicalTimeline: nextTimeline } : {}),
        ...(nextKeyEvents ? { keyEvents: nextKeyEvents } : {}),
        latestImpression: latest.latestImpression || item.latestImpression,
        activeGoalOrSecret: latest.activeGoalOrSecret || item.activeGoalOrSecret,
        ...(nextResources ? { resources: nextResources } : {}),
        ...(nextLocation ? { location: nextLocation } : {}),
        ...(nextLastMetTime ? { lastMetTime: nextLastMetTime } : {}),
        ...(nextLastMetLocation ? { lastMetLocation: nextLastMetLocation } : {}),
        ...(nextLastMetWith?.length ? { lastMetWith: nextLastMetWith } : {}),
        ...(nextVr ? { vrIdentityAndLocation: nextVr } : {}),
        ...(nextIrl ? { irlIdentityAndLocation: nextIrl } : {}),
        lastSeenPage: latest.pageNumber,
        snapshotsByPage: snaps.slice(-MAX_NPC_SNAPSHOTS_PER_DOSSIER),
      });
    } else if (item.lastSeenPage !== delPage) {
      next.push({
        ...item,
        lastSeenPage:
          item.lastSeenPage > delPage ? item.lastSeenPage - 1 : item.lastSeenPage,
      });
    }
  }
  return next;
}

export function ensureNpcRouteShardPrefix(
  content: string,
  focusNpcName?: string,
): string {
  const cleanContent = trimCleanMultiline(String(content || ''), 5600);
  if (!cleanContent) return '';
  const existingMatch = cleanContent.match(/^\[Tuyến NPC:\s*([^\]]+)\]\s*([\s\S]*)$/i);
  if (existingMatch) {
    const existingNpc = trimClean(existingMatch[1] || '', 64);
    const body = trimCleanMultiline(existingMatch[2] || '', 5500);
    if (existingNpc && body) {
      return trimCleanMultiline(`[Tuyến NPC: ${existingNpc}] ${body}`, 5600);
    }
    return cleanContent;
  }
  const cleanNpc = trimClean(String(focusNpcName || ''), 64);
  if (!cleanNpc) return cleanContent;
  return trimCleanMultiline(`[Tuyến NPC: ${cleanNpc}] ${cleanContent}`, 5600);
}

/**
 * Splits an oversized wall-of-text paragraph at sentence/dialogue boundaries without ever cutting mid-sentence.
 */
function splitOversizedParagraphBySentences(
  paragraph: string,
  targetWords: number,
): string[] {
  const words = countWordsForMemory(paragraph);
  if (words <= Math.max(850, Math.round(targetWords * 1.35))) {
    return [paragraph];
  }
  const sentences = splitSentencesSafe(paragraph).filter((s) => s.trim().length > 0);
  if (sentences.length <= 1) return [paragraph];

  const subCount = Math.max(2, Math.round(words / Math.max(350, targetWords)));
  const idealSubWords = words / subCount;
  const out: string[] = [];
  let buf: string[] = [];
  let bufWords = 0;

  for (let i = 0; i < sentences.length; i += 1) {
    const s = sentences[i];
    const sw = countWordsForMemory(s);
    if (
      buf.length > 0 &&
      out.length < subCount - 1 &&
      bufWords + sw > idealSubWords * 1.12 &&
      bufWords >= idealSubWords * 0.65
    ) {
      out.push(buf.join(' ').trim());
      buf = [s];
      bufWords = sw;
    } else {
      buf.push(s);
      bufWords += sw;
    }
  }
  if (buf.length > 0) {
    const tail = buf.join(' ').trim();
    if (out.length > 0 && countWordsForMemory(tail) < Math.min(180, idealSubWords * 0.35)) {
      out[out.length - 1] = `${out[out.length - 1]} ${tail}`.trim();
    } else {
      out.push(tail);
    }
  }
  return out.filter(Boolean);
}

/**
 * Dynamic-programming optimal partitioner that divides clean story paragraphs into `targetShards`
 * evenly balanced contiguous shards (~600–800 words/shard for long pages, auto-balanced for short/medium pages),
 * strictly respecting paragraph/dialogue boundaries and eliminating tiny trailing fragments.
 */
export function partitionParagraphsIntoBalancedShards(
  paragraphs: string[],
  targetShards: number,
): string[] {
  const cleanParas = (paragraphs || [])
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter((p) => p.length >= 8 && !isMvuHudOrStatLine(p));
  if (!cleanParas.length) return [];

  const totalWords = cleanParas.reduce((sum, p) => sum + countWordsForMemory(p), 0);
  if (targetShards <= 1 || totalWords < 950) {
    return [cleanParas.join('\n\n')];
  }

  const idealWords = totalWords / targetShards;
  const units: string[] = [];
  for (const p of cleanParas) {
    const pieces = splitOversizedParagraphBySentences(p, idealWords);
    for (const piece of pieces) {
      if (piece.trim()) units.push(piece.trim());
    }
  }
  if (!units.length) return [];

  const N = units.length;
  const K = Math.min(targetShards, N);
  if (K <= 1) {
    return [units.join('\n\n')];
  }

  const prefixWords = new Array<number>(N + 1).fill(0);
  for (let i = 0; i < N; i += 1) {
    prefixWords[i + 1] = prefixWords[i] + Math.max(1, countWordsForMemory(units[i]));
  }
  const actualIdeal = prefixWords[N] / K;
  const minHealthyWords = Math.min(260, actualIdeal * 0.45);
  const maxHealthyWords = Math.max(920, actualIdeal * 1.45);

  const INF = 1e15;
  const dp: number[][] = Array.from({ length: K + 1 }, () =>
    new Array<number>(N + 1).fill(INF),
  );
  const prevSplit: number[][] = Array.from({ length: K + 1 }, () =>
    new Array<number>(N + 1).fill(0),
  );
  dp[0][0] = 0;

  for (let k = 1; k <= K; k += 1) {
    for (let i = k; i <= N - (K - k); i += 1) {
      let bestCost = INF;
      let bestJ = k - 1;
      for (let j = k - 1; j < i; j += 1) {
        if (dp[k - 1][j] >= INF) continue;
        const segWords = prefixWords[i] - prefixWords[j];
        const relDiff = (segWords - actualIdeal) / Math.max(1, actualIdeal);
        let segCost = relDiff * relDiff;
        if (segWords < minHealthyWords) {
          segCost += 4.5 + ((minHealthyWords - segWords) / Math.max(1, minHealthyWords)) * 3;
        } else if (segWords > maxHealthyWords) {
          segCost += 1.5;
        }
        const cand = dp[k - 1][j] + segCost;
        if (cand < bestCost) {
          bestCost = cand;
          bestJ = j;
        }
      }
      dp[k][i] = bestCost;
      prevSplit[k][i] = bestJ;
    }
  }

  const ranges: Array<[number, number]> = [];
  let cur = N;
  for (let k = K; k >= 1; k -= 1) {
    const start = prevSplit[k][cur];
    ranges.push([start, cur]);
    cur = start;
  }
  ranges.reverse();

  return ranges
    .map(([start, end]) => units.slice(start, end).join('\n\n').trim())
    .filter(Boolean);
}

export function buildLocalPageShardsFallback(options: {
  sessionId: string;
  pageNumber: number;
  userText: string;
  assistantText: string;
  knownNames?: string[];
  defaultLocation?: string;
  mvuState?: unknown;
  mcName?: string;
  mcAliases?: string[];
  isCutawayNpcScene?: boolean;
  cutawayNpcName?: string;
  extendedVrMode?: boolean;
}): LongTermMemoryShard[] {
  const assistantParagraphs = splitCleanParagraphs(options.assistantText || '');
  const cleanUserParagraphs = splitCleanParagraphs(options.userText || '');
  const cleanAssistantJoined = assistantParagraphs.join('\n\n').trim();
  const cleanUserJoined = cleanUserParagraphs.join(' ').trim();
  if (!cleanAssistantJoined && !cleanUserJoined) return [];

  const resolvedLocation =
    sanitizeMemoryLocation(options.defaultLocation, 88) ||
    extractLocationFromMvuState(options.mvuState, options.assistantText) ||
    '';

  const mvuMcAliases = options.mvuState
    ? extractAllMcAliasesFromMvuState(options.mvuState)
    : [];
  const resolvedMcName =
    String(options.mcName || '').trim() || mvuMcAliases[0] || '';
  const mergedMcAliases = Array.from(
    new Set([...(options.mcAliases || []), ...mvuMcAliases]),
  ).filter(Boolean);

  const knownNames = options.knownNames || [];
  const combined = `${cleanUserJoined}\n${cleanAssistantJoined}`;
  const npcs = detectMentionedEntities(combined, knownNames, 12);
  const resolvedFocusNpc =
    trimClean(String(options.cutawayNpcName || ''), 64) ||
    (options.isCutawayNpcScene ? npcs[0] || 'Nhân vật phụ' : '');
  const mergedNpcs = sanitizeEntityList(
    resolvedFocusNpc ? [resolvedFocusNpc, ...npcs] : npcs,
    12,
  );
  const mergedNpcKeys = new Set(mergedNpcs.map((n) => normalizeCharacterKey(n)));
  const fallbackAbsentNpcs = sanitizeEntityList(
    knownNames.filter((n) => {
      const k = normalizeCharacterKey(n);
      return Boolean(k) && !mergedNpcKeys.has(k);
    }),
    10,
  );

  // Giữ toàn bộ văn bản truyện & hội thoại sạch (đã lọc MVU/HUD/Phần thưởng),
  // tự động chia đều thành các mảnh 600–800 chữ (5 mục/trang dài, chia cân đối cho trang ngắn/vừa)
  const rawSourceParagraphs =
    cleanAssistantJoined.length >= 80
      ? assistantParagraphs
      : [...cleanUserParagraphs, ...assistantParagraphs];
  const combinedKnown = Array.from(new Set([...knownNames, ...mergedNpcs]));
  const { minShards } = resolveTargetShardRangeForPage(
    rawSourceParagraphs.join('\n\n').trim(),
  );
  const desiredShards = Math.max(1, minShards);

  const balancedSegments = partitionParagraphsIntoBalancedShards(
    rawSourceParagraphs,
    desiredShards,
  );
  if (balancedSegments.length === 0) return [];

  const seenSegKeys = new Set<string>();
  const baseTs = Date.now();
  const outShards: LongTermMemoryShard[] = [];

  for (let idx = 0; idx < balancedSegments.length; idx += 1) {
    let content = balancedSegments[idx].trim();
    if (!content) continue;
    const dedupKey = normalizeMemoryTextKey(content);
    if (!dedupKey || seenSegKeys.has(dedupKey)) continue;
    seenSegKeys.add(dedupKey);

    if (options.isCutawayNpcScene && resolvedFocusNpc) {
      content = ensureNpcRouteShardPrefix(content, resolvedFocusNpc);
    }
    const segNpcs = detectMentionedEntities(content, mergedNpcs, 12);
    const effectiveNpcs = segNpcs.length > 0 ? segNpcs : mergedNpcs;
    const blockScore = scoreSemanticNarrativeBlock(content, {
      blockIndex: idx,
      paragraphs: content.split(/\n+/),
      knownNames: combinedKnown,
    });
    const importance: LongTermShardImportance =
      blockScore >= 16 ? 4 : blockScore >= 9 || effectiveNpcs.length > 0 ? 3 : 2;
    const shard = sanitizeLongTermMemoryShard(
      {
        id: `ltm_${options.sessionId.slice(-12)}_p${options.pageNumber}_${outShards.length}`,
        sessionId: options.sessionId,
        pageNumber: options.pageNumber,
        content,
        ...(resolvedLocation ? { location: resolvedLocation } : {}),
        npcs: effectiveNpcs,
        ...(fallbackAbsentNpcs.length ? { absentNpcs: fallbackAbsentNpcs } : {}),
        keywords: extractProperNounKeywords(
          `${resolvedLocation} ${content}`.trim(),
          effectiveNpcs,
          6,
          {
            mcName: resolvedMcName,
            mcAliases: mergedMcAliases,
            isCutaway: Boolean(options.isCutawayNpcScene),
          },
        ),
        importance,
        createdAt: baseTs + idx,
        updatedAt: baseTs + idx,
      },
      options.sessionId,
      {
        mcName: resolvedMcName,
        mcAliases: mergedMcAliases,
        mvuState: options.mvuState,
      },
    );
    if (shard) outShards.push(shard);
  }
  return outShards;
}

export function filterContextAwareNpcDossiers(options: {
  dossiers: DynamicNpcDossier[] | undefined;
  presentNpcNames: string[];
  recentTurnsForLast3Pages: Turn[];
  currentActionText: string;
  retrievedShards: LongTermMemoryShard[];
  currentPageNumber: number;
  mcName?: string;
  maxActive?: number;
}): DynamicNpcDossier[] {
  const list = sanitizeDynamicNpcDossierList(options.dossiers || []);
  if (!list.length) return [];

  const mcKey = options.mcName ? normalizeCharacterKey(options.mcName) : '';
  const presentKeySet = new Set(
    (options.presentNpcNames || [])
      .map((n) => normalizeCharacterKey(n))
      .filter((k) => Boolean(k) && k !== mcKey),
  );
  // Mở rộng cửa sổ NPC xuất hiện gần đây & bảo đảm toàn bộ NPC nhắc tên trong lượt hiện tại được bơm đầy đủ
  const minRecentPage = Math.max(1, options.currentPageNumber - 6);
  const recentTurnsText = ` ${normalizeMemoryTextKey(
    (options.recentTurnsForLast3Pages || [])
      .slice(-5)
      .map((t) => `${cleanNarrativePreserveParagraphs(t.user || '')} ${cleanNarrativePreserveParagraphs(t.assistant || '')}`)
      .join(' '),
  )} `;
  const actionNorm = ` ${normalizeMemoryTextKey(options.currentActionText || '')} `;
  const shardTextNorm = ` ${normalizeMemoryTextKey(
    (options.retrievedShards || [])
      .map((s) => `${s.content} ${(s.npcs || []).join(' ')} ${(s.keywords || []).join(' ')}`)
      .join(' '),
  )} `;

  const scored: Array<{ dossier: DynamicNpcDossier; tierScore: number }> = [];
  for (const dossier of list) {
    const key = normalizeCharacterKey(dossier.name);
    if (!key || key === mcKey) continue;
    const isPresentInScene = presentKeySet.has(key);
    const mentionedInAction = actionNorm.includes(` ${key} `);
    const mentionedInRag = shardTextNorm.includes(` ${key} `);
    const seenRecently =
      dossier.lastSeenPage >= minRecentPage || recentTurnsText.includes(` ${key} `);

    if (isPresentInScene || mentionedInAction || seenRecently || mentionedInRag) {
      const tierScore =
        (isPresentInScene ? 1000 : 0) +
        (mentionedInAction ? 500 : 0) +
        (seenRecently ? 200 : 0) +
        (mentionedInRag ? 100 : 0);
      scored.push({ dossier, tierScore });
    }
  }

  // Nếu còn dư dung lượng và các NPC hoạt động ít, giữ thêm các NPC từng gắn kết sâu trong truyện
  if (scored.length < 18 && list.length > scored.length) {
    const selectedIds = new Set(scored.map((s) => s.dossier.id));
    for (const dossier of list) {
      if (selectedIds.has(dossier.id)) continue;
      const key = normalizeCharacterKey(dossier.name);
      if (!key || key === mcKey) continue;
      if (dossier.keyEvents || dossier.relationship || dossier.activeGoalOrSecret) {
        scored.push({ dossier, tierScore: 10 });
        if (scored.length >= 24) break;
      }
    }
  }

  return scored
    .sort(
      (a, b) =>
        b.tierScore - a.tierScore ||
        b.dossier.lastSeenPage - a.dossier.lastSeenPage ||
        (b.dossier.updatedAt || 0) - (a.dossier.updatedAt || 0),
    )
    .slice(0, options.maxActive ?? MAX_DYNAMIC_NPC_DOSSIERS)
    .map((s) => s.dossier);
}

export function buildDynamicNpcDossierPromptBlock(
  dossiers: DynamicNpcDossier[],
  options?: { extendedVrMode?: boolean; maxChars?: number },
): string {
  if (!dossiers || dossiers.length === 0) return '';
  const extendedVrMode = Boolean(options?.extendedVrMode);
  const maxChars = options?.maxChars ?? 18000;
  const lines: string[] = [];
  let chars = extendedVrMode ? 480 : 260;
  for (const d of dossiers) {
    const identityStr = d.identity || '';
    const personalityStr = d.personality || '';
    const relStr = d.relationship || d.latestImpression || '';
    const firstEncStr = d.firstEncounter || '';
    const timelineStr = d.chronologicalTimeline?.length
      ? d.chronologicalTimeline.slice(-6).join(' -> ')
      : '';
    const eventsStr = d.keyEvents || d.activeGoalOrSecret || '';
    const extraGoal =
      d.keyEvents && d.activeGoalOrSecret && d.activeGoalOrSecret !== d.keyEvents
        ? d.activeGoalOrSecret
        : '';
    const lastMetSummary = [
      d.lastMetTime ? `${d.lastMetTime}` : '',
      d.lastMetLocation ? `tại ${d.lastMetLocation}` : '',
      d.lastMetWith && d.lastMetWith.length > 0
        ? `(đi cùng: ${d.lastMetWith.join(', ')})`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    const parts = extendedVrMode
      ? [
          identityStr ? `Thân phận: ${identityStr}` : '',
          personalityStr ? `Tính cách: ${personalityStr}` : '',
          firstEncStr ? `Lần đầu gặp: ${firstEncStr}` : '',
          timelineStr ? `Tiến trình gặp gỡ: ${timelineStr}` : '',
          lastMetSummary ? `Gặp gần nhất: ${lastMetSummary}` : '',
          relStr ? `Quan hệ hiện tại: ${relStr}` : '',
          eventsStr ? `Sự kiện quan trọng: ${eventsStr}` : '',
          extraGoal ? `Mục tiêu/Bí mật: ${extraGoal}` : '',
          `Trong Game (VR): ${
            d.vrIdentityAndLocation || d.location || 'Chưa rõ vị trí trong game'
          }`,
          `Đời Thực (IRL): ${
            d.irlIdentityAndLocation || 'Chưa tiết lộ trong truyện'
          }`,
          d.resources ? `Tài sản/Trang bị nổi bật: ${d.resources}` : '',
        ]
          .filter(Boolean)
          .join(' | ')
      : [
          identityStr ? `Thân phận: ${identityStr}` : '',
          personalityStr ? `Tính cách: ${personalityStr}` : '',
          firstEncStr ? `Lần đầu gặp: ${firstEncStr}` : '',
          timelineStr ? `Tiến trình gặp gỡ: ${timelineStr}` : '',
          lastMetSummary ? `Gặp gần nhất: ${lastMetSummary}` : '',
          relStr ? `Quan hệ hiện tại: ${relStr}` : '',
          eventsStr ? `Sự kiện quan trọng: ${eventsStr}` : '',
          extraGoal ? `Mục tiêu/Bí mật: ${extraGoal}` : '',
          d.location && d.location !== UNKNOWN_NPC_LOCATION_LABEL
            ? `Vị trí (Tr. ${d.lastSeenPage}): ${d.location}`
            : '',
          d.resources ? `Vật tư nổi bật: ${d.resources}` : '',
        ]
          .filter(Boolean)
          .join(' | ');
    if (!parts) continue;
    const rawLine = `- Tên: ${d.name} [Tr. ${d.lastSeenPage}] | ${parts}`;
    const line = trimCleanMultiline(rawLine, MAX_NPC_DOSSIER_PROFILE_CHARS);
    if (lines.length > 0 && chars + line.length > maxChars) break;
    lines.push(line);
    chars += line.length + 1;
  }
  if (!lines.length) return '';
  if (extendedVrMode) {
    return [
      `[NGĂN 1 · HỒ SƠ NHÂN VẬT (NPC) — NGÂN SÁCH ƯU TIÊN CỐ ĐỊNH · SONG TẦNG VR & IRL (${lines.length}/${MAX_DYNAMIC_NPC_DOSSIERS} NPC)]`,
      '(BẢO VỆ TUYỆT ĐỐI dữ liệu NPC đang có mặt, xuất hiện gần đây hoặc được nhắc tên — tuyệt đối không bị sự kiện phụ đẩy mất. Ghi nhận đủ Lần đầu gặp -> Các lần gặp tiếp theo -> Trạng thái hiện tại):',
      '⚠️ QUY TẮC THÉP CẤM LỘ DANH TÍNH ĐỜI THỰC (IRL): TUYỆT ĐỐI CẤM AI tự ý suy diễn, bịa đặt hoặc làm lộ tên thật / thân phận / vị trí Đời Thực (IRL) của bất kỳ NPC nào nếu trong truyện chưa từng tiết lộ (mục IRL ghi "Chưa tiết lộ trong truyện").',
      ...lines,
    ].join('\n');
  }
  return [
    `[NGĂN 1 · HỒ SƠ NHÂN VẬT (NPC) — NGÂN SÁCH ƯU TIÊN CỐ ĐỊNH (${lines.length}/${MAX_DYNAMIC_NPC_DOSSIERS} NPC)]`,
    '(BẢO VỆ TUYỆT ĐỐI dữ liệu NPC đang có mặt, xuất hiện gần đây hoặc được nhắc tên — không bao giờ bị ghi chép địa điểm hay sự kiện phụ đẩy tràn. Bảo toàn trình tự Lần đầu gặp -> Tiếp theo -> Hiện tại):',
    ...lines,
  ].join('\n');
}

// ============================================================================
// SỰ THẬT CỐT LÕI & DÒNG THỜI GIAN (CANON FACTS & TIMELINE)
// ============================================================================

export function createEmptyCanonFacts(): CanonFactsState {
  return {
    assetsAndResidence: '',
    npcKnowledgeGroups: [],
    studyWorkStatus: '',
    studyWorkSinceDate: '',
    additionalFacts: '',
    lastUpdatedTurn: 0,
    updatedAt: 0,
  };
}

export function sanitizeCanonNpcKnowledgeGroup(
  raw: Partial<CanonNpcKnowledgeGroup> | null | undefined,
  idx = 0,
): CanonNpcKnowledgeGroup | null {
  if (!raw || typeof raw !== 'object') return null;
  const groupName = trimClean(
    cleanJournalSummaryArtifactText(String(raw.groupName || '')),
    80,
  );
  if (!groupName) return null;
  const knownFacts = trimClean(
    cleanJournalSummaryArtifactText(String(raw.knownFacts || '')),
    320,
  );
  const coverStory = trimClean(
    cleanJournalSummaryArtifactText(String(raw.coverStory || '')),
    260,
  );
  const cleanId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `ckg_${normalizeMemoryTextKey(groupName).replace(/\s+/g, '_').slice(0, 20) || idx}`;
  return {
    id: cleanId,
    groupName,
    knowsRealTruth: Boolean(raw.knowsRealTruth),
    visitedRealHome: Boolean(raw.visitedRealHome),
    knownFacts,
    coverStory,
    ...(typeof raw.updatedAtPage === 'number' && Number.isFinite(raw.updatedAtPage)
      ? { updatedAtPage: Math.max(1, Math.floor(raw.updatedAtPage)) }
      : {}),
  };
}

export function sanitizeCanonFacts(raw: unknown): CanonFactsState {
  if (!raw || typeof raw !== 'object') return createEmptyCanonFacts();
  const r = raw as Record<string, unknown>;
  const assetsAndResidence = trimCleanMultiline(
    cleanJournalSummaryArtifactText(String(r.assetsAndResidence || '')),
    800,
  );
  const studyWorkStatus = trimClean(
    cleanJournalSummaryArtifactText(String(r.studyWorkStatus || '')),
    240,
  );
  const studyWorkSinceDate = trimClean(
    cleanJournalSummaryArtifactText(String(r.studyWorkSinceDate || '')),
    120,
  );
  const additionalFacts = trimCleanMultiline(
    cleanJournalSummaryArtifactText(String(r.additionalFacts || '')),
    900,
  );
  const rawGroups = Array.isArray(r.npcKnowledgeGroups)
    ? r.npcKnowledgeGroups
    : [];
  const groupByKey = new Map<string, CanonNpcKnowledgeGroup>();
  rawGroups.forEach((g, idx) => {
    const clean = sanitizeCanonNpcKnowledgeGroup(
      g as Partial<CanonNpcKnowledgeGroup>,
      idx,
    );
    if (!clean) return;
    const key = normalizeMemoryTextKey(clean.groupName);
    if (!key) return;
    const prev = groupByKey.get(key);
    if (!prev) {
      groupByKey.set(key, clean);
    } else {
      groupByKey.set(key, {
        ...prev,
        ...clean,
        knowsRealTruth: prev.knowsRealTruth || clean.knowsRealTruth,
        visitedRealHome: prev.visitedRealHome || clean.visitedRealHome,
        knownFacts: clean.knownFacts || prev.knownFacts,
        coverStory: clean.coverStory || prev.coverStory,
      });
    }
  });
  return {
    assetsAndResidence,
    npcKnowledgeGroups: Array.from(groupByKey.values()).slice(0, 24),
    studyWorkStatus,
    studyWorkSinceDate,
    ...(typeof r.studyWorkSincePage === 'number' &&
    Number.isFinite(r.studyWorkSincePage) &&
    r.studyWorkSincePage >= 1
      ? { studyWorkSincePage: Math.floor(r.studyWorkSincePage) }
      : {}),
    additionalFacts,
    lastUpdatedTurn:
      typeof r.lastUpdatedTurn === 'number' && Number.isFinite(r.lastUpdatedTurn)
        ? Math.max(0, Math.floor(r.lastUpdatedTurn))
        : 0,
    updatedAt:
      typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)
        ? r.updatedAt
        : 0,
  };
}

export function hasCanonFactsContent(facts?: CanonFactsState | null): boolean {
  if (!facts) return false;
  return Boolean(
    facts.assetsAndResidence?.trim() ||
      facts.studyWorkStatus?.trim() ||
      facts.studyWorkSinceDate?.trim() ||
      facts.additionalFacts?.trim() ||
      (facts.npcKnowledgeGroups && facts.npcKnowledgeGroups.length > 0),
  );
}

export function mergeCanonFactsUpdate(
  prevInput: CanonFactsState | undefined,
  patch: Partial<{
    assetsAndResidence: string;
    studyWorkStatus: string;
    studyWorkSinceDate: string;
    studyWorkSincePage: number;
    additionalFacts: string;
    npcKnowledgeGroups: Array<Partial<CanonNpcKnowledgeGroup>>;
  }> | null | undefined,
  currentTurnNumber?: number,
): CanonFactsState {
  const prev = sanitizeCanonFacts(prevInput);
  if (!patch || typeof patch !== 'object') return prev;
  const cleanPatch = sanitizeCanonFacts({
    ...prev,
    assetsAndResidence:
      typeof patch.assetsAndResidence === 'string' &&
      patch.assetsAndResidence.trim()
        ? patch.assetsAndResidence.trim()
        : prev.assetsAndResidence,
    studyWorkStatus:
      typeof patch.studyWorkStatus === 'string' && patch.studyWorkStatus.trim()
        ? patch.studyWorkStatus.trim()
        : prev.studyWorkStatus,
    // Chỉ cập nhật studyWorkSinceDate nếu trước đó chưa có, hoặc khi studyWorkStatus đổi rõ rệt
    studyWorkSinceDate: (() => {
      const incDate =
        typeof patch.studyWorkSinceDate === 'string'
          ? patch.studyWorkSinceDate.trim()
          : '';
      if (!prev.studyWorkSinceDate) return incDate;
      const incStatus =
        typeof patch.studyWorkStatus === 'string'
          ? normalizeMemoryTextKey(patch.studyWorkStatus)
          : '';
      const prevStatus = normalizeMemoryTextKey(prev.studyWorkStatus);
      if (incDate && incStatus && prevStatus && incStatus !== prevStatus) {
        return incDate;
      }
      return prev.studyWorkSinceDate;
    })(),
    studyWorkSincePage:
      prev.studyWorkSincePage ||
      (typeof patch.studyWorkSincePage === 'number'
        ? patch.studyWorkSincePage
        : currentTurnNumber),
    additionalFacts: (() => {
      const incAdd =
        typeof patch.additionalFacts === 'string'
          ? patch.additionalFacts.trim()
          : '';
      if (!incAdd) return prev.additionalFacts;
      if (!prev.additionalFacts) return incAdd;
      if (
        normalizeMemoryTextKey(prev.additionalFacts).includes(
          normalizeMemoryTextKey(incAdd),
        )
      ) {
        return prev.additionalFacts;
      }
      return trimCleanMultiline(`${prev.additionalFacts}\n- ${incAdd}`, 900);
    })(),
    npcKnowledgeGroups: [
      ...prev.npcKnowledgeGroups,
      ...(Array.isArray(patch.npcKnowledgeGroups)
        ? patch.npcKnowledgeGroups.map((g) => ({
            ...g,
            ...(currentTurnNumber ? { updatedAtPage: currentTurnNumber } : {}),
          }))
        : []),
    ],
    lastUpdatedTurn: Math.max(prev.lastUpdatedTurn || 0, currentTurnNumber || 0),
    updatedAt: Date.now(),
  });
  return cleanPatch;
}

function parseCalendarDateLoose(raw?: string): { year: number; month: number; day: number } | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  // DD/MM/YYYY or D-M-YYYY
  let m = s.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  // YYYY-MM-DD
  m = s.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  // "ngày 15 tháng 9 năm 2026"
  m = s.match(/ng[àa]y\s*(\d{1,2})\s*th[áa]ng\s*(\d{1,2})(?:\s*n[ăa]m\s*(\d{4}))?/i);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = m[3] ? Number(m[3]) : 2026;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  return null;
}

export function computeElapsedDaysFromDateLabel(
  sinceDateLabel?: string,
  storyClock?: StoryClockState,
  sincePage?: number,
  currentPageNumber?: number,
): { hasExactDays: boolean; daysElapsed: number; reminderLabel: string } {
  const cleanLabel = String(sinceDateLabel || '').trim();
  const startDate = parseCalendarDateLoose(cleanLabel);
  if (
    startDate &&
    storyClock?.enabled &&
    typeof storyClock.year === 'number' &&
    typeof storyClock.month === 'number' &&
    typeof storyClock.day === 'number'
  ) {
    const t0 = Date.UTC(startDate.year, startDate.month - 1, startDate.day);
    const t1 = Date.UTC(storyClock.year, storyClock.month - 1, storyClock.day);
    const diffDays = Math.round((t1 - t0) / 86_400_000);
    if (Number.isFinite(diffDays) && diffDays >= 0) {
      if (diffDays === 0) {
        return {
          hasExactDays: true,
          daysElapsed: 0,
          reminderLabel: 'Xảy ra trong hôm nay (cùng ngày hiện tại)',
        };
      }
      if (diffDays === 1) {
        return {
          hasExactDays: true,
          daysElapsed: 1,
          reminderLabel: `Đã trôi qua 1 ngày (hôm qua, mốc ${cleanLabel})`,
        };
      }
      const weekHint =
        diffDays >= 14 ? ` (~${Math.floor(diffDays / 7)} tuần)` : '';
      return {
        hasExactDays: true,
        daysElapsed: diffDays,
        reminderLabel: `ĐÃ TRÔI QUA ${diffDays} NGÀY${weekHint} kể từ ${cleanLabel} — TUYỆT ĐỐI CẤM gọi sự kiện này là "hôm qua" hay "mới xảy ra"!`,
      };
    }
  }
  if (
    typeof sincePage === 'number' &&
    typeof currentPageNumber === 'number' &&
    currentPageNumber > sincePage + 1
  ) {
    const pagesAgo = currentPageNumber - sincePage;
    return {
      hasExactDays: false,
      daysElapsed: pagesAgo,
      reminderLabel: `Mốc này xảy ra từ Trang ${sincePage} (cách đây ${pagesAgo} trang${cleanLabel ? ` · ${cleanLabel}` : ''}) — đối chiếu đúng số ngày/tuần đã trôi qua, KHÔNG tự ý gọi là "hôm qua".`,
    };
  }
  return {
    hasExactDays: false,
    daysElapsed: 0,
    reminderLabel: cleanLabel ? `Mốc ghi nhận: ${cleanLabel}` : '',
  };
}

export function buildCanonFactsPromptBlock(options: {
  canonFacts?: CanonFactsState | null;
  npcDossiers?: DynamicNpcDossier[];
  activeNpcNames?: string[];
  recentTextHaystack?: string;
  storyClock?: StoryClockState;
  currentPageNumber?: number;
  mcName?: string;
}): string {
  const facts = sanitizeCanonFacts(options.canonFacts);
  const mcLabel = (options.mcName || 'Nhân vật chính').trim();
  const activeSet = new Set(
    (options.activeNpcNames || []).map((n) => normalizeCharacterKey(n)).filter(Boolean),
  );
  const haystackNorm = ` ${normalizeMemoryTextKey(options.recentTextHaystack || '')} `;
  const dossiers = sanitizeDynamicNpcDossierList(options.npcDossiers || []);

  // Chọn các NPC đang xuất hiện hoặc được nhắc tên để ghim đầy đủ lịch sử gặp gỡ Lần đầu -> Tiếp theo -> Hiện tại lên đầu ngữ cảnh
  const relevantNpcTimelines = dossiers.filter((d) => {
    const key = normalizeCharacterKey(d.name);
    if (!key) return false;
    const isRelevant =
      activeSet.has(key) ||
      haystackNorm.includes(` ${key} `) ||
      (typeof options.currentPageNumber === 'number' &&
        d.lastSeenPage >= Math.max(1, options.currentPageNumber - 2));
    if (!isRelevant) return false;
    return Boolean(
      d.firstEncounter ||
        (d.chronologicalTimeline && d.chronologicalTimeline.length > 0) ||
        d.keyEvents ||
        d.relationship ||
        d.lastMetTime ||
        d.lastMetLocation ||
        (d.lastMetWith && d.lastMetWith.length > 0),
    );
  });

  const hasFacts = hasCanonFactsContent(facts);
  if (!hasFacts && relevantNpcTimelines.length === 0) return '';

  const lines: string[] = [
    '[SỰ THẬT CỐT LÕI & DÒNG THỜI GIAN (CANON FACTS & TIMELINE) — GHIM CỐ ĐỊNH ĐẦU NGỮ CẢNH]',
    '⚠️ LUẬT SỰ THẬT TỐI CAO (KHÔNG BAO GIỜ ĐƯỢC BỊA ĐẶT NGƯỢC LẠI HOẶC QUÊN):',
  ];

  if (facts.assetsAndResidence) {
    lines.push(
      `1. TÀI SẢN & NƠI Ở THỰC TẾ CỦA ${mcLabel.toUpperCase()}:\n   ${facts.assetsAndResidence.replace(/\n+/g, '\n   ')}`,
    );
  }

  if (facts.npcKnowledgeGroups.length > 0) {
    lines.push(
      `2. MỨC ĐỘ HIỂU BIẾT & VỎ BỌC THEO TỪNG NHÓM NPC (CẤM NHẦM AI ĐÃ BIẾT / AI CHƯA BIẾT):`,
    );
    for (const g of facts.npcKnowledgeGroups) {
      const truthFlag = g.knowsRealTruth
        ? 'ĐÃ BIẾT SỰ THẬT'
        : 'CHƯA BIẾT SỰ THẬT (chỉ biết vỏ bọc)';
      const visitFlag = g.visitedRealHome
        ? 'Đã từng tới nơi ở thật'
        : 'CHƯA từng tới nơi ở thật';
      const detailParts = [
        `[${truthFlag} · ${visitFlag}]`,
        g.knownFacts ? `Biết gì: ${g.knownFacts}` : '',
        g.coverStory ? `Vỏ bọc MC đang dùng: ${g.coverStory}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      lines.push(`   - Nhóm/NPC "${g.groupName}": ${detailParts}`);
    }
  }

  if (facts.studyWorkStatus || facts.studyWorkSinceDate) {
    const elapsed = computeElapsedDaysFromDateLabel(
      facts.studyWorkSinceDate,
      options.storyClock,
      facts.studyWorkSincePage,
      options.currentPageNumber,
    );
    lines.push(
      `3. TRẠNG THÁI HỌC TẬP / CÔNG VIỆC & MỐC THỜI GIAN CHÍNH XÁC:\n   - Tình trạng hiện tại: ${facts.studyWorkStatus || 'Chưa ghi nhận chi tiết'}\n   - Mốc thời gian & độ lệch thực tế: ${elapsed.reminderLabel || facts.studyWorkSinceDate}`,
    );
  }

  if (facts.additionalFacts) {
    lines.push(
      `4. SỰ THẬT CỐT LÕI KHÁC:\n   ${facts.additionalFacts.replace(/\n+/g, '\n   ')}`,
    );
  }

  if (relevantNpcTimelines.length > 0) {
    lines.push(
      `5. DÒNG THỜI GIAN GẶP GỠ & MỐC GẶP MẶT GẦN NHẤT CỦA TỪNG NPC (ĐỐI CHIẾU TRƯỚC KHI VIẾT THOẠI, CẤM CHÀO "LÂU QUÁ KHÔNG GẶP" NẾU MỚI GẶP & KHÔNG QUÊN NGƯỜI ĐI CÙNG):`,
    );
    for (const d of relevantNpcTimelines.slice(0, 14)) {
      const steps: string[] = [];
      if (d.firstEncounter) {
        steps.push(`Lần đầu gặp: ${d.firstEncounter}`);
      }
      if (d.chronologicalTimeline && d.chronologicalTimeline.length > 0) {
        steps.push(
          `Các lần gặp tiếp theo: ${d.chronologicalTimeline.slice(-8).join(' -> ')}`,
        );
      } else if (d.keyEvents) {
        steps.push(`Các mốc sự kiện: ${d.keyEvents}`);
      }
      const lastMetDetail = [
        d.lastMetTime ? `${d.lastMetTime}` : '',
        d.lastMetLocation ? `tại ${d.lastMetLocation}` : '',
        d.lastMetWith && d.lastMetWith.length > 0
          ? `(đi cùng: ${d.lastMetWith.join(', ')})`
          : '',
      ]
        .filter(Boolean)
        .join(' ');
      if (lastMetDetail) {
        steps.push(
          `Gặp gần nhất (đối chiếu TRƯỚC khi viết thoại, CẤM chào "lâu quá không gặp" nếu mới gặp): ${lastMetDetail} [Tr. ${d.lastSeenPage}]`,
        );
      }
      const curRel = d.relationship || d.latestImpression;
      if (curRel) {
        steps.push(`Trạng thái hiện tại (Tr. ${d.lastSeenPage}): ${curRel}`);
      }
      if (steps.length > 0) {
        lines.push(`   - ${d.name}: ${steps.join(' -> ')}`);
      }
    }
  }

  return lines.join('\n');
}

// ============================================================================
// BACKGROUND MEMORY EXTRAS CACHE (BRIDGES ASYNC API.TS UPDATES -> PROMPT & UI)
// ============================================================================

const MEMORY_EXTRAS_STORAGE_PREFIX = 'ark_mem_extras_v1::';
const LAST_ACTIVE_MEM_SESSION_STORAGE_KEY = 'ark_last_mem_session_key_v1';

export interface MemoryExtrasCachePayload {
  canonFacts?: CanonFactsState;
  coreJournal?: CoreJournalState;
  memoryBooks?: AutoMemoryBookEntry[];
  memoryBooksLastTurn?: number;
  workingScratchpad?: WorkingScratchpadState;
  workingScratchpadByPage?: Record<number, WorkingScratchpadState>;
  microSummaries?: MicroJournalEntry[];
  macroSummaries?: MacroJournalEntry[];
  journalLastSummarizedPage?: number;
  longTermShards?: LongTermMemoryShard[];
  npcDossiers?: DynamicNpcDossier[];
  replacedJournalAt?: number;
  updatedAt: number;
}

export function setLastActiveMemorySessionKey(sessionKey: string): void {
  const clean = String(sessionKey || '').trim();
  if (!clean || typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(LAST_ACTIVE_MEM_SESSION_STORAGE_KEY, clean);
    window.localStorage?.setItem(LAST_ACTIVE_MEM_SESSION_STORAGE_KEY, clean);
  } catch {
    // ignore storage errors
  }
}

export function getLastActiveMemorySessionKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.sessionStorage?.getItem(LAST_ACTIVE_MEM_SESSION_STORAGE_KEY) ||
      window.localStorage?.getItem(LAST_ACTIVE_MEM_SESSION_STORAGE_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function readMemoryExtrasCache(
  sessionKey: string,
): MemoryExtrasCachePayload | null {
  const cleanKey = String(sessionKey || '').trim();
  if (!cleanKey || typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(
      `${MEMORY_EXTRAS_STORAGE_PREFIX}${cleanKey}`,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MemoryExtrasCachePayload>;
    return {
      canonFacts: parsed.canonFacts
        ? sanitizeCanonFacts(parsed.canonFacts)
        : undefined,
      coreJournal: parsed.coreJournal
        ? sanitizeCoreJournal(parsed.coreJournal)
        : undefined,
      memoryBooks: Array.isArray(parsed.memoryBooks)
        ? sanitizeAutoMemoryBooks(parsed.memoryBooks)
        : undefined,
      memoryBooksLastTurn:
        typeof parsed.memoryBooksLastTurn === 'number' &&
        Number.isFinite(parsed.memoryBooksLastTurn)
          ? Math.max(0, Math.floor(parsed.memoryBooksLastTurn))
          : undefined,
      workingScratchpad: parsed.workingScratchpad
        ? sanitizeWorkingScratchpad(parsed.workingScratchpad)
        : undefined,
      workingScratchpadByPage: parsed.workingScratchpadByPage
        ? sanitizeWorkingScratchpadByPage(parsed.workingScratchpadByPage)
        : undefined,
      microSummaries: Array.isArray(parsed.microSummaries)
        ? sanitizeMicroJournalList(parsed.microSummaries)
        : undefined,
      macroSummaries: Array.isArray(parsed.macroSummaries)
        ? sanitizeMacroJournalList(parsed.macroSummaries)
        : undefined,
      journalLastSummarizedPage:
        typeof parsed.journalLastSummarizedPage === 'number' &&
        Number.isFinite(parsed.journalLastSummarizedPage)
          ? Math.max(0, Math.floor(parsed.journalLastSummarizedPage))
          : undefined,
      longTermShards: Array.isArray(parsed.longTermShards)
        ? stripVectorsFromLongTermShards(
            sanitizeLongTermShardList(parsed.longTermShards, cleanKey),
          )
        : undefined,
      npcDossiers: Array.isArray(parsed.npcDossiers)
        ? sanitizeDynamicNpcDossierList(parsed.npcDossiers)
        : undefined,
      replacedJournalAt:
        typeof parsed.replacedJournalAt === 'number' &&
        Number.isFinite(parsed.replacedJournalAt)
          ? parsed.replacedJournalAt
          : undefined,
      updatedAt:
        typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeMemoryExtrasCache(
  sessionKey: string,
  patch: Partial<MemoryExtrasCachePayload>,
  options?: { replaceJournal?: boolean },
): MemoryExtrasCachePayload {
  const cleanKey = String(sessionKey || '').trim();
  const prev = cleanKey ? readMemoryExtrasCache(cleanKey) : null;
  const replaceJournal = Boolean(options?.replaceJournal);
  const next: MemoryExtrasCachePayload = {
    canonFacts:
      patch.canonFacts !== undefined
        ? sanitizeCanonFacts(patch.canonFacts)
        : prev?.canonFacts,
    coreJournal: patch.coreJournal
      ? sanitizeCoreJournal(patch.coreJournal)
      : prev?.coreJournal,
    memoryBooks:
      patch.memoryBooks !== undefined
        ? sanitizeAutoMemoryBooks(patch.memoryBooks)
        : prev?.memoryBooks,
    memoryBooksLastTurn:
      typeof patch.memoryBooksLastTurn === 'number'
        ? replaceJournal
          ? Math.max(0, Math.floor(patch.memoryBooksLastTurn))
          : Math.max(prev?.memoryBooksLastTurn || 0, patch.memoryBooksLastTurn)
        : prev?.memoryBooksLastTurn,
    workingScratchpad:
      patch.workingScratchpad !== undefined
        ? sanitizeWorkingScratchpad(patch.workingScratchpad)
        : prev?.workingScratchpad,
    workingScratchpadByPage:
      patch.workingScratchpadByPage !== undefined
        ? sanitizeWorkingScratchpadByPage(patch.workingScratchpadByPage)
        : prev?.workingScratchpadByPage,
    microSummaries:
      patch.microSummaries !== undefined
        ? sanitizeMicroJournalList(patch.microSummaries)
        : prev?.microSummaries,
    macroSummaries:
      patch.macroSummaries !== undefined
        ? sanitizeMacroJournalList(patch.macroSummaries)
        : prev?.macroSummaries,
    journalLastSummarizedPage:
      typeof patch.journalLastSummarizedPage === 'number'
        ? replaceJournal
          ? Math.max(0, Math.floor(patch.journalLastSummarizedPage))
          : Math.max(
              prev?.journalLastSummarizedPage || 0,
              Math.floor(patch.journalLastSummarizedPage),
            )
        : prev?.journalLastSummarizedPage,
    longTermShards:
      patch.longTermShards !== undefined
        ? stripVectorsFromLongTermShards(
            sanitizeLongTermShardList(patch.longTermShards, cleanKey),
          )
        : prev?.longTermShards,
    npcDossiers:
      patch.npcDossiers !== undefined
        ? sanitizeDynamicNpcDossierList(patch.npcDossiers)
        : prev?.npcDossiers,
    replacedJournalAt: replaceJournal ? Date.now() : prev?.replacedJournalAt,
    updatedAt: Date.now(),
  };

  if (cleanKey && typeof window !== 'undefined' && window.localStorage) {
    setLastActiveMemorySessionKey(cleanKey);
    try {
      window.localStorage.setItem(
        `${MEMORY_EXTRAS_STORAGE_PREFIX}${cleanKey}`,
        JSON.stringify(next),
      );
    } catch {
      // ignore quota limits on mobile
    }
  }
  return next;
}

export function rollbackMemoryExtrasCacheToPage(
  sessionKey: string,
  survivingPageCount: number,
): void {
  const cleanKey = String(sessionKey || '').trim();
  if (!cleanKey || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const safePages = Math.max(0, Math.floor(survivingPageCount || 0));
  const prev = readMemoryExtrasCache(cleanKey);
  if (!prev) return;

  if (safePages === 0) {
    try {
      window.localStorage.removeItem(`${MEMORY_EXTRAS_STORAGE_PREFIX}${cleanKey}`);
    } catch {
      // ignore
    }
    return;
  }

  const rolled = rollbackHierarchicalJournalToPage(
    {
      workingScratchpad: prev.workingScratchpad,
      workingScratchpadByPage: prev.workingScratchpadByPage,
      microSummaries: prev.microSummaries,
      macroSummaries: prev.macroSummaries,
      journalLastSummarizedPage: prev.journalLastSummarizedPage,
    },
    safePages,
  );
  const nextBooks = (prev.memoryBooks || []).filter(
    (b) => typeof b.turnIndex !== 'number' || b.turnIndex < safePages,
  );
  const nextJournal =
    prev.coreJournal &&
    (prev.coreJournal.lastUpdatedTurn || 0) > safePages
      ? { ...prev.coreJournal, lastUpdatedTurn: safePages, updatedAt: Date.now() }
      : prev.coreJournal;
  const nextShards = (prev.longTermShards || []).filter(
    (s) => s.pageNumber <= safeMaxPageFallback(safePages),
  );
  const nextDossiers = rollbackNpcDossiersToPage(prev.npcDossiers, safePages);

  writeMemoryExtrasCache(
    cleanKey,
    {
      canonFacts: prev.canonFacts,
      coreJournal: nextJournal,
      memoryBooks: nextBooks,
      memoryBooksLastTurn: Math.min(prev.memoryBooksLastTurn || 0, safePages),
      workingScratchpad: rolled.workingScratchpad,
      workingScratchpadByPage: rolled.workingScratchpadByPage,
      microSummaries: rolled.microSummaries,
      macroSummaries: rolled.macroSummaries,
      journalLastSummarizedPage: rolled.journalLastSummarizedPage,
      longTermShards: nextShards,
      npcDossiers: nextDossiers,
    },
    { replaceJournal: true },
  );
}

function safeMaxPageFallback(p: number): number {
  return Math.max(0, Math.floor(p || 0));
}

export function mergeMemoryWithExtrasCache(
  memory: MemoryManagerConfig,
  sessionKey?: string,
): MemoryManagerConfig {
  const resolvedKey = sessionKey || getLastActiveMemorySessionKey();
  const cached = resolvedKey ? readMemoryExtrasCache(resolvedKey) : null;
  if (!cached) return memory;

  const stateCanon = memory.canonFacts
    ? sanitizeCanonFacts(memory.canonFacts)
    : undefined;
  const cacheCanon = cached.canonFacts
    ? sanitizeCanonFacts(cached.canonFacts)
    : undefined;
  let mergedCanon = stateCanon;
  if (
    cacheCanon &&
    hasCanonFactsContent(cacheCanon) &&
    (!stateCanon ||
      !hasCanonFactsContent(stateCanon) ||
      (cacheCanon.updatedAt || 0) > (stateCanon.updatedAt || 0))
  ) {
    mergedCanon = cacheCanon;
  }

  const stateJournal = memory.coreJournal
    ? sanitizeCoreJournal(memory.coreJournal)
    : undefined;
  const cacheJournal = cached.coreJournal;
  let mergedJournal = stateJournal;
  if (
    cacheJournal &&
    hasCoreJournalContent(cacheJournal) &&
    (!stateJournal ||
      !hasCoreJournalContent(stateJournal) ||
      (cacheJournal.updatedAt || 0) > (stateJournal.updatedAt || 0))
  ) {
    mergedJournal = cacheJournal;
  }

  const stateBooks = sanitizeAutoMemoryBooks(memory.memoryBooks);
  const cacheBooks = cached.memoryBooks || [];
  const mergedBooks =
    cacheBooks.length > 0
      ? mergeAutoMemoryBooks(stateBooks, cacheBooks)
      : stateBooks;
  const mergedLastBookTurn = Math.max(
    memory.memoryBooksLastTurn || 0,
    cached.memoryBooksLastTurn || 0,
  );

  // Merge Working Scratchpad (authoritative cache overwrite on resync, or newer updatedAt wins)
  const replacedAt = cached.replacedJournalAt || 0;
  const statePad = memory.workingScratchpad
    ? sanitizeWorkingScratchpad(memory.workingScratchpad)
    : undefined;
  const cachePad = cached.workingScratchpad
    ? sanitizeWorkingScratchpad(cached.workingScratchpad)
    : undefined;
  const cacheAuthoritativePad =
    replacedAt > 0 &&
    cached.workingScratchpad !== undefined &&
    replacedAt >= (statePad?.updatedAt || 0);
  let mergedPad = statePad;
  if (cacheAuthoritativePad && cachePad) {
    mergedPad = cachePad;
  } else if (
    cachePad &&
    hasWorkingScratchpadContent(cachePad) &&
    (!statePad ||
      !hasWorkingScratchpadContent(statePad) ||
      (cachePad.updatedAt || 0) > (statePad.updatedAt || 0))
  ) {
    mergedPad = cachePad;
  }

  const mergedPadByPage = cacheAuthoritativePad
    ? sanitizeWorkingScratchpadByPage(cached.workingScratchpadByPage || {})
    : sanitizeWorkingScratchpadByPage({
        ...(memory.workingScratchpadByPage || {}),
        ...(cached.workingScratchpadByPage || {}),
      });

  // Merge Hierarchical Journal (version with higher journalLastSummarizedPage wins)
  const stateMacros = sanitizeMacroJournalList(memory.macroSummaries);
  const cacheMacros = cached.macroSummaries || [];
  const stateMicros = sanitizeMicroJournalList(memory.microSummaries);
  const cacheMicros = cached.microSummaries || [];
  const stateLastPage = computeJournalLastSummarizedPage(
    stateMacros,
    stateMicros,
    memory.journalLastSummarizedPage,
  );
  const cacheLastPage = computeJournalLastSummarizedPage(
    cacheMacros,
    cacheMicros,
    cached.journalLastSummarizedPage,
  );
  const latestStateJournalTs = Math.max(
    0,
    ...stateMacros.map((m) => m.createdAt || 0),
    ...stateMicros.map((m) => m.createdAt || 0),
  );
  const useCacheJournal =
    (replacedAt > 0 && replacedAt >= latestStateJournalTs) ||
    cacheLastPage > stateLastPage ||
    (cacheLastPage === stateLastPage &&
      cacheMacros.length + cacheMicros.length >
        stateMacros.length + stateMicros.length);
  const mergedMacros = useCacheJournal ? cacheMacros : stateMacros;
  const mergedMicros = useCacheJournal ? cacheMicros : stateMicros;
  const mergedLastJournalPage = useCacheJournal
    ? cacheLastPage
    : Math.max(stateLastPage, cacheLastPage);

  const stateShards = sanitizeLongTermShardList(memory.longTermShards, resolvedKey);
  const cacheShards = sanitizeLongTermShardList(cached.longTermShards, resolvedKey);
  const latestStateShardTs = Math.max(
    0,
    ...stateShards.map((s) => s.updatedAt || s.createdAt || 0),
  );
  const cacheAuthoritativeShards =
    replacedAt > 0 &&
    cached.longTermShards !== undefined &&
    replacedAt >= latestStateShardTs;
  const mergedShards = cacheAuthoritativeShards
    ? stripVectorsFromLongTermShards(cacheShards)
    : cacheShards.length > 0
      ? stripVectorsFromLongTermShards(
          mergeLongTermShardsWithFallback(cacheShards, stateShards, resolvedKey),
        )
      : stripVectorsFromLongTermShards(stateShards);

  const stateDossiers = sanitizeDynamicNpcDossierList(memory.npcDossiers);
  const cacheDossiers = sanitizeDynamicNpcDossierList(cached.npcDossiers);
  const latestStateDossierTs = Math.max(
    0,
    ...stateDossiers.map((d) => d.updatedAt || 0),
  );
  const cacheAuthoritativeDossiers =
    replacedAt > 0 &&
    cached.npcDossiers !== undefined &&
    replacedAt >= latestStateDossierTs;

  let mergedDossiers: DynamicNpcDossier[];
  if (cacheAuthoritativeDossiers) {
    mergedDossiers = cacheDossiers;
  } else {
    const dossierMap = new Map<string, DynamicNpcDossier>();
    for (const d of [...stateDossiers, ...cacheDossiers]) {
      const k = normalizeCharacterKey(d.name);
      if (!k) continue;
      const prev = dossierMap.get(k);
      if (!prev) {
        dossierMap.set(k, d);
      } else {
        dossierMap.set(k, mergeTwoNpcDossierCards(prev, d, d.name));
      }
    }
    mergedDossiers = sanitizeDynamicNpcDossierList(Array.from(dossierMap.values()));
  }

  return {
    ...memory,
    ...(mergedCanon ? { canonFacts: mergedCanon } : {}),
    ...(mergedJournal ? { coreJournal: mergedJournal } : {}),
    ...(mergedBooks.length ? { memoryBooks: mergedBooks } : {}),
    ...(mergedLastBookTurn > 0
      ? { memoryBooksLastTurn: mergedLastBookTurn }
      : {}),
    workingScratchpad: mergedPad || createEmptyWorkingScratchpad(0),
    workingScratchpadByPage: mergedPadByPage,
    microSummaries: mergedMicros,
    macroSummaries: mergedMacros,
    journalLastSummarizedPage: mergedLastJournalPage,
    longTermShards: mergedShards,
    npcDossiers: mergedDossiers,
  };
}

export interface MemoryBackfillBatch {
  fromPage: number;
  toPage: number;
  needsMicro: boolean;
  needsShards: boolean;
}

export interface MemoryBackfillPlan {
  totalPages: number;
  outsideWindowUpTo: number;
  batchSize: number;
  batches: MemoryBackfillBatch[];
  needsScratchpad: boolean;
  hasPending: boolean;
}

export function computeMemoryBackfillPlan(options: {
  totalPages: number;
  memory?: Partial<MemoryManagerConfig> | null;
  shards?: LongTermMemoryShard[];
  forceOverwrite?: boolean;
  batchSize?: number;
}): MemoryBackfillPlan {
  const totalPages = Math.max(0, Math.floor(options.totalPages || 0));
  const rawBatch =
    typeof options.batchSize === 'number' && Number.isFinite(options.batchSize)
      ? Math.floor(options.batchSize)
      : MICRO_JOURNAL_BATCH_PAGES;
  const batchSize = Math.max(MICRO_JOURNAL_BATCH_PAGES, Math.min(12, rawBatch));
  if (totalPages <= 1) {
    return {
      totalPages,
      outsideWindowUpTo: 0,
      batchSize,
      batches: [],
      needsScratchpad: false,
      hasPending: false,
    };
  }

  const forceOverwrite = Boolean(options.forceOverwrite);
  const outsideWindowUpTo = Math.max(0, totalPages - 5);
  const norm = normalizeHierarchicalJournalState(options.memory);
  const combinedShards = mergeLongTermShardsWithFallback(
    options.shards || [],
    options.memory?.longTermShards || [],
  );
  const shardPagesSet = new Set<number>();
  for (const shard of combinedShards) {
    if (shard && typeof shard.pageNumber === 'number' && shard.pageNumber >= 1) {
      shardPagesSet.add(Math.floor(shard.pageNumber));
    }
  }

  const isRangeCoveredInJournal = (fromP: number, toP: number): boolean => {
    if (norm.macroSummaries.some((m) => m.fromPage <= fromP && m.toPage >= toP)) {
      return true;
    }
    if (norm.microSummaries.some((mi) => mi.fromPage <= fromP && mi.toPage >= toP)) {
      return true;
    }
    return false;
  };

  const batches: MemoryBackfillBatch[] = [];
  for (let fromPage = 1; fromPage <= totalPages; fromPage += batchSize) {
    const toPage = Math.min(totalPages, fromPage + batchSize - 1);
    let needsMicro = false;
    for (
      let segStart = fromPage;
      segStart + MICRO_JOURNAL_BATCH_PAGES - 1 <= Math.min(toPage, outsideWindowUpTo);
      segStart += MICRO_JOURNAL_BATCH_PAGES
    ) {
      const segEnd = segStart + MICRO_JOURNAL_BATCH_PAGES - 1;
      if (forceOverwrite || !isRangeCoveredInJournal(segStart, segEnd)) {
        needsMicro = true;
        break;
      }
    }

    let missingAnyShardInRange = false;
    if (!forceOverwrite) {
      for (let p = fromPage; p <= toPage; p += 1) {
        if (!shardPagesSet.has(p)) {
          missingAnyShardInRange = true;
          break;
        }
      }
    }
    const needsShards = forceOverwrite || missingAnyShardInRange;

    if (needsMicro || needsShards) {
      batches.push({
        fromPage,
        toPage,
        needsMicro,
        needsShards,
      });
    }
  }

  const pad = norm.workingScratchpad;
  const needsScratchpad =
    totalPages > 1 &&
    (forceOverwrite ||
      !hasWorkingScratchpadContent(pad) ||
      (pad.lastTurnNumber || 0) < Math.max(1, totalPages - 1));

  return {
    totalPages,
    outsideWindowUpTo,
    batchSize,
    batches,
    needsScratchpad,
    hasPending: batches.length > 0 || needsScratchpad,
  };
}

export interface ManualBackfillPlanSummary {
  plan: MemoryBackfillPlan;
  batchSize: number;
  targetPagesCount: number;
  batchRequestCount: number;
  scratchpadRequestCount: number;
  estimatedTotalRequests: number;
}

export function estimateManualBackfillPlanSummary(options: {
  totalPages: number;
  memory?: Partial<MemoryManagerConfig> | null;
  shards?: LongTermMemoryShard[];
  forceOverwrite?: boolean;
  hasProxy?: boolean;
  batchSize?: number;
}): ManualBackfillPlanSummary {
  const batchSize =
    typeof options.batchSize === 'number' && Number.isFinite(options.batchSize)
      ? Math.max(8, Math.min(10, Math.floor(options.batchSize)))
      : MANUAL_BACKFILL_BATCH_PAGES;
  const plan = computeMemoryBackfillPlan({
    totalPages: options.totalPages,
    memory: options.memory,
    shards: options.shards,
    forceOverwrite: options.forceOverwrite,
    batchSize,
  });
  const targetPagesCount = plan.batches.reduce(
    (sum, b) => sum + (b.toPage - b.fromPage + 1),
    0,
  );
  const hasProxy = Boolean(options.hasProxy);
  const batchRequestCount = hasProxy ? plan.batches.length : 0;
  const scratchpadRequestCount = hasProxy && plan.needsScratchpad ? 1 : 0;
  return {
    plan,
    batchSize,
    targetPagesCount,
    batchRequestCount,
    scratchpadRequestCount,
    estimatedTotalRequests: batchRequestCount + scratchpadRequestCount,
  };
}

// ============================================================================
// MEMORY GARBAGE CLEANER (DỌN RÁC THẺ KÍNH GIỚI <lk_*> / HÓA ĐƠN / ĐỊA CHỈ VỤN)
// ============================================================================

export interface MemoryGarbagePurgeStats {
  strippedTagCount: number;
  removedEntryCount: number;
  removedBookCount: number;
  removedJournalCount: number;
  removedShardCount: number;
  removedVectorCount: number;
  cleanedDossierCount: number;
  removedFakeNpcDossierCount: number;
  removedFakeNpcNames: string[];
  totalAffected: number;
}

export interface MemoryGarbagePurgeResult {
  memory: MemoryManagerConfig;
  stats: MemoryGarbagePurgeStats;
}

export async function clearSessionVectorMemoryRecords(
  sessionKey: string,
): Promise<number> {
  const cleanSession = String(sessionKey || '').trim();
  if (!cleanSession) return 0;

  let removed = 0;
  for (const [id, rec] of memoryFallbackVectorStore.entries()) {
    if (rec.sessionKey === cleanSession) {
      memoryFallbackVectorStore.delete(id);
      removed += 1;
    }
  }

  const db = await openVectorRagDatabase();
  if (!db || !db.objectStoreNames.contains(VECTOR_RAG_STORE_NAME)) {
    return removed;
  }

  const existing = await getSessionVectorMemoryRecords(cleanSession);
  if (!existing.length) return removed;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(VECTOR_RAG_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VECTOR_RAG_STORE_NAME);
      for (const rec of existing) {
        store.delete(rec.id);
        memoryFallbackVectorStore.delete(rec.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  return Math.max(removed, existing.length);
}

/**
 * Xóa sạch 100% toàn bộ Sổ tay cũ (entries, coreJournal, memoryBooks, micro/macro summaries,
 * longTermShards, npcDossiers, workingScratchpad, rollingSummary) + Vector RAG trong IndexedDB
 * để sẵn sàng tạo lại từ đầu (Gộp lô) mà vẫn giữ nguyên Canon Facts, Lyric Vault & Story Clock.
 */
export async function wipeOldMemoryJournalForRebuild(params: {
  memory: MemoryManagerConfig;
  sessionKey?: string;
}): Promise<MemoryManagerConfig> {
  const { memory } = params;
  const resolvedKey =
    String(params.sessionKey || '').trim() || getLastActiveMemorySessionKey();

  if (resolvedKey) {
    await Promise.all([
      replaceSessionLongTermMemories(resolvedKey, []).catch(() => undefined),
      clearSessionVectorMemoryRecords(resolvedKey).catch(() => 0),
    ]);
    writeMemoryExtrasCache(
      resolvedKey,
      {
        ...(memory.canonFacts
          ? { canonFacts: sanitizeCanonFacts(memory.canonFacts) }
          : {}),
        ...(memory.lyricVault
          ? { lyricVault: sanitizeLyricArchiveList(memory.lyricVault) }
          : {}),
        coreJournal: createEmptyCoreJournal(),
        memoryBooks: [],
        memoryBooksLastTurn: 0,
        microSummaries: [],
        macroSummaries: [],
        journalLastSummarizedPage: 0,
        longTermShards: [],
        npcDossiers: [],
        workingScratchpad: createEmptyWorkingScratchpad(0),
        workingScratchpadByPage: {},
      },
      { replaceJournal: true },
    );
  }

  return {
    ...memory,
    entries: [],
    coreJournal: createEmptyCoreJournal(),
    memoryBooks: [],
    memoryBooksLastTurn: 0,
    microSummaries: [],
    macroSummaries: [],
    journalLastSummarizedPage: 0,
    longTermShards: [],
    npcDossiers: [],
    workingScratchpad: createEmptyWorkingScratchpad(0),
    workingScratchpadByPage: {},
    rollingSummary: { content: '', summarizedUpToTurn: 0, updatedAt: 0 },
    chronicleLog: [],
    ...(memory.canonFacts
      ? { canonFacts: sanitizeCanonFacts(memory.canonFacts) }
      : {}),
    ...(memory.lyricVault
      ? { lyricVault: sanitizeLyricArchiveList(memory.lyricVault) }
      : {}),
  };
}

/**
 * Quét toàn bộ Trí nhớ hiện tại (entries, memoryBooks, coreJournal, longTermShards,
 * rollingSummary, micro/macro summaries, npcDossiers) + MemoryExtrasCache + IndexedDB Vector/Shard stores
 * để gỡ bỏ mọi thẻ <lk_*>, XML/HTML vỡ hoặc chưa đóng (<lk_, </lk, lkstatus, lkparallel, UpdateVariable, thinking),
 * đoạn trích lời bài hát rời rạc, câu thoại sinh hoạt vụn vặt, hóa đơn/địa chỉ và các mục trùng lặp.
 */
export async function purgeMemoryGarbage(params: {
  memory: MemoryManagerConfig;
  sessionKey?: string;
  knownNames?: string[];
  mcName?: string;
}): Promise<MemoryGarbagePurgeResult> {
  const { memory, knownNames = [], mcName = '' } = params;
  const resolvedKey =
    String(params.sessionKey || '').trim() || getLastActiveMemorySessionKey();

  let strippedTagCount = 0;
  let removedEntryCount = 0;
  let removedBookCount = 0;
  let removedJournalCount = 0;
  let removedShardCount = 0;
  let removedVectorCount = 0;
  let cleanedDossierCount = 0;
  let removedFakeNpcDossierCount = 0;
  const removedFakeNpcNamesSet = new Set<string>();

  const inspectClean = (raw: string): { text: string; hadTag: boolean; isJunk: boolean } => {
    const s = String(raw || '');
    const hadBroken = containsBrokenOrPollutedPresetXml(s);
    const hadTag = hadBroken || containsPollutedPresetUiTag(s);
    if (hadTag) strippedTagCount += 1;
    const text = cleanNarrativePreserveParagraphs(cleanJournalSummaryArtifactText(s));
    const isJunk =
      hadBroken ||
      !text ||
      isTrivialTransactionOrAddressClutter(text) ||
      isTrivialDailyLifeOrLyricGarbage(text);
    return { text, hadTag, isJunk };
  };

  // 1. Entries (Sổ tay) — xóa sạch thẻ XML/HTML vỡ, lyric rời rạc, sinh hoạt vụn, bản local cũ không phải bước ngoặt & trùng lặp
  const rawEntries = Array.isArray(memory.entries) ? memory.entries : [];
  const candidateEntries: MemoryEntry[] = [];
  for (const e of rawEntries) {
    const rawBlob = `${e.title || ''} ${e.content || ''} ${e.event || ''}`;
    const hadBroken = containsBrokenOrPollutedPresetXml(rawBlob);
    const hadTag = hadBroken || containsPollutedPresetUiTag(rawBlob);
    if (hadTag) strippedTagCount += 1;
    if (hadBroken && !e.pinned && e.source !== 'manual') {
      removedEntryCount += 1;
      continue;
    }
    const clean = sanitizeMemoryEntry(e, knownNames);
    if (Array.isArray(clean.entities) && clean.entities.length > 0) {
      clean.entities = clean.entities.filter((ent) => !isGarbageOrFakeNpcName(ent));
    }
    if (!clean.title && !clean.content) {
      removedEntryCount += 1;
      continue;
    }
    const cleanBlob = `${clean.title} ${clean.content}`;
    if (
      !clean.pinned &&
      clean.source !== 'manual' &&
      (isTrivialTransactionOrAddressClutter(cleanBlob) ||
        isTrivialDailyLifeOrLyricGarbage(clean.content) ||
        isFragmentedLyricGarbage(cleanBlob) ||
        (clean.source === 'local' && !hasMajorTurningPointMilestone(cleanBlob)))
    ) {
      removedEntryCount += 1;
      continue;
    }
    candidateEntries.push(clean);
  }

  // Khử trùng Sổ tay (ưu tiên pinned / manual / ai / nội dung đầy đủ hơn)
  const sortedEntries = [...candidateEntries].sort((a, b) => {
    const scoreOf = (x: MemoryEntry) =>
      (x.pinned ? 10000 : 0) +
      (x.source === 'manual' ? 5000 : x.source === 'ai' ? 2000 : 0) +
      (x.importance || 1) * 200 +
      (x.content?.length || 0);
    return scoreOf(b) - scoreOf(a);
  });
  const nextEntries: MemoryEntry[] = [];
  for (const entry of sortedEntries) {
    const isDup = nextEntries.some((kept) =>
      areEntriesDuplicateOrOverlapping(kept, entry),
    );
    if (isDup && !entry.pinned) {
      removedEntryCount += 1;
      continue;
    }
    nextEntries.push(entry);
  }
  nextEntries.sort((a, b) => (a.turnIndex ?? 0) - (b.turnIndex ?? 0));

  // 2. Auto Memory Books (lọc thẻ vỡ, lyric, sinh hoạt vụn & trùng lặp)
  const rawBooks = Array.isArray(memory.memoryBooks) ? memory.memoryBooks : [];
  const rawNextBooks: AutoMemoryBookEntry[] = [];
  for (let i = 0; i < rawBooks.length; i += 1) {
    const b = rawBooks[i];
    const hadBroken = containsBrokenOrPollutedPresetXml(b.content || '');
    if (hadBroken || containsPollutedPresetUiTag(b.content || '')) {
      strippedTagCount += 1;
    }
    if (hadBroken) {
      removedBookCount += 1;
      continue;
    }
    const clean = sanitizeAutoMemoryBookEntry(b, i);
    if (!clean) {
      removedBookCount += 1;
      continue;
    }
    rawNextBooks.push(clean);
  }
  const nextBooks = sanitizeAutoMemoryBooks(rawNextBooks);
  removedBookCount += Math.max(0, rawNextBooks.length - nextBooks.length);

  // 3. Core Journal (ReMemory)
  const rawJournal = memory.coreJournal || createEmptyCoreJournal();
  const prevJournalCount =
    (rawJournal.companions?.length || 0) +
    (rawJournal.active_promises?.length || 0) +
    (rawJournal.key_events?.length || 0);
  for (const line of [
    ...(rawJournal.companions || []),
    ...(rawJournal.active_promises || []),
    ...(rawJournal.key_events || []),
  ]) {
    if (containsPollutedPresetUiTag(line)) strippedTagCount += 1;
  }
  const nextJournal = sanitizeCoreJournal(rawJournal);
  const nextJournalCount =
    nextJournal.companions.length +
    nextJournal.active_promises.length +
    nextJournal.key_events.length;
  removedJournalCount = Math.max(0, prevJournalCount - nextJournalCount);

  // 4. Rolling Summary & Chronicle
  const rsCheck = inspectClean(memory.rollingSummary?.content || '');
  const nextRollingSummary = {
    ...(memory.rollingSummary || { content: '', summarizedUpToTurn: 0, updatedAt: 0 }),
    content: rsCheck.isJunk ? '' : trimCleanMultiline(rsCheck.text, MAX_ROLLING_SUMMARY_CHARS),
  };

  const seenChronicle = new Set<string>();
  const nextChronicleLog = (memory.chronicleLog || [])
    .map((line) => {
      const c = inspectClean(line);
      if (c.isJunk) return '';
      const trimmed = trimClean(c.text, 600);
      const nk = normalizeMemoryTextKey(trimmed);
      if (!nk || seenChronicle.has(nk)) return '';
      seenChronicle.add(nk);
      return trimmed;
    })
    .filter(Boolean);

  // 5. Micro / Macro Hierarchical Summaries
  const nextMicro = sanitizeMicroJournalList(
    (memory.microSummaries || []).map((m) => {
      const joined = (m.bullets || []).join(' ');
      if (containsPollutedPresetUiTag(joined)) strippedTagCount += 1;
      return {
        ...m,
        bullets: (m.bullets || [])
          .filter((b) => !containsBrokenOrPollutedPresetXml(b))
          .map((b) => cleanJournalSummaryArtifactText(b))
          .filter(
            (b) =>
              b.length >= 12 &&
              !isTrivialTransactionOrAddressClutter(b) &&
              !isTrivialDailyLifeOrLyricGarbage(b),
          ),
      };
    }),
  );
  const nextMacro = sanitizeMacroJournalList(
    (memory.macroSummaries || []).map((m) => {
      const hadBroken = containsBrokenOrPollutedPresetXml(m.summary || '');
      if (hadBroken || containsPollutedPresetUiTag(m.summary || '')) {
        strippedTagCount += 1;
      }
      if (hadBroken) return { ...m, summary: '' };
      const cleaned = cleanJournalSummaryArtifactText(m.summary || '');
      return {
        ...m,
        summary:
          isTrivialTransactionOrAddressClutter(cleaned) ||
          isFragmentedLyricGarbage(cleaned)
            ? ''
            : cleaned,
      };
    }),
  );

  // 6. Long-term shards in memory state (lọc rác, NPC giả & khử trùng theo nội dung)
  const rawStateShards = Array.isArray(memory.longTermShards) ? memory.longTermShards : [];
  const nextStateShards: LongTermMemoryShard[] = [];
  const seenShardKeys = new Set<string>();
  for (const s of rawStateShards) {
    const hadBroken = containsBrokenOrPollutedPresetXml(s.content || '');
    if (hadBroken || containsPollutedPresetUiTag(s.content || '')) {
      strippedTagCount += 1;
    }
    if (hadBroken) {
      removedShardCount += 1;
      continue;
    }
    const clean = sanitizeLongTermMemoryShard(s, resolvedKey, { mcName });
    if (!clean) {
      removedShardCount += 1;
      continue;
    }
    const sk = `${clean.pageNumber}:${normalizeMemoryTextKey(clean.content).slice(0, 120)}`;
    if (seenShardKeys.has(sk)) {
      removedShardCount += 1;
      continue;
    }
    seenShardKeys.add(sk);
    nextStateShards.push(clean);
  }

  // 7. NPC Dossiers — tự động quét & xóa sạch toàn bộ Hồ sơ NPC giả
  // (tên chứa dấu chấm tắt một chữ cái như "Y. ...", "X. ...", "A. ...", "B. ...", "Ally X. Cậu", "Hầm B. Thấy", "Studio A. Các"
  //  hoặc tên rác địa điểm/thiết bị/thời gian/xưng hô/động từ, thẻ lk_/XML, hoặc trùng MC)
  const cachedExtras = resolvedKey ? readMemoryExtrasCache(resolvedKey) : null;
  const rawStateDossiers = Array.isArray(memory.npcDossiers) ? memory.npcDossiers : [];
  const rawCachedDossiers = Array.isArray(cachedExtras?.npcDossiers)
    ? cachedExtras.npcDossiers
    : [];
  // Hợp nhất danh sách hiện tại + cache để dọn sạch tận gốc và không bị hồi sinh từ cache
  const combinedRawDossiers: DynamicNpcDossier[] = [];
  const seenRawDossierKeys = new Set<string>();
  for (const d of [...rawStateDossiers, ...rawCachedDossiers]) {
    if (!d || typeof d !== 'object') continue;
    const rawKey = `${String(d.id || '')}::${String(d.name || '').trim().toLowerCase()}`;
    if (seenRawDossierKeys.has(rawKey)) continue;
    seenRawDossierKeys.add(rawKey);
    combinedRawDossiers.push(d);
  }

  const dossierFilterOpts: NpcDossierFilterOptions | undefined = mcName.trim()
    ? { mcName: mcName.trim() }
    : undefined;
  const { hasMcFilter, mcKeys, mcCoreTokens } = buildNpcDossierMcMatchers(dossierFilterOpts);

  let tagPollutedDossierCount = 0;
  for (const d of combinedRawDossiers) {
    const dName = String(d.name || '').trim();
    const isFakeOrInvalidName =
      !dName ||
      isGarbageOrFakeNpcName(dName) ||
      !isValidNpcDossierName(dName) ||
      (hasMcFilter && isMcNameOrVariant(dName, mcKeys, mcCoreTokens));
    if (isFakeOrInvalidName) {
      removedFakeNpcDossierCount += 1;
      if (dName && removedFakeNpcNamesSet.size < 12) {
        removedFakeNpcNamesSet.add(dName);
      }
      continue;
    }
    if (
      containsPollutedPresetUiTag(d.name || '') ||
      containsPollutedPresetUiTag(d.identity || '') ||
      containsPollutedPresetUiTag(d.personality || '') ||
      containsPollutedPresetUiTag(d.relationship || '') ||
      containsPollutedPresetUiTag(d.keyEvents || '') ||
      containsPollutedPresetUiTag(d.latestImpression || '') ||
      containsPollutedPresetUiTag(d.activeGoalOrSecret || '')
    ) {
      tagPollutedDossierCount += 1;
      strippedTagCount += 1;
    }
  }
  const nextDossiers = sanitizeDynamicNpcDossierList(
    combinedRawDossiers,
    dossierFilterOpts,
  );
  const droppedTotalDossiers = Math.max(
    removedFakeNpcDossierCount,
    combinedRawDossiers.length - nextDossiers.length,
  );
  cleanedDossierCount = tagPollutedDossierCount + droppedTotalDossiers;

  // 7b. Dọn tên NPC giả trong Working Scratchpad & Character States (giữ nguyên MC)
  const nextWorkingScratchpad = memory.workingScratchpad
    ? sanitizeWorkingScratchpad(memory.workingScratchpad, {
        mcName: mcName.trim() || undefined,
      })
    : undefined;
  const nextWorkingScratchpadByPage = memory.workingScratchpadByPage
    ? sanitizeWorkingScratchpadByPage(memory.workingScratchpadByPage, {
        mcName: mcName.trim() || undefined,
      })
    : undefined;
  const rawCharStates = Array.isArray(memory.characterStates)
    ? memory.characterStates
    : [];
  const nextCharStates = rawCharStates.filter((st) => {
    if (!st || st.isMc) return true;
    const stName = String(st.name || '').trim();
    if (!stName || isGarbageOrFakeNpcName(stName)) {
      removedFakeNpcDossierCount += 1;
      cleanedDossierCount += 1;
      if (stName && removedFakeNpcNamesSet.size < 12) {
        removedFakeNpcNamesSet.add(stName);
      }
      return false;
    }
    return true;
  });

  // 8. IndexedDB Vectors & Long-Term Shards cleanup
  if (resolvedKey) {
    const db = await openVectorRagDatabase();

    // Clean vectors (cả rác và trùng lặp)
    const existingVectors = await getSessionVectorMemoryRecords(resolvedKey);
    const keepVectors: VectorMemoryRecord[] = [];
    const deleteVectorIds: string[] = [];
    const seenVectorTexts = new Set<string>();
    for (const rec of existingVectors) {
      const check = inspectClean(rec.text || '');
      const vk = normalizeMemoryTextKey(check.text).slice(0, 140);
      if (check.isJunk || check.text.length < 16 || !vk || seenVectorTexts.has(vk)) {
        deleteVectorIds.push(rec.id);
        removedVectorCount += 1;
      } else {
        seenVectorTexts.add(vk);
        if (check.hadTag || check.text !== rec.text) {
          keepVectors.push({ ...rec, text: check.text, updatedAt: Date.now() });
        }
      }
    }
    if (deleteVectorIds.length > 0 || keepVectors.length > 0) {
      for (const id of deleteVectorIds) memoryFallbackVectorStore.delete(id);
      for (const rec of keepVectors) memoryFallbackVectorStore.set(rec.id, rec);
      if (db && db.objectStoreNames.contains(VECTOR_RAG_STORE_NAME)) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(VECTOR_RAG_STORE_NAME, 'readwrite');
            const store = tx.objectStore(VECTOR_RAG_STORE_NAME);
            for (const id of deleteVectorIds) store.delete(id);
            for (const rec of keepVectors) store.put(rec);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    }

    // Clean IndexedDB LongTermShards
    const dbShards = await getLongTermMemoriesBySession(resolvedKey);
    const keepDbShards: LongTermMemoryShard[] = [];
    const deleteShardIds: string[] = [];
    const seenDbShardKeys = new Set<string>();
    for (const s of dbShards) {
      const check = inspectClean(s.content || '');
      const sk = `${s.pageNumber}:${normalizeMemoryTextKey(check.text).slice(0, 120)}`;
      const hasFakeNpcTag = Array.isArray(s.npcs) && s.npcs.some((n) => isGarbageOrFakeNpcName(n));
      if (check.isJunk || check.text.length < 12 || !sk || seenDbShardKeys.has(sk)) {
        deleteShardIds.push(s.id);
        removedShardCount += 1;
      } else {
        seenDbShardKeys.add(sk);
        const cleanShard = sanitizeLongTermMemoryShard(
          { ...s, content: check.text, updatedAt: Date.now() },
          resolvedKey,
          { mcName },
        );
        if (!cleanShard) {
          deleteShardIds.push(s.id);
          removedShardCount += 1;
        } else {
          const prevKwSig = (s.keywords || []).join('|');
          const nextKwSig = (cleanShard.keywords || []).join('|');
          if (
            check.hadTag ||
            check.text !== s.content ||
            hasFakeNpcTag ||
            prevKwSig !== nextKwSig
          ) {
            keepDbShards.push(cleanShard);
          }
        }
      }
    }
    if (deleteShardIds.length > 0 || keepDbShards.length > 0) {
      for (const id of deleteShardIds) memoryFallbackLongTermStore.delete(id);
      for (const s of keepDbShards) memoryFallbackLongTermStore.set(s.id, s);
      if (db && db.objectStoreNames.contains(LONG_TERM_MEMORIES_STORE_NAME)) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(LONG_TERM_MEMORIES_STORE_NAME, 'readwrite');
            const store = tx.objectStore(LONG_TERM_MEMORIES_STORE_NAME);
            for (const id of deleteShardIds) store.delete(id);
            for (const s of keepDbShards) store.put(s);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    }
  }

  const nextCanonFacts = memory.canonFacts
    ? sanitizeCanonFacts(memory.canonFacts)
    : undefined;

  const nextMemory: MemoryManagerConfig = compactLongTermMemory(
    {
      ...memory,
      ...(nextCanonFacts ? { canonFacts: nextCanonFacts } : {}),
      entries: nextEntries,
      memoryBooks: nextBooks,
      coreJournal: nextJournal,
      rollingSummary: nextRollingSummary,
      chronicleLog: nextChronicleLog,
      microSummaries: nextMicro,
      macroSummaries: nextMacro,
      longTermShards: stripVectorsFromLongTermShards(nextStateShards),
      npcDossiers: nextDossiers,
      characterStates: nextCharStates,
      ...(nextWorkingScratchpad ? { workingScratchpad: nextWorkingScratchpad } : {}),
      ...(nextWorkingScratchpadByPage
        ? { workingScratchpadByPage: nextWorkingScratchpadByPage }
        : {}),
    },
    knownNames,
  ).memory;

  if (resolvedKey) {
    writeMemoryExtrasCache(
      resolvedKey,
      {
        ...(nextMemory.canonFacts ? { canonFacts: nextMemory.canonFacts } : {}),
        coreJournal: nextMemory.coreJournal,
        memoryBooks: nextMemory.memoryBooks || [],
        microSummaries: nextMemory.microSummaries || [],
        macroSummaries: nextMemory.macroSummaries || [],
        longTermShards: nextMemory.longTermShards || [],
        npcDossiers: nextMemory.npcDossiers || [],
        ...(nextMemory.workingScratchpad
          ? { workingScratchpad: nextMemory.workingScratchpad }
          : {}),
        ...(nextMemory.workingScratchpadByPage
          ? { workingScratchpadByPage: nextMemory.workingScratchpadByPage }
          : {}),
      },
      { replaceJournal: true },
    );
  }

  const totalAffected =
    strippedTagCount +
    removedEntryCount +
    removedBookCount +
    removedJournalCount +
    removedShardCount +
    removedVectorCount +
    cleanedDossierCount;

  return {
    memory: nextMemory,
    stats: {
      strippedTagCount,
      removedEntryCount,
      removedBookCount,
      removedJournalCount,
      removedShardCount,
      removedVectorCount,
      cleanedDossierCount,
      removedFakeNpcDossierCount,
      removedFakeNpcNames: Array.from(removedFakeNpcNamesSet),
      totalAffected,
    },
  };
}


