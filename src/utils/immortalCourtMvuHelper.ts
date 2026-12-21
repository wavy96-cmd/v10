import type {
  CharacterStateSnapshot,
  CompanionNpc,
  MvuInventoryItem,
  MvuObjectiveItem,
  MvuRelationItem,
  MvuSnapshot,
  MvuTechniqueItem,
  PlayerInfo,
  Turn,
  WorldInfo,
  WorldLorebookEntry,
} from '../types/ark';
import { isSillyTavernCardWorld, parseMvuAffinity } from './mvuState';

export type ImmortalCourtDynastyTier =
  | 'Vương Triều'
  | 'Hoàng Triều'
  | 'Tiên Triều'
  | 'Đế Triều';

export type ImmortalCourtGender = 'male' | 'female';

export interface ImmortalCourtRelation {
  name: string;
  gender: ImmortalCourtGender;
  factionRole: string;
  affiliation: string;
  realm?: string;
  trust: number;
  affinity: number;
  stance: string;
  note?: string;
}

export interface ImmortalCourtTechnique {
  name: string;
  grade?: string;
  realmProgress?: string;
  category?: string;
  effect?: string;
}

export interface ImmortalCourtArtifact {
  name: string;
  grade?: string;
  kind?: string;
  effect?: string;
  equipped?: boolean;
}

export interface ImmortalCourtDecree {
  title: string;
  issuer?: string;
  status: 'Đang thi hành' | 'Hoàn thành' | 'Khẩn cấp' | 'Bí mật';
  category: 'Thánh Chỉ' | 'Mật Vụ' | 'Triều Vụ' | 'Sắc Phong';
  reward?: string;
  detail?: string;
}

export type ImmortalCourtStorageCategory =
  | 'Linh Thạch'
  | 'Đan Dược'
  | 'Pháp Bảo / Linh Khí'
  | 'Công Pháp / Ngọc Giản'
  | 'Tài Nguyên / Vật Phẩm Khác';

export const IMMORTAL_COURT_STORAGE_CATEGORIES: readonly ImmortalCourtStorageCategory[] = [
  'Linh Thạch',
  'Đan Dược',
  'Pháp Bảo / Linh Khí',
  'Công Pháp / Ngọc Giản',
  'Tài Nguyên / Vật Phẩm Khác',
];

export interface ImmortalCourtStorageItem {
  name: string;
  category: ImmortalCourtStorageCategory;
  quantity: string;
  grade?: string;
  effect?: string;
}

export interface ImmortalCourtMvuState {
  // Tab 1 · Thân Thế & Tu Vi
  name: string;
  dynastyName: string;
  dynastyTier: ImmortalCourtDynastyTier;
  origin: string;
  officialRank: string;
  cultivationRealm: string;
  spiritRoot: string;
  daoBody: string;
  lifespan: string;
  location: string;

  // Tab 2 · Triều Chính & Khí Vận
  courtTier: string;
  dragonVeinName: string;
  dragonVeinPercent: number;
  dragonVeinStage: string;
  treasurySpiritStones: string;
  courtAuthority: number;
  courtAuthorityLabel: string;
  legionsAndArray: string;
  sectVsCourtBalance: number;
  sectVsCourtLabel: string;
  sectVsCourtNote: string;

  // Tab 3 · Quan Hệ & Thế Lực
  relations: ImmortalCourtRelation[];
  royalSeed?: number;
  royalNpcSeeded?: boolean;

  // Tab 4 · Nhẫn Trữ Vật, Công Pháp, Pháp Bảo & Sắc Phong
  storageRing: ImmortalCourtStorageItem[];
  techniques: ImmortalCourtTechnique[];
  artifacts: ImmortalCourtArtifact[];
  decrees: ImmortalCourtDecree[];
}

export const IMMORTAL_COURT_GENRE_ID = 'immortal_court';
export const IMMORTAL_COURT_DISPLAY_NAME = 'Triều Đình Tu Tiên';

const EXPLICIT_IMMORTAL_COURT_RE =
  /triều\s*đình\s*tu\s*tiên|tu\s*tiên\s*triều\s*đình|vận\s*triều\s*tu\s*tiên|tiên\s*triều|đế\s*triều|hoàng\s*triều\s*tu\s*tiên|long\s*mạch\s*(?:quốc\s*vận|triều\s*đình)|khí\s*vận\s*(?:hoàng\s*triều|vương\s*triều|tiên\s*triều|đế\s*triều)|immortal[\s_-]?court/i;

const CULTIVATION_SIGNAL_RE =
  /tu\s*tiên|tu\s*chân|linh\s*căn|đạo\s*cốt|thọ\s*nguyên|linh\s*thạch|pháp\s*bảo|luyện\s*khí|trúc\s*cơ|kim\s*đan|nguyên\s*anh|hóa\s*thần|luyện\s*hư|hợp\s*thể|đại\s*thừa|độ\s*kiếp|tông\s*môn/i;

const IMPERIAL_COURT_SIGNAL_RE =
  /vương\s*triều|hoàng\s*triều|tiên\s*triều|đế\s*triều|triều\s*đình|long\s*mạch|khí\s*vận\s*quốc\s*gia|quốc\s*khố|thánh\s*chỉ|quan\s*hàm|tước\s*vị|quốc\s*sư|bách\s*quan|hoàng\s*thất|hộ\s*quốc\s*đại\s*trận|sắc\s*phong|chấp\s*chính/i;

function clamp(val: number, min = 0, max = 100): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function readStr(rec: Record<string, unknown> | null | undefined, keys: RegExp[]): string {
  if (!rec) return '';
  for (const [k, v] of Object.entries(rec)) {
    if (typeof v !== 'string') continue;
    const trimmed = v.trim();
    if (!trimmed) continue;
    if (keys.some((rx) => rx.test(k))) return trimmed;
  }
  return '';
}

function readNum(rec: Record<string, unknown> | null | undefined, keys: RegExp[]): number | null {
  if (!rec) return null;
  for (const [k, v] of Object.entries(rec)) {
    if (!keys.some((rx) => rx.test(k))) continue;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string') {
      const m = /-?\d+(?:\.\d+)?/.exec(v);
      if (m) {
        const parsed = Number(m[0]);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return null;
}

export function hasImmortalCourtStatData(
  statData: Record<string, unknown> | null | undefined,
): boolean {
  if (!isPlainRecord(statData)) return false;
  if (isPlainRecord(statData.immortalCourt)) return true;

  const signatureKeys = [
    'dynastyName',
    'dynastyTier',
    'courtTier',
    'dragonVeinPercent',
    'dragonVeinName',
    'treasurySpiritStones',
    'sectVsCourtBalance',
  ];

  const checkObj = (obj: Record<string, unknown>): boolean => {
    let hits = 0;
    for (const k of signatureKeys) {
      if (k in obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
        hits += 1;
      }
    }
    return hits >= 2;
  };

  if (checkObj(statData)) return true;
  for (const v of Object.values(statData)) {
    if (isPlainRecord(v) && checkObj(v)) return true;
  }
  return false;
}

/**
 * Detects whether the current session belongs to the "Triều Đình Tu Tiên" mode.
 * Explicitly prioritizes `immortal_court` genre and Immortal Court `statData`
 * so the dedicated ImmortalCourtMvu panel always renders instead of falling back
 * to SillyTavern's generic Dynamic Dossier.
 */
export function isImmortalCourtWorld(
  world?: Partial<WorldInfo> | null,
  player?: Partial<PlayerInfo> | null,
  snapshot?: MvuSnapshot | null,
  turns?: Turn[] | null,
): boolean {
  const rawGenre = String(world?.genre || '').trim().toLowerCase();
  if (rawGenre === 'tycoon_cashback') return false;
  if (rawGenre === IMMORTAL_COURT_GENRE_ID || rawGenre === 'trieu_dinh_tu_tien') {
    return true;
  }
  if (hasImmortalCourtStatData(snapshot?.statData)) {
    return true;
  }
  if (isSillyTavernCardWorld(world)) return false;

  const worldCorpus = [
    world?.name || '',
    (world as { genreLabel?: string } | null | undefined)?.genreLabel || '',
    world?.setting || '',
    world?.rules || '',
    ...(world?.lorebook || []).slice(0, 6).map((e) => `${e.name || ''}\n${e.content || ''}`),
    player?.role || '',
    player?.backstory || '',
    player?.description || '',
  ]
    .join('\n')
    .slice(0, 8000);

  if (EXPLICIT_IMMORTAL_COURT_RE.test(worldCorpus)) {
    return true;
  }
  if (
    CULTIVATION_SIGNAL_RE.test(worldCorpus) &&
    IMPERIAL_COURT_SIGNAL_RE.test(worldCorpus)
  ) {
    return true;
  }

  if (Array.isArray(turns) && turns.length > 0) {
    const sampleProse = turns
      .slice(-2)
      .map((t) => `${t?.user || ''}\n${t?.assistant || ''}`)
      .join('\n')
      .slice(0, 4000);
    if (EXPLICIT_IMMORTAL_COURT_RE.test(sampleProse)) {
      return true;
    }
  }

  return false;
}

/**
 * Strictly classifies NPC gender as `'male'` or `'female'` for Triều Đình Tu Tiên.
 * - Always respects explicit `gender` / `giới tính` first.
 * - Uses role, title, pronouns, and story mentions without defaulting male court figures into female.
 */
export function inferImmortalCourtGender(input: {
  gender?: string | null;
  name?: string | null;
  role?: string | null;
  kind?: string | null;
  affiliation?: string | null;
  note?: string | null;
  storyContext?: string | null;
}): ImmortalCourtGender {
  const explicit = String(input.gender || '')
    .trim()
    .toLocaleLowerCase('vi-VN');
  if (explicit) {
    if (
      /^(?:nam|male|m|man|boy|đàn\s*ông|trai|công\s*tử|hoàng\s*tử|vương\s*gia|thái\s*tử|đạo\s*trưởng)$/i.test(
        explicit,
      ) ||
      (/\b(?:nam|male)\b/i.test(explicit) && !/\b(?:nữ|female)\b/i.test(explicit))
    ) {
      return 'male';
    }
    if (
      /^(?:nữ|nu|female|f|woman|girl|gái|cô\s*gái|tiên\s*tử|công\s*chúa|phi\s*tần|hoàng\s*hậu|nữ\s*đế)$/i.test(
        explicit,
      ) ||
      /\b(?:nữ|nu|female)\b/i.test(explicit)
    ) {
      return 'female';
    }
  }

  const roleText = [
    input.role || '',
    input.kind || '',
    input.affiliation || '',
    input.note || '',
  ]
    .join(' ')
    .toLocaleLowerCase('vi-VN');

  const femaleStrongRe =
    /(?:nữ\s*đế|hoàng\s*hậu|thái\s*hậu|hoàng\s*quý\s*phi|quý\s*phi|thục\s*phi|đức\s*phi|hiền\s*phi|phi\s*tần|tần\s*phi|tiệp\s*dư|tài\s*nhân|công\s*chúa|quận\s*chúa|trưởng\s*công\s*chúa|vương\s*phi|thế\s*tử\s*phi|hậu\s*cung|cung\s*nữ|nữ\s*quan|nữ\s*tướng|tiên\s*tử|thánh\s*nữ|thần\s*nữ|sư\s*tỷ|sư\s*muội|sư\s*mẫu|đạo\s*lữ|tiểu\s*thư|phu\s*nhân|cô\s*nương|nha\s*hoàn|tỳ\s*nữ|nữ\s*tu|nữ\s*nhân|nữ\s*tử|mỹ\s*nhân|kiều\s*nữ|hồng\s*nhan)/i;

  const maleStrongRe =
    /(?:hoàng\s*đế|phụ\s*hoàng|đế\s*quân|thiên\s*tử|thái\s*thượng\s*hoàng|thái\s*tử|hoàng\s*tử|hoàng\s*thúc|thân\s*vương|quận\s*vương|vương\s*gia|thế\s*tử|quốc\s*công|hầu\s*gia|bá\s*tước|tể\s*tướng|thừa\s*tướng|thượng\s*thư|thị\s*lang|ngự\s*sử|đại\s*tướng\s*quân|tướng\s*quân|đô\s*thống|thống\s*lĩnh|quốc\s*sư|thái\s*phó|thái\s*sư|thái\s*úy|thái\s*giám|công\s*công|tổng\s*quản|chưởng\s*môn|tông\s*chủ|lão\s*tổ|trưởng\s*lão|đạo\s*trưởng|chân\s*nhân|tiên\s*tôn|sư\s*huynh|sư\s*đệ|sư\s*phụ|sư\s*tôn|công\s*tử|thiếu\s*gia|lão\s*gia|nam\s*tu|nam\s*tử|nam\s*nhân|bạn\s*cùng\s*phòng\s*nam)/i;

  const hasFemaleRole = femaleStrongRe.test(roleText);
  const hasMaleRole = maleStrongRe.test(roleText);
  if (hasFemaleRole && !hasMaleRole) return 'female';
  if (hasMaleRole && !hasFemaleRole) return 'male';

  // Inspect nearby story mentions around the character name for Vietnamese pronouns
  const cleanName = (input.name || '').trim();
  const contextText = `${input.note || ''}\n${input.storyContext || ''}`;
  if (cleanName && contextText) {
    const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nearRe = new RegExp(`(?:^|[\\s.,;:"“「])${escaped}[\\s\\S]{0,180}`, 'gi');
    let maleScore = 0;
    let femaleScore = 0;
    let match: RegExpExecArray | null;
    while ((match = nearRe.exec(contextText)) !== null) {
      const snippet = match[0].toLocaleLowerCase('vi-VN');
      if (/\b(?:nàng|cô\s*ấy|cô\s*ta|cô\s*nương|bà\s*ta|tiểu\s*thư|công\s*chúa|tiên\s*tử|phi\s*tần)\b/i.test(snippet)) {
        femaleScore += 2;
      }
      if (/\b(?:hắn|y\b|gã|ông\s*ta|ông\s*ấy|anh\s*ta|cậu\s*ta|lão\s*ta|chàng|vương\s*gia|hoàng\s*tử|tướng\s*quân|đại\s*nhân)\b/i.test(snippet)) {
        maleScore += 2;
      }
    }
    if (femaleScore > maleScore) return 'female';
    if (maleScore > femaleScore) return 'male';
  }

  // Fallback on explicit pronoun signals inside note alone
  if (/\b(?:nàng|cô\s*ấy|cô\s*ta|bà\s*ta)\b/i.test(roleText)) return 'female';
  if (/\b(?:hắn|gã|ông\s*ta|anh\s*ta|cậu\s*ta|lão\s*ta|chàng)\b/i.test(roleText)) {
    return 'male';
  }

  // Name-based hint (only strong feminine given/middle names; never default ambiguous names to female)
  if (cleanName) {
    const nameLower = cleanName.toLocaleLowerCase('vi-VN');
    if (
      /\b(?:thị|nguyệt|tuyết|nhi|dao|tiên|ly|my|mi|lan|hương|mai|cúc|trúc|oanh|yến|yên|dung|nhung|trinh|ngà|ngọc\s*nhi|băng\s*tâm|thanh\s*liên|tử\s*vi|nhược|mộng|linh\s*nhi|uyển|khuê|diễm|tố|quỳnh|tâm\s*như|hồng\s*lăng)\b/i.test(
        nameLower,
      ) &&
      !/\b(?:long|hổ|bá|hùng|cường|dũng|kiệt|phong|lôi|chấn|quân|triệu|hạo|hàn|mặc|vũ|thiên|huyền|chí|đức|minh|khải|tuấn|kiên|công|vương|đế|hoàng|tử)\b/i.test(
        nameLower,
      )
    ) {
      return 'female';
    }
  }

  // Default to male when unspecified so male officials/generals/cultivators are never misclassified as female
  return 'male';
}

const TIER_LADDER_NOISE_RE =
  /vương\s*triều\s*[→\-–>to]+\s*hoàng\s*triều(?:\s*[→\-–>to]+\s*tiên\s*triều)?(?:\s*[→\-–>to]+\s*đế\s*triều)?(?:\s*\/\s*thánh\s*triều)?/gi;

/**
 * Detects an explicit dynasty tier from a clean short text (e.g. dynastyName,
 * worldName, or "Quốc độ: ..." label) without falsely matching progression ladders
 * like "Vương Triều → Hoàng Triều → Tiên Triều → Đế Triều".
 * Returns `null` if no tier keyword is explicitly present.
 */
export function detectExplicitDynastyTier(
  text: string | null | undefined,
): ImmortalCourtDynastyTier | null {
  if (!text) return null;
  const cleaned = text.replace(TIER_LADDER_NOISE_RE, ' ').trim();
  if (!cleaned) return null;

  // 1. Highest priority: explicit parenthesized tag like "(Hoàng Triều)" or "(Vương Triều)"
  const parenMatch =
    /\(\s*(Đế\s*Triều|Thánh\s*Triều|Tiên\s*Triều|Hoàng\s*Triều|Vương\s*Triều)\s*\)/i.exec(
      cleaned,
    );
  if (parenMatch?.[1]) {
    const tag = parenMatch[1];
    if (/đế\s*triều|thánh\s*triều/i.test(tag)) return 'Đế Triều';
    if (/tiên\s*triều/i.test(tag)) return 'Tiên Triều';
    if (/hoàng\s*triều/i.test(tag)) return 'Hoàng Triều';
    if (/vương\s*triều/i.test(tag)) return 'Vương Triều';
  }

  // 2. Priority match on explicit tier keyword
  if (/đế\s*triều|thánh\s*triều/i.test(cleaned)) return 'Đế Triều';
  if (/tiên\s*triều/i.test(cleaned)) return 'Tiên Triều';
  if (/hoàng\s*triều/i.test(cleaned)) return 'Hoàng Triều';
  if (/vương\s*triều/i.test(cleaned)) return 'Vương Triều';
  return null;
}

export function inferDynastyTier(text: string): ImmortalCourtDynastyTier {
  return detectExplicitDynastyTier(text) || 'Vương Triều';
}

function getImmortalCourtStatRecord(
  statData: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!isPlainRecord(statData)) return null;
  if (isPlainRecord(statData.immortalCourt)) {
    return statData.immortalCourt;
  }
  if (hasImmortalCourtStatData(statData)) {
    return statData;
  }
  return null;
}

function inferDynastyName(
  world?: Partial<WorldInfo> | null,
  snapshot?: MvuSnapshot | null,
  corpus = '',
): string {
  const fromStat = readStr(getImmortalCourtStatRecord(snapshot?.statData), [
    /dynastyName|quocDo|triều\s*đại|quốc\s*độ/i,
  ]);
  if (fromStat) return fromStat;

  const labeled = extractLabeledField(`${world?.name || ''}\n${corpus}`, [
    /quốc\s*độ(?:\s*\/\s*triều\s*đại)?\s*[:：]\s*([^\n;]+)/i,
  ]);
  if (labeled) {
    return labeled.replace(/\s*\((?:Vương|Hoàng|Tiên|Đế|Thánh)\s+Triều\)\s*$/i, '').trim();
  }

  const regexMatch =
    /\b(Đại\s+[A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][\p{L}]{1,14}(?:\s+(?:Vương|Hoàng|Tiên|Đế|Thánh)\s+Triều)?)/u.exec(
      `${world?.name || ''}\n${world?.setting || ''}\n${corpus}`,
    );
  if (regexMatch?.[1]) return regexMatch[1].trim();

  if (world?.name?.trim()) {
    return world.name
      .trim()
      .replace(/\s*[—–-]\s*Triều\s*Đình\s*Tu\s*Tiên\s*$/i, '')
      .trim();
  }
  return 'Đại Chu Tiên Triều';
}

const NEXT_INLINE_LABEL_RE =
  /\s*(?:[·|•]\s*)(?:Quốc\s*độ|Triều\s*đại|Xuất\s*thân|Thân\s*thế|Quan\s*hàm|Tước\s*vị|Chức\s*vụ|Sắc\s*phong|Cảnh\s*giới|Tu\s*vi|Linh\s*căn|Đạo\s*cốt|Thể\s*chất|Thọ\s*nguyên|Tình\s*cảnh|Long\s*mạch|Quốc\s*khố|Quân\s*đoàn|Hộ\s*quốc\s*đại\s*trận)\s*[:：]/i;

const MARKDOWN_HEADING_NOISE_RE =
  /^#+\s*|^(?:CƠ\s*CHẾ|PHÂN\s*CẤP|HỆ\s*THỐNG|QUY\s*TẮC|CƠ\s*CẤU|CỤC\s*DIỆN|HỒ\s*SƠ\s*KHỞI\s*ĐIỂM)\b/i;

function hasUnbalancedParens(text: string): boolean {
  let depth = 0;
  for (const ch of text) {
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth < 0) return true;
    }
  }
  return depth !== 0;
}

function cleanExtractedValue(raw: string): string {
  let cleaned = raw
    .replace(/[\[\]【】*`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const nextLabelIdx = cleaned.search(NEXT_INLINE_LABEL_RE);
  if (nextLabelIdx >= 0) {
    cleaned = cleaned.slice(0, nextLabelIdx).trim();
  }
  cleaned = cleaned.replace(/[·|,;:\s]+$/g, '').trim();
  // Strip stray leading/trailing unmatched parentheses
  while (cleaned.endsWith(')') && (cleaned.match(/\(/g)?.length || 0) < (cleaned.match(/\)/g)?.length || 0)) {
    cleaned = cleaned.slice(0, -1).trim();
  }
  while (cleaned.startsWith('(') && (cleaned.match(/\(/g)?.length || 0) > (cleaned.match(/\)/g)?.length || 0)) {
    cleaned = cleaned.slice(1).trim();
  }
  return cleaned;
}

function isPollutedFieldValue(val: string | undefined, kind: 'realm' | 'spiritRoot' | 'legions' | 'treasury'): boolean {
  if (!val || !val.trim()) return true;
  const t = val.trim();
  if (MARKDOWN_HEADING_NOISE_RE.test(t) || t.includes('###')) return true;
  if (kind === 'spiritRoot' && hasUnbalancedParens(t)) return true;
  if (kind === 'realm') {
    if (hasUnbalancedParens(t)) return true;
    if (/trấn\s*quốc|tọa\s*trấn|bách\s*quan|quốc\s*độ/i.test(t)) return true;
  }
  if (kind === 'legions') {
    if (/cơ\s*chế\s*khí\s*vận|lấy\s*hoàng\s*thành|che\s*chở\s*kinh\s*thành/i.test(t)) return true;
  }
  if (kind === 'treasury') {
    // Reject bare small numbers like "54" (sectVsCourtBalance leak)
    if (/^\d{1,3}$/.test(t)) return true;
  }
  return false;
}

function extractLabeledField(corpus: string, patterns: RegExp[], maxLen = 96): string {
  for (const rx of patterns) {
    const m = rx.exec(corpus);
    if (m?.[1]) {
      const cleaned = cleanExtractedValue(m[1]);
      if (
        cleaned &&
        cleaned.length <= maxLen &&
        !MARKDOWN_HEADING_NOISE_RE.test(cleaned) &&
        !cleaned.includes('###')
      ) {
        return cleaned;
      }
    }
  }
  return '';
}

function inferFactionRoleTag(roleText: string, affiliation: string): string {
  const combined = `${roleText} ${affiliation}`.toLocaleLowerCase('vi-VN');
  if (/hoàng\s*đế|hoàng\s*thất|thái\s*tử|hoàng\s*tử|công\s*chúa|vương\s*gia|thân\s*vương|hoàng\s*tộc/i.test(combined)) {
    return 'Hoàng thất';
  }
  if (/hậu\s*cung|hoàng\s*hậu|thái\s*hậu|quý\s*phi|phi\s*tần|cung\s*nữ/i.test(combined)) {
    return 'Hậu cung';
  }
  if (/quốc\s*sư|khâm\s*thiên\s*giám|tế\s*tửu|hộ\s*quốc\s*pháp\s*sư/i.test(combined)) {
    return 'Quốc sư';
  }
  if (/tông\s*môn|tiên\s*môn|thánh\s*địa|chưởng\s*môn|trưởng\s*lão|đạo\s*tông|kiếm\s*tông|ma\s*tông|tán\s*tu/i.test(combined)) {
    return 'Tông môn';
  }
  if (/tướng\s*quân|quân\s*đoàn|cấm\s*vệ|trấn\s*biên|đô\s*thống|hộ\s*quốc\s*quân/i.test(combined)) {
    return 'Quân đội';
  }
  if (/thừa\s*tướng|thượng\s*thư|thị\s*lang|ngự\s*sử|quan|bách\s*quan|triều\s*thần|nội\s*các|lục\s*bộ/i.test(combined)) {
    return 'Bách quan';
  }
  if (/thế\s*gia|gia\s*tộc|công\s*phủ|hầu\s*phủ/i.test(combined)) {
    return 'Thế gia';
  }
  return roleText.trim() || 'Triều dã';
}

function mapSnapshotRelationsToCourt(
  snapshot: MvuSnapshot | null | undefined,
  companionNpcs?: CompanionNpc[],
  characterStates?: CharacterStateSnapshot[],
  storyContext = '',
  existingRelations: ImmortalCourtRelation[] = [],
): ImmortalCourtRelation[] {
  const byKey = new Map<string, ImmortalCourtRelation>();

  const upsert = (rel: ImmortalCourtRelation) => {
    const key = rel.name.trim().toLocaleLowerCase('vi-VN');
    if (!key) return;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, rel);
      return;
    }
    byKey.set(key, {
      ...prev,
      ...rel,
      gender: rel.gender || prev.gender,
      factionRole: rel.factionRole || prev.factionRole,
      affiliation: rel.affiliation || prev.affiliation,
      realm: rel.realm || prev.realm,
      note: rel.note || prev.note,
    });
  };

  for (const item of existingRelations) {
    upsert(item);
  }

  for (const npc of companionNpcs || []) {
    if (!npc?.name?.trim()) continue;
    const roleText = npc.role || '';
    const noteText = [npc.personality, npc.appearance, npc.desc]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 160);
    const npcRec = npc as unknown as Record<string, unknown>;
    const explicitNpcGender = readStr(npcRec, [
      /^(gender|sex|gioi[\s_-]?tinh|giới[\s_-]?tính)$/i,
    ]);
    const gender = inferImmortalCourtGender({
      gender: explicitNpcGender,
      name: npc.name,
      role: roleText,
      note: noteText,
      storyContext,
    });
    upsert({
      name: npc.name.trim(),
      gender,
      factionRole: inferFactionRoleTag(roleText, ''),
      affiliation: roleText.trim() || 'Triều dã',
      trust: 50,
      affinity: 50,
      stance: 'Trung lập',
      note: noteText || undefined,
    });
  }

  for (const cs of characterStates || []) {
    if (!cs?.name?.trim() || cs.isMc) continue;
    const prev = byKey.get(cs.name.trim().toLocaleLowerCase('vi-VN'));
    const gender = inferImmortalCourtGender({
      gender: prev?.gender,
      name: cs.name,
      role: prev?.factionRole,
      note: `${cs.status || ''} ${cs.mood || ''} ${cs.location || ''}`,
      storyContext,
    });
    upsert({
      name: cs.name.trim(),
      gender,
      factionRole: prev?.factionRole || inferFactionRoleTag(cs.status || '', cs.location || ''),
      affiliation: prev?.affiliation || cs.location?.trim() || 'Triều dã',
      trust: prev?.trust ?? 52,
      affinity: prev?.affinity ?? 52,
      stance: cs.mood?.trim() || prev?.stance || 'Trung lập',
      note: [cs.status, cs.location].filter(Boolean).join(' · ') || prev?.note,
    });
  }

  for (const r of snapshot?.relations || []) {
    if (!r?.name?.trim() || r.isDeceased) continue;
    const key = r.name.trim().toLocaleLowerCase('vi-VN');
    const prev = byKey.get(key);
    const rawRec = r as unknown as Record<string, unknown>;
    const explicitGender = readStr(rawRec, [/^(gender|sex|gioi[\s_-]?tinh|giới[\s_-]?tính)$/i]);
    const affRaw = parseMvuAffinity(r.affinity) ?? 0;
    const affPct = clamp(Math.round((affRaw + 100) / 2), 0, 100);
    const trustPct = clamp(
      prev ? Math.round((prev.trust + affPct) / 2) : affPct,
      0,
      100,
    );
    const gender = inferImmortalCourtGender({
      gender: explicitGender || prev?.gender,
      name: r.name,
      role: r.kind,
      affiliation: r.faction,
      note: `${r.attitude || ''} ${r.statusNote || ''}`,
      storyContext,
    });
    const realmMatch =
      /(Luyện\s*Khí|Trúc\s*Cơ|Kim\s*Đan|Nguyên\s*Anh|Hóa\s*Thần|Luyện\s*Hư|Hợp\s*Thể|Đại\s*Thừa|Độ\s*Kiếp|Tán\s*Tiên|Chân\s*Tiên)[^,.;)·\n]{0,16}/i.exec(
        `${r.realm || ''} ${r.statusNote || ''} ${r.kind || ''}`,
      );
    upsert({
      name: r.name.trim(),
      gender,
      factionRole: inferFactionRoleTag(r.kind || '', r.faction || ''),
      affiliation: (r.faction || r.kind || prev?.affiliation || 'Triều dã').trim(),
      realm: r.realm?.trim() || realmMatch?.[0]?.trim() || prev?.realm,
      trust: trustPct,
      affinity: affPct,
      stance: (r.attitude || prev?.stance || 'Trung lập').trim(),
      note: (r.statusNote || prev?.note || '').trim() || undefined,
    });
  }

  return Array.from(byKey.values());
}

const ROYAL_ORIGIN_RE =
  /hoàng\s*tử|thái\s*tử|thế\s*tử|công\s*chúa|quận\s*chúa|hoàng\s*nữ|vương\s*tử|hoàng\s*thất|hoàng\s*tộc|lãnh\s*cung|vương\s*phủ|đế\s*tử/i;

export function isImmortalCourtRoyalOrigin(text: string): boolean {
  return ROYAL_ORIGIN_RE.test(text || '');
}

function inferRoyalClanSurname(params: {
  mcName: string;
  dynastyName: string;
  origin: string;
  officialRank: string;
}): string {
  const isDirectImperialLine =
    /hoàng\s*tử|thái\s*tử|công\s*chúa|hoàng\s*nữ|đế\s*tử/i.test(
      `${params.origin} ${params.officialRank}`,
    );

  // If MC is directly a prince/princess with a clean classical surname, blood relatives share that surname
  const cleanMc = (params.mcName || '').trim();
  if (isDirectImperialLine && cleanMc && !/^chưa\s*định\s*danh$/i.test(cleanMc)) {
    const tokens = cleanMc.split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      const compoundSurnames = new Set([
        'mộ dung',
        'âu dương',
        'gia cát',
        'tư mã',
        'đông phương',
        'nam cung',
        'thượng quan',
        'hoàng phủ',
        'độc cô',
        'hạ hầu',
      ]);
      const firstTwo = `${tokens[0]} ${tokens[1]}`.toLocaleLowerCase('vi-VN');
      if (tokens.length >= 3 && compoundSurnames.has(firstTwo)) {
        return `${tokens[0]} ${tokens[1]}`;
      }
      if (/^[\p{L}]{2,8}$/u.test(tokens[0])) {
        return tokens[0];
      }
    }
  }

  // Otherwise derive a dignified royal surname from dynasty name
  const dyn = (params.dynastyName || '').trim();
  const daiMatch = /\bĐại\s+([\p{L}]{2,10})\b/u.exec(dyn);
  if (daiMatch?.[1]) {
    const dynKey = daiMatch[1].trim();
    if (/^thương$/i.test(dynKey)) return 'Thương';
    if (/^chu$/i.test(dynKey)) return 'Cơ';
    if (/^tần$/i.test(dynKey)) return 'Doanh';
    if (/^dận$/i.test(dynKey)) return 'Dận';
    if (/^hán$/i.test(dynKey)) return 'Lưu';
    if (/^đường$/i.test(dynKey)) return 'Lý';
    if (/^minh$/i.test(dynKey)) return 'Chu';
    return dynKey;
  }

  if (/thái\s*huyền/i.test(dyn)) return 'Huyền';
  if (/vô\s*thượng/i.test(dyn)) return 'Cơ';
  return 'Thương';
}

function extractUserLorebookRoyalName(
  userLorebook: WorldLorebookEntry[],
  rolePatterns: RegExp[],
  mcNameLower: string,
): { name: string; note?: string; realm?: string } | null {
  for (const entry of userLorebook) {
    const title = (entry.name || '').trim();
    const content = (entry.content || '').trim();
    const full = `${title}\n${content}`;
    if (!rolePatterns.some((rx) => rx.test(full))) continue;

    // 1. Check explicit labeled pattern inside content: "Hoàng Hậu: Tô Thanh Loan" or "Phụ Hoàng — Cơ Uyên"
    for (const rx of rolePatterns) {
      const namedRx = new RegExp(
        `${rx.source}[^:\\n—–-]{0,18}[:：—–-]\\s*([A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][\\p{L}]+(?:\\s+[A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][\\p{L}]+){1,3})`,
        'u',
      );
      const m = namedRx.exec(full);
      if (m?.[1]) {
        const candidate = m[1].trim();
        if (
          candidate.toLocaleLowerCase('vi-VN') !== mcNameLower &&
          !/^(?:Hoàng|Thái|Quý|Thân|Đại|Nhị|Tam|Lục|Tiên|Đế|Vương)\s+(?:Hậu|Phi|Tử|Vương|Triều|Đế|Quân)$/i.test(
            candidate,
          )
        ) {
          const realmMatch =
            /(Luyện\s*Khí|Trúc\s*Cơ|Kim\s*Đan|Nguyên\s*Anh|Hóa\s*Thần|Luyện\s*Hư|Hợp\s*Thể|Đại\s*Thừa|Độ\s*Kiếp|Chân\s*Tiên)[^,.;)\n]{0,18}/i.exec(
              content,
            );
          return {
            name: candidate,
            realm: realmMatch?.[0]?.trim(),
            note: content.split(/\n/)[0]?.slice(0, 140).trim() || undefined,
          };
        }
      }
    }

    // 2. Check if entry title itself starts with a proper name before a separator: "Tô Thanh Loan (Hoàng Hậu)"
    const titleNameMatch =
      /^([A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][\p{L}]+(?:\s+[A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][\p{L}]+){1,3})\s*(?:[—–\-:(·|])/u.exec(
        title,
      );
    if (titleNameMatch?.[1]) {
      const candidate = titleNameMatch[1].trim();
      if (candidate.toLocaleLowerCase('vi-VN') !== mcNameLower) {
        const realmMatch =
          /(Luyện\s*Khí|Trúc\s*Cơ|Kim\s*Đan|Nguyên\s*Anh|Hóa\s*Thần|Luyện\s*Hư|Hợp\s*Thể|Đại\s*Thừa|Độ\s*Kiếp|Chân\s*Tiên)[^,.;)\n]{0,18}/i.exec(
            content,
          );
        return {
          name: candidate,
          realm: realmMatch?.[0]?.trim(),
          note: content.split(/\n/)[0]?.slice(0, 140).trim() || undefined,
        };
      }
    }
  }
  return null;
}

function getRoyalTierRealms(tier: ImmortalCourtDynastyTier): {
  emperor: string;
  empress: string;
  consort: string;
  imperialUncle: string;
  crownPrince: string;
  martialPrince: string;
  treasuryPrince: string;
  swordPrincess: string;
  alchemyPrincess: string;
} {
  switch (tier) {
    case 'Vương Triều':
      return {
        emperor: 'Nguyên Anh Hậu Kỳ',
        empress: 'Kim Đan Đỉnh Phong',
        consort: 'Kim Đan Trung Kỳ',
        imperialUncle: 'Nguyên Anh Sơ Kỳ',
        crownPrince: 'Kim Đan Sơ Kỳ',
        martialPrince: 'Trúc Cơ Hậu Kỳ',
        treasuryPrince: 'Trúc Cơ Trung Kỳ',
        swordPrincess: 'Trúc Cơ Hậu Kỳ',
        alchemyPrincess: 'Trúc Cơ Sơ Kỳ',
      };
    case 'Tiên Triều':
      return {
        emperor: 'Đại Thừa Sơ Kỳ',
        empress: 'Hợp Thể Trung Kỳ',
        consort: 'Luyện Hư Hậu Kỳ',
        imperialUncle: 'Hợp Thể Đỉnh Phong',
        crownPrince: 'Nguyên Anh Đỉnh Phong',
        martialPrince: 'Nguyên Anh Trung Kỳ',
        treasuryPrince: 'Nguyên Anh Sơ Kỳ',
        swordPrincess: 'Nguyên Anh Trung Kỳ',
        alchemyPrincess: 'Kim Đan Đỉnh Phong',
      };
    case 'Đế Triều':
      return {
        emperor: 'Độ Kiếp Đỉnh Phong',
        empress: 'Đại Thừa Trung Kỳ',
        consort: 'Hợp Thể Hậu Kỳ',
        imperialUncle: 'Đại Thừa Hậu Kỳ',
        crownPrince: 'Hóa Thần Đỉnh Phong',
        martialPrince: 'Hóa Thần Trung Kỳ',
        treasuryPrince: 'Hóa Thần Sơ Kỳ',
        swordPrincess: 'Hóa Thần Trung Kỳ',
        alchemyPrincess: 'Nguyên Anh Đỉnh Phong',
      };
    case 'Hoàng Triều':
    default:
      return {
        emperor: 'Luyện Hư Sơ Kỳ',
        empress: 'Hóa Thần Sơ Kỳ',
        consort: 'Nguyên Anh Hậu Kỳ',
        imperialUncle: 'Hóa Thần Trung Kỳ',
        crownPrince: 'Kim Đan Hậu Kỳ',
        martialPrince: 'Kim Đan Trung Kỳ',
        treasuryPrince: 'Kim Đan Sơ Kỳ',
        swordPrincess: 'Kim Đan Trung Kỳ',
        alchemyPrincess: 'Trúc Cơ Đỉnh Phong',
      };
  }
}

function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

function generateFreshRoyalSeed(): number {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      if (buf[0] > 0) return buf[0];
    }
  } catch {
    // Fallback to Math.random + timestamp below
  }
  const mixed =
    ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return mixed || 0x9e3779b9;
}

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Kho họ, tên đệm & tên cổ phong đa dạng — chia riêng Nam / Nữ đúng khí chất Hoàng Triều / Tiên Triều / Đế Triều
const ROYAL_CONSORT_SURNAMES: readonly string[] = [
  'Tạ',
  'Tô',
  'Thẩm',
  'Cố',
  'Liễu',
  'Mộ Dung',
  'Thượng Quan',
  'Nam Cung',
  'Bạch',
  'Ninh',
  'Lục',
  'Vệ',
  'Khương',
  'Đỗ',
  'Nghiêm',
  'Hạ',
  'Trịnh',
  'Ôn',
  'Diệp',
  'Sở',
  'Tề',
  'Bùi',
  'Lăng',
  'Yến',
  'Kỷ',
  'Vân',
];

const ROYAL_FEMALE_EMPRESS_MIDDLES: readonly string[] = [
  'Thanh',
  'Minh',
  'Thục',
  'Chiêu',
  'Tố',
  'Nghi',
  'Đoan',
  'Tĩnh',
  'Cẩm',
  'Huyền',
  'Quỳnh',
  'Ngọc',
  'Thư',
  'Triệu',
  'Vân',
  'Linh',
];

const ROYAL_FEMALE_EMPRESS_GIVENS: readonly string[] = [
  'Lan',
  'Nghi',
  'Hòa',
  'Nguyệt',
  'Sương',
  'Huyên',
  'Ninh',
  'Tâm',
  'Châu',
  'Linh',
  'Anh',
  'Cầm',
  'Vân',
  'Hạ',
  'Du',
  'Trúc',
];

const ROYAL_FEMALE_PRINCESS_MIDDLES: readonly string[] = [
  'Tĩnh',
  'Vân',
  'Nhược',
  'Uyển',
  'Hàm',
  'Lạc',
  'Yên',
  'Bích',
  'Tử',
  'Quỳnh',
  'Khuê',
  'Ngọc',
  'Thanh',
  'Mỹ',
  'Linh',
  'Chiêu',
];

const ROYAL_FEMALE_PRINCESS_GIVENS: readonly string[] = [
  'Dao',
  'Hy',
  'Liên',
  'Tịch',
  'Vũ',
  'Hân',
  'Vi',
  'Yến',
  'Băng',
  'Lộ',
  'Sương',
  'Cầm',
  'Nhiễm',
  'Trúc',
  'Huyền',
  'Châu',
];

const ROYAL_CONSORT_TITLES: readonly string[] = [
  'Thục Quý Phi',
  'Đức Quý Phi',
  'Hiền Quý Phi',
  'Chiêu Quý Phi',
  'Thần Quý Phi',
  'Duệ Quý Phi',
  'Lệ Quý Phi',
  'Hoa Quý Phi',
];

const ROYAL_PRINCESS_TITLES: readonly string[] = [
  'Trường Ninh Công Chúa',
  'Vĩnh An Công Chúa',
  'Chiêu Hoa Công Chúa',
  'Tĩnh Hòa Công Chúa',
  'Thanh Lạc Công Chúa',
  'Quỳnh Hoa Công Chúa',
  'Phượng Nghi Công Chúa',
  'Ngọc Dương Công Chúa',
  'Linh Khê Công Chúa',
  'Thiên Hoa Công Chúa',
  'Cẩm Sắt Công Chúa',
  'Minh Lộ Công Chúa',
];

const ROYAL_MALE_EMPEROR_MIDDLES: readonly string[] = [
  'Huyền',
  'Thiên',
  'Thái',
  'Hoằng',
  'Quang',
  'Nguyên',
  'Khải',
  'Vĩnh',
  'Hạo',
  'Sùng',
  'Kính',
  'Chí',
  'Thừa',
  'Minh',
  'Cửu',
  'Túc',
];

const ROYAL_MALE_EMPEROR_GIVENS: readonly string[] = [
  'Cơ',
  'Uyên',
  'Tiêu',
  'Trạch',
  'Càn',
  'Cương',
  'Tông',
  'Dục',
  'Hằng',
  'Ngự',
  'Quân',
  'Liệt',
  'Định',
  'Chấn',
  'Thần',
  'Hành',
];

const ROYAL_MALE_PRINCE_MIDDLES: readonly string[] = [
  'Cảnh',
  'Thừa',
  'Mặc',
  'Minh',
  'Yến',
  'Trọng',
  'Lăng',
  'Văn',
  'Hàn',
  'Tử',
  'Tuyên',
  'Thiệu',
  'Dực',
  'Hoài',
  'Kỳ',
  'Cẩm',
  'Hạc',
  'Sở',
];

const ROYAL_MALE_PRINCE_GIVENS: readonly string[] = [
  'Duật',
  'Uyên',
  'Hành',
  'Hiên',
  'Kỳ',
  'Trần',
  'Phong',
  'Triệt',
  'Lâm',
  'Viễn',
  'Tư',
  'Kiệt',
  'Dương',
  'Chu',
  'Nghĩa',
  'Khiêm',
  'Tắc',
  'Hạo',
];

const ROYAL_MALE_UNCLE_MIDDLES: readonly string[] = [
  'Trấn',
  'Định',
  'Tĩnh',
  'Uy',
  'Kính',
  'Bình',
  'Hùng',
  'Trường',
  'Quảng',
  'Túc',
  'Trung',
  'Chấn',
];

const ROYAL_MALE_UNCLE_GIVENS: readonly string[] = [
  'Nhạc',
  'Sơn',
  'Hải',
  'Biên',
  'Cương',
  'Vũ',
  'Liệt',
  'Vân',
  'Thạch',
  'Kiên',
  'Phong',
  'Hùng',
];

const ROYAL_UNCLE_TITLES: readonly string[] = [
  'Trấn Quốc Thân Vương',
  'Bình Tây Thân Vương',
  'An Bắc Thân Vương',
  'Định Viễn Thân Vương',
  'Tĩnh Hải Thân Vương',
  'Hộ Quốc Thân Vương',
];

function pickRandomFrom<T>(list: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[Math.max(0, idx)];
}

function generateUniqueAncientName(params: {
  surname: string;
  middles: readonly string[];
  givens: readonly string[];
  rng: () => number;
  usedFullNames: Set<string>;
  usedGivenChars: Set<string>;
}): string {
  const { surname, middles, givens, rng, usedFullNames, usedGivenChars } = params;
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const mid = pickRandomFrom(middles, rng);
    const giv = pickRandomFrom(givens, rng);
    if (mid === giv) continue;
    const full = `${surname} ${mid} ${giv}`;
    const fullKey = full.toLocaleLowerCase('vi-VN');
    const givKey = giv.toLocaleLowerCase('vi-VN');
    if (usedFullNames.has(fullKey)) continue;
    if (attempt < 28 && usedGivenChars.has(givKey)) continue;
    usedFullNames.add(fullKey);
    usedGivenChars.add(givKey);
    return full;
  }
  const fallback = `${surname} ${pickRandomFrom(middles, rng)} ${pickRandomFrom(givens, rng)}`;
  usedFullNames.add(fallback.toLocaleLowerCase('vi-VN'));
  return fallback;
}

function buildSeededRoyalFamilyRelations(params: {
  mcName: string;
  dynastyName: string;
  dynastyTier: ImmortalCourtDynastyTier;
  origin: string;
  officialRank: string;
  lorebook?: WorldLorebookEntry[];
  existingRelations: ImmortalCourtRelation[];
  seed: number;
}): ImmortalCourtRelation[] {
  const {
    mcName,
    dynastyName,
    dynastyTier,
    origin,
    officialRank,
    lorebook = [],
    existingRelations,
    seed,
  } = params;

  const rng = createSeededRng(seed);
  const mcNameLower = mcName.trim().toLocaleLowerCase('vi-VN');
  const rankCorpus = `${origin} ${officialRank}`.toLocaleLowerCase('vi-VN');
  const isMcDisfavored = /thất\s*sủng|lãnh\s*cung|giáng\s*biên/i.test(rankCorpus);
  const isMcCrownPrince = /thái\s*tử|đại\s*hoàng\s*tử/i.test(rankCorpus);
  const isMcDukeHeir = /thế\s*tử|vương\s*phủ/i.test(rankCorpus);

  const userLorebook = lorebook.filter(
    (entry) =>
      entry &&
      entry.enabled !== false &&
      !entry.id.startsWith('ark_immortal_court_builtin_') &&
      !entry.id.startsWith('ark_tutien_builtin_'),
  );

  const surname = inferRoyalClanSurname({
    mcName,
    dynastyName,
    origin,
    officialRank,
  });
  const realms = getRoyalTierRealms(dynastyTier);

  const usedFullNames = new Set<string>(
    existingRelations.map((rel) => rel.name.trim().toLocaleLowerCase('vi-VN')),
  );
  if (mcNameLower) usedFullNames.add(mcNameLower);
  const usedGivenChars = new Set<string>();
  const usedConsortSurnames = new Set<string>([
    surname.toLocaleLowerCase('vi-VN'),
  ]);

  const pickDistinctConsortSurname = (): string => {
    for (let i = 0; i < 24; i += 1) {
      const candidate = pickRandomFrom(ROYAL_CONSORT_SURNAMES, rng);
      const key = candidate.toLocaleLowerCase('vi-VN');
      if (!usedConsortSurnames.has(key)) {
        usedConsortSurnames.add(key);
        return candidate;
      }
    }
    return pickRandomFrom(ROYAL_CONSORT_SURNAMES, rng);
  };

  const usedPrincessTitles = new Set<string>();
  const pickDistinctPrincessTitle = (): string => {
    for (let i = 0; i < 20; i += 1) {
      const candidate = pickRandomFrom(ROYAL_PRINCESS_TITLES, rng);
      if (!usedPrincessTitles.has(candidate)) {
        usedPrincessTitles.add(candidate);
        return candidate;
      }
    }
    return pickRandomFrom(ROYAL_PRINCESS_TITLES, rng);
  };

  const empressSurname = pickDistinctConsortSurname();
  const consortSurname = pickDistinctConsortSurname();
  const consortTitle = pickRandomFrom(ROYAL_CONSORT_TITLES, rng);
  const uncleTitle = pickRandomFrom(ROYAL_UNCLE_TITLES, rng);
  const swordPrincessTitle = pickDistinctPrincessTitle();
  const alchemyPrincessTitle = pickDistinctPrincessTitle();

  const hasExistingRole = (roleRx: RegExp): boolean =>
    existingRelations.some((rel) =>
      roleRx.test(`${rel.name} ${rel.factionRole} ${rel.affiliation} ${rel.note || ''}`),
    );

  const makeEntry = (cfg: {
    slotRoleRx: RegExp;
    lorebookRolePatterns: RegExp[];
    generateName: () => string;
    gender: ImmortalCourtGender;
    factionRole: string;
    affiliation: string;
    realm: string;
    trust: number;
    affinity: number;
    stance: string;
    note: string;
  }): ImmortalCourtRelation | null => {
    if (hasExistingRole(cfg.slotRoleRx)) return null;
    const fromLore = extractUserLorebookRoyalName(
      userLorebook,
      cfg.lorebookRolePatterns,
      mcNameLower,
    );
    const chosenName = fromLore?.name || cfg.generateName();
    const chosenKey = chosenName.toLocaleLowerCase('vi-VN');
    if (chosenKey === mcNameLower) return null;
    if (
      existingRelations.some(
        (rel) => rel.name.trim().toLocaleLowerCase('vi-VN') === chosenKey,
      )
    ) {
      return null;
    }
    usedFullNames.add(chosenKey);
    return {
      name: chosenName,
      gender: cfg.gender,
      factionRole: cfg.factionRole,
      affiliation: cfg.affiliation,
      realm: fromLore?.realm || cfg.realm,
      trust: cfg.trust,
      affinity: cfg.affinity,
      stance: cfg.stance,
      note: fromLore?.note || cfg.note,
    };
  };

  const candidates: Array<ImmortalCourtRelation | null> = [
    // --- PHÍA NAM (Triều đường & Hoàng tộc) ---
    makeEntry({
      slotRoleRx: /phụ\s*hoàng|đế\s*quân|hoàng\s*đế|thiên\s*tử|quốc\s*chủ/i,
      lorebookRolePatterns: [/phụ\s*hoàng/i, /đế\s*quân/i, /hoàng\s*đế/i],
      generateName: () =>
        generateUniqueAncientName({
          surname,
          middles: ROYAL_MALE_EMPEROR_MIDDLES,
          givens: ROYAL_MALE_EMPEROR_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'male',
      factionRole: 'Hoàng thất',
      affiliation: isMcDukeHeir
        ? 'Hoàng Thất · Đương Triều Đế Quân'
        : 'Hoàng Thất · Phụ Hoàng / Đế Quân',
      realm: realms.emperor,
      trust: isMcDisfavored ? 44 : 58,
      affinity: isMcDisfavored ? 46 : 60,
      stance: 'Uy nghiêm · Trọng thực lực & khí vận',
      note: 'Đỉnh cấp cường giả tọa trấn Long Mạch và Hộ Quốc Đại Trận, quanh năm ít lộ diện; đánh giá con cái bằng tu vi, bản lĩnh và khí vận thực tế.',
    }),
    !isMcCrownPrince
      ? makeEntry({
          slotRoleRx: /thái\s*tử|đại\s*hoàng\s*tử|đông\s*cung/i,
          lorebookRolePatterns: [/thái\s*tử/i, /đại\s*hoàng\s*tử/i],
          generateName: () =>
            generateUniqueAncientName({
              surname,
              middles: ROYAL_MALE_PRINCE_MIDDLES,
              givens: ROYAL_MALE_PRINCE_GIVENS,
              rng,
              usedFullNames,
              usedGivenChars,
            }),
          gender: 'male',
          factionRole: 'Hoàng thất',
          affiliation: 'Đông Cung · Thái Tử (Lộ tuyến Triều Chính & Tu Luyện)',
          realm: realms.crownPrince,
          trust: isMcDisfavored ? 46 : 54,
          affinity: isMcDisfavored ? 48 : 55,
          stance: 'Trầm ổn · Giữ thể diện hoàng tộc',
          note: 'Trưởng tử chính thống gánh vác Đông Cung, chú trọng đại đạo tu hành và điều phối Nội Các – Lục Bộ; nhìn nhận huynh đệ qua tài năng thực chất.',
        })
      : null,
    makeEntry({
      slotRoleRx: /nhị\s*hoàng\s*tử|chiến\s*vương|quân\s*đoàn.*hoàng\s*tử/i,
      lorebookRolePatterns: [/nhị\s*hoàng\s*tử/i, /tứ\s*hoàng\s*tử/i],
      generateName: () =>
        generateUniqueAncientName({
          surname,
          middles: ROYAL_MALE_PRINCE_MIDDLES,
          givens: ROYAL_MALE_PRINCE_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'male',
      factionRole: 'Hoàng thất',
      affiliation: 'Hoàng Thất · Nhị Hoàng Tử (Lộ tuyến Nắm Quân & Biên Cương)',
      realm: realms.martialPrince,
      trust: 48,
      affinity: 50,
      stance: 'Cương nghị · Cạnh tranh quang minh',
      note: 'Theo lộ tuyến quân công và thống suất Quân Đoàn Tu Sĩ, coi trọng thực chiến và danh ngạch bí cảnh hơn là mưu kế vặt vãnh.',
    }),
    makeEntry({
      slotRoleRx: /tam\s*hoàng\s*tử|quốc\s*khố.*hoàng\s*tử/i,
      lorebookRolePatterns: [/tam\s*hoàng\s*tử/i, /ngũ\s*hoàng\s*tử/i],
      generateName: () =>
        generateUniqueAncientName({
          surname,
          middles: ROYAL_MALE_PRINCE_MIDDLES,
          givens: ROYAL_MALE_PRINCE_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'male',
      factionRole: 'Hoàng thất',
      affiliation: 'Hoàng Thất · Tam Hoàng Tử (Quốc Khố & Ngoại Giao Tông Môn)',
      realm: realms.treasuryPrince,
      trust: 50,
      affinity: 52,
      stance: 'Khéo léo · Trọng lợi ích dài hạn',
      note: 'Chuyên quản linh thạch quốc khố và giao thiệp với các đại Tiên Môn, hành xử lễ độ nhưng tính toán chặt chẽ về phân bổ tài nguyên tu luyện.',
    }),
    makeEntry({
      slotRoleRx: /thân\s*vương|hoàng\s*thúc|trấn\s*quốc\s*vương/i,
      lorebookRolePatterns: [/thân\s*vương/i, /hoàng\s*thúc/i],
      generateName: () =>
        generateUniqueAncientName({
          surname,
          middles: ROYAL_MALE_UNCLE_MIDDLES,
          givens: ROYAL_MALE_UNCLE_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'male',
      factionRole: 'Hoàng thất',
      affiliation: `Hoàng Thất · ${uncleTitle} (Hoàng Thúc)`,
      realm: realms.imperialUncle,
      trust: 54,
      affinity: 56,
      stance: 'Công minh · Giữ vững biên cương',
      note: 'Lão bối hoàng tộc trấn giữ biên cương và hiệp trợ vận hành Hộ Quốc Đại Trận, chỉ trọng trung nghĩa, đạo tâm và quốc vận triều đại.',
    }),

    // --- PHÍA NỮ (Hậu cung & Tông thất) ---
    makeEntry({
      slotRoleRx: /hoàng\s*hậu|trung\s*cung|mẫu\s*nghi/i,
      lorebookRolePatterns: [/hoàng\s*hậu/i, /mẫu\s*nghi/i],
      generateName: () =>
        generateUniqueAncientName({
          surname: empressSurname,
          middles: ROYAL_FEMALE_EMPRESS_MIDDLES,
          givens: ROYAL_FEMALE_EMPRESS_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'female',
      factionRole: 'Hậu cung',
      affiliation: 'Trung Cung · Hoàng Hậu (Chưởng Quản Lục Cung & Linh Đan)',
      realm: realms.empress,
      trust: isMcDisfavored ? 50 : 60,
      affinity: isMcDisfavored ? 52 : 62,
      stance: 'Đoan trang · Trọng đại cục',
      note: 'Mẫu nghi thiên hạ, chưởng quản lục cung và kho tài nguyên linh đan hoàng thất; hành sự công minh, trọng thể diện hoàng tộc và khuyến khích con cháu chuyên tâm tu đạo.',
    }),
    makeEntry({
      slotRoleRx: /quý\s*phi|thái\s*phi|thục\s*phi|đức\s*phi/i,
      lorebookRolePatterns: [/quý\s*phi/i, /thái\s*phi/i, /thục\s*phi/i],
      generateName: () =>
        generateUniqueAncientName({
          surname: consortSurname,
          middles: ROYAL_FEMALE_EMPRESS_MIDDLES,
          givens: ROYAL_FEMALE_EMPRESS_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'female',
      factionRole: 'Hậu cung',
      affiliation: `Hậu Cung · ${consortTitle} (Hậu Thuẫn Thế Gia & Tiên Môn)`,
      realm: realms.consort,
      trust: 46,
      affinity: 48,
      stance: 'Điềm đạm · Giữ lễ có chừng mực',
      note: 'Bậc Quý Phi xuất thân đại gia tộc có liên hệ sâu với Hộ Quốc Tông Môn; tập trung tranh thủ danh ngạch bí cảnh và tài nguyên tu luyện cho chi mạch mình mà vẫn giữ phép tắc cung đình.',
    }),
    makeEntry({
      slotRoleRx: /kiếm\s*đạo.*công\s*chúa|đại\s*công\s*chúa|trưởng\s*công\s*chúa/i,
      lorebookRolePatterns: [/đại\s*công\s*chúa/i, /trưởng\s*công\s*chúa/i, /công\s*chúa/i],
      generateName: () =>
        generateUniqueAncientName({
          surname,
          middles: ROYAL_FEMALE_PRINCESS_MIDDLES,
          givens: ROYAL_FEMALE_PRINCESS_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'female',
      factionRole: 'Hoàng thất',
      affiliation: `Hoàng Thất · ${swordPrincessTitle} (Kiếm Đạo Thiên Tài)`,
      realm: realms.swordPrincess,
      trust: 56,
      affinity: 58,
      stance: 'Thanh cao · Chính trực',
      note: 'Tỷ muội cùng cha khác mẹ có tư chất Kiếm Đạo xuất chúng, một lòng cầu đại đạo và tôn trọng thực lực, không bận tâm tranh đoạt vặt vãnh.',
    }),
    makeEntry({
      slotRoleRx: /đan\s*đạo.*công\s*chúa|ngoại\s*giao.*công\s*chúa|nhị\s*công\s*chúa/i,
      lorebookRolePatterns: [/nhị\s*công\s*chúa/i, /tam\s*công\s*chúa/i],
      generateName: () =>
        generateUniqueAncientName({
          surname,
          middles: ROYAL_FEMALE_PRINCESS_MIDDLES,
          givens: ROYAL_FEMALE_PRINCESS_GIVENS,
          rng,
          usedFullNames,
          usedGivenChars,
        }),
      gender: 'female',
      factionRole: 'Hoàng thất',
      affiliation: `Hoàng Thất · ${alchemyPrincessTitle} (Đan Đạo & Liên Minh Tông Môn)`,
      realm: realms.alchemyPrincess,
      trust: 58,
      affinity: 62,
      stance: 'Ôn hòa · Khéo léo',
      note: 'Tinh thông Đan Đạo, đảm nhiệm ngoại giao lễ nghi giữa hoàng thất với các đại Tiên Môn; tính tình hòa nhã, thường thiện ý hỗ trợ huynh đệ chăm chỉ tu luyện.',
    }),
  ];

  return candidates.filter((item): item is ImmortalCourtRelation => Boolean(item));
}

function mapTechniques(
  techniques: MvuTechniqueItem[] | undefined,
  existing: ImmortalCourtTechnique[] = [],
): ImmortalCourtTechnique[] {
  const byKey = new Map<string, ImmortalCourtTechnique>();
  for (const t of existing) {
    byKey.set(t.name.trim().toLocaleLowerCase('vi-VN'), t);
  }
  for (const t of techniques || []) {
    if (!t?.name?.trim()) continue;
    const key = t.name.trim().toLocaleLowerCase('vi-VN');
    byKey.set(key, {
      name: t.name.trim(),
      grade: t.quality?.trim() || t.category?.trim() || undefined,
      realmProgress: t.mastery?.trim() || undefined,
      category: t.category?.trim() || 'Công pháp',
      effect: t.description?.trim() || undefined,
    });
  }
  return Array.from(byKey.values());
}

function mapArtifacts(
  snapshot: MvuSnapshot | null | undefined,
  existing: ImmortalCourtArtifact[] = [],
): ImmortalCourtArtifact[] {
  const byKey = new Map<string, ImmortalCourtArtifact>();
  for (const a of existing) {
    byKey.set(a.name.trim().toLocaleLowerCase('vi-VN'), a);
  }

  const eq = snapshot?.equipment;
  if (eq) {
    const slots = [
      { item: eq.weapon, kind: 'Bản mệnh Pháp bảo' },
      { item: eq.outfit, kind: 'Pháp Y / Triều Phục' },
      { item: eq.accessory, kind: 'Quan Ấn / Linh Bảo' },
      { item: eq.mount, kind: 'Linh Thú / Loan Giá' },
      { item: eq.pet, kind: 'Hộ Pháp Linh Sủng' },
    ];
    for (const s of slots) {
      if (!s.item?.name?.trim()) continue;
      const key = s.item.name.trim().toLocaleLowerCase('vi-VN');
      byKey.set(key, {
        name: s.item.name.trim(),
        grade: s.item.quality?.trim() || undefined,
        kind: s.kind,
        effect: s.item.effect?.trim() || undefined,
        equipped: true,
      });
    }
  }

  const artifactRe =
    /pháp\s*bảo|linh\s*khí|linh\s*bảo|tiên\s*khí|kiếm|đao|ấn|ngọc\s*tỷ|lệnh\s*bài|phù|trận\s*bàn|đỉnh|lô|tháp|chuông|kính|phi\s*kiếm|bảo\s*giáp|ngọc\s*bội|hộ\s*thân/i;

  for (const it of (snapshot?.inventory || []) as MvuInventoryItem[]) {
    if (!it?.name?.trim()) continue;
    const text = `${it.category || ''} ${it.name} ${it.effect || ''}`;
    if (
      /linh\s*thạch|ngân\s*lượng|bạc|tiền/i.test(text) &&
      !artifactRe.test(text)
    ) {
      continue;
    }
    const key = it.name.trim().toLocaleLowerCase('vi-VN');
    if (byKey.has(key)) continue;
    byKey.set(key, {
      name: it.name.trim(),
      grade: it.quality?.trim() || undefined,
      kind: it.category?.trim() || (artifactRe.test(text) ? 'Linh Khí / Pháp Bảo' : 'Vật phẩm triều đình'),
      effect: it.effect?.trim() || undefined,
      equipped: false,
    });
  }

  return Array.from(byKey.values());
}

export function classifyImmortalCourtStorageCategory(
  name: string,
  categoryHint = '',
  effect = '',
): ImmortalCourtStorageCategory {
  const combined = `${categoryHint} ${name} ${effect}`.toLocaleLowerCase('vi-VN');
  if (
    /linh\s*thạch|tiên\s*ngọc|linh\s*tinh|ngân\s*lượng|hoàng\s*kim|linh\s*tuyền|đồng\s*tiền/i.test(
      combined,
    )
  ) {
    return 'Linh Thạch';
  }
  if (
    /đan\s*dược|linh\s*đan|đan\b|dược\b|linh\s*dịch|tụ\s*khí\s*tán|trúc\s*cơ|hồi\s*linh|hồi\s*xuân|tẩy\s*tủy|giải\s*độc|ngưng\s*nguyên|linh\s*tửu|linh\s*trà/i.test(
      combined,
    )
  ) {
    return 'Đan Dược';
  }
  if (
    /công\s*pháp|ngọc\s*giản|bí\s*tịch|tâm\s*pháp|kiếm\s*quyết|trận\s*đồ|đan\s*phương|quyển\s*trục|sách\s*cổ|pháp\s*quyết|bí\s*thuật|thần\s*thông/i.test(
      combined,
    )
  ) {
    return 'Công Pháp / Ngọc Giản';
  }
  if (
    /pháp\s*bảo|linh\s*khí|linh\s*bảo|tiên\s*khí|phi\s*kiếm|kiếm|đao|thương|quan\s*ấn|ngọc\s*tỷ|ấn\b|lệnh\s*bài|trận\s*bàn|phù\s*lục|phù\s*triện|đỉnh|lô|tháp|chuông|kính|bảo\s*giáp|ngọc\s*bội|hộ\s*thân|pháp\s*y/i.test(
      combined,
    )
  ) {
    return 'Pháp Bảo / Linh Khí';
  }
  return 'Tài Nguyên / Vật Phẩm Khác';
}

function normalizeStorageQuantity(raw: string | number | undefined): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 0 ? `×${raw}` : '×1';
  }
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '×1';
  if (/^\d+(?:[.,]\d+)?$/.test(trimmed)) return `×${trimmed}`;
  return trimmed;
}

function mapStorageRingItems(
  snapshot: MvuSnapshot | null | undefined,
  existing: ImmortalCourtStorageItem[] = [],
  recentProse = '',
): ImmortalCourtStorageItem[] {
  const byKey = new Map<string, ImmortalCourtStorageItem>();

  const upsert = (item: ImmortalCourtStorageItem) => {
    const cleanName = cleanExtractedValue(item.name);
    if (!cleanName || cleanName.length < 2 || cleanName.length > 72) return;
    if (MARKDOWN_HEADING_NOISE_RE.test(cleanName)) return;
    const key = cleanName.toLocaleLowerCase('vi-VN');
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, {
        ...item,
        name: cleanName,
        quantity: normalizeStorageQuantity(item.quantity),
      });
      return;
    }
    byKey.set(key, {
      ...prev,
      ...item,
      name: cleanName,
      category: item.category || prev.category,
      quantity: item.quantity ? normalizeStorageQuantity(item.quantity) : prev.quantity,
      grade: item.grade || prev.grade,
      effect: item.effect || prev.effect,
    });
  };

  for (const item of existing) {
    upsert(item);
  }

  for (const it of (snapshot?.inventory || []) as MvuInventoryItem[]) {
    if (!it?.name?.trim()) continue;
    const category = classifyImmortalCourtStorageCategory(
      it.name,
      it.category || '',
      it.effect || '',
    );
    upsert({
      name: it.name.trim(),
      category,
      quantity: normalizeStorageQuantity(it.quantity),
      grade: it.quality?.trim() || undefined,
      effect: it.effect?.trim() || undefined,
    });
  }

  // Extract concrete items explicitly stored or obtained in recent story prose
  if (recentProse) {
    const prosePatterns: RegExp[] = [
      /(?:thu\s+vào|cất\s+vào|đặt\s+vào)\s+(?:nhẫn|túi|giới\s*chỉ)\s*trữ\s*vật[^.\n]{0,16}?(\d[\d.,]*\s*(?:vạn\s*)?(?:viên|khối|bình|thanh|tấm|lá|quyển|cây|nhánh|bộ|chiếc|cái)?\s*[\p{L}\s]{3,42})/giu,
      /(?:nhận\s+được|được\s+ban(?:\s+thưởng)?|ban\s+tặng|trao\s+cho)\s+(\d[\d.,]*\s*(?:vạn\s*)?(?:viên|khối|bình|thanh|tấm|lá|quyển|cây|nhánh|bộ|chiếc|cái)\s*(?:Hạ\s*phẩm\s*|Trung\s*phẩm\s*|Thượng\s*phẩm\s*|Cực\s*phẩm\s*)?(?:Linh\s*thạch|Tiên\s*ngọc|[\p{L}]+(?:\s+[\p{L}]+){0,3}\s*(?:Đan|Phù|Kiếm|Ấn|Lệnh|Ngọc\s*Giản|Bí\s*Tịch|Linh\s*Thảo|Linh\s*Quả)))/giu,
    ];

    for (const rx of prosePatterns) {
      let m: RegExpExecArray | null;
      while ((m = rx.exec(recentProse)) !== null) {
        const rawChunk = (m[1] || '').trim().replace(/[.,;:!?]+$/, '').trim();
        if (!rawChunk || rawChunk.length > 64) continue;
        const qtyMatch = /^(\d[\d.,]*(?:\s*vạn)?\s*(?:viên|khối|bình|thanh|tấm|lá|quyển|cây|nhánh|bộ|chiếc|cái)?)\s+(.+)$/i.exec(
          rawChunk,
        );
        const qty = qtyMatch ? qtyMatch[1].trim() : '×1';
        const itemName = (qtyMatch ? qtyMatch[2] : rawChunk).trim();
        if (
          !itemName ||
          itemName.length < 3 ||
          !/linh\s*thạch|tiên\s*ngọc|đan|dược|phù|kiếm|đao|ấn|lệnh|ngọc\s*giản|bí\s*tịch|công\s*pháp|pháp\s*bảo|linh\s*khí|linh\s*thảo|linh\s*quả|ngọc\s*bội|trận\s*bàn/i.test(
            itemName,
          )
        ) {
          continue;
        }
        const gradeMatch = /(Hạ\s*phẩm|Trung\s*phẩm|Thượng\s*phẩm|Cực\s*phẩm|Hoàng\s*giai|Huyền\s*giai|Địa\s*giai|Thiên\s*giai)/i.exec(
          itemName,
        );
        upsert({
          name: itemName,
          category: classifyImmortalCourtStorageCategory(itemName),
          quantity: qty,
          grade: gradeMatch?.[1],
          effect: 'Ghi nhận từ diễn biến truyện',
        });
      }
    }
  }

  return Array.from(byKey.values());
}

function mapDecrees(
  objectives: MvuObjectiveItem[] | undefined,
  existing: ImmortalCourtDecree[] = [],
): ImmortalCourtDecree[] {
  const byKey = new Map<string, ImmortalCourtDecree>();
  for (const d of existing) {
    byKey.set(d.title.trim().toLocaleLowerCase('vi-VN'), d);
  }
  for (const obj of objectives || []) {
    if (!obj?.title?.trim()) continue;
    const title = obj.title.trim();
    const combined = `${title} ${obj.progress || ''} ${obj.kind || ''}`.toLocaleLowerCase('vi-VN');
    const category: ImmortalCourtDecree['category'] = /thánh\s*chỉ|chiếu\s*chỉ|hoàng\s*chỉ/i.test(combined)
      ? 'Thánh Chỉ'
      : /sắc\s*phong|phong\s*tước|thăng\s*quan|phong\s*thưởng/i.test(combined)
        ? 'Sắc Phong'
        : /mật\s*vụ|mật\s*chỉ|ám\s*sát|điều\s*tra|gián\s*điệp/i.test(combined)
          ? 'Mật Vụ'
          : 'Triều Vụ';
    const statusText = (obj.status || '').toLocaleLowerCase('vi-VN');
    const status: ImmortalCourtDecree['status'] = /completed|hoàn\s*thành|xong|đạt/i.test(statusText)
      ? 'Hoàn thành'
      : /khẩn|gấp|nguy/i.test(combined)
        ? 'Khẩn cấp'
        : category === 'Mật Vụ'
          ? 'Bí mật'
          : 'Đang thi hành';

    byKey.set(title.toLocaleLowerCase('vi-VN'), {
      title,
      issuer: obj.location?.trim() || 'Triều Đình',
      status,
      category,
      reward: undefined,
      detail: obj.progress?.trim() || undefined,
    });
  }
  return Array.from(byKey.values());
}

function parseSavedImmortalCourtState(
  raw: unknown,
): Partial<ImmortalCourtMvuState> | null {
  if (!isPlainRecord(raw)) return null;
  const parsed: Partial<ImmortalCourtMvuState> = {};

  const s = (rx: RegExp[]) => readStr(raw, rx);
  const n = (rx: RegExp[]) => readNum(raw, rx);

  if (s([/^name$/i])) parsed.name = s([/^name$/i]);
  if (s([/^dynastyName$/i])) parsed.dynastyName = s([/^dynastyName$/i]);
  const rawTier = s([/^dynastyTier$/i]);
  if (
    rawTier === 'Vương Triều' ||
    rawTier === 'Hoàng Triều' ||
    rawTier === 'Tiên Triều' ||
    rawTier === 'Đế Triều'
  ) {
    parsed.dynastyTier = rawTier;
  }
  if (s([/^origin$/i])) parsed.origin = s([/^origin$/i]);
  if (s([/^officialRank$/i])) parsed.officialRank = s([/^officialRank$/i]);
  if (s([/^cultivationRealm$/i])) parsed.cultivationRealm = s([/^cultivationRealm$/i]);
  if (s([/^spiritRoot$/i])) parsed.spiritRoot = s([/^spiritRoot$/i]);
  if (s([/^daoBody$/i])) parsed.daoBody = s([/^daoBody$/i]);
  if (s([/^lifespan$/i])) parsed.lifespan = s([/^lifespan$/i]);
  if (s([/^location$/i])) parsed.location = s([/^location$/i]);

  if (s([/^courtTier$/i])) parsed.courtTier = s([/^courtTier$/i]);
  if (s([/^dragonVeinName$/i])) parsed.dragonVeinName = s([/^dragonVeinName$/i]);
  const dvPct = n([/^dragonVeinPercent$/i]);
  if (dvPct !== null) parsed.dragonVeinPercent = clamp(dvPct);
  if (s([/^dragonVeinStage$/i])) parsed.dragonVeinStage = s([/^dragonVeinStage$/i]);
  if (s([/^treasurySpiritStones$/i])) {
    parsed.treasurySpiritStones = s([/^treasurySpiritStones$/i]);
  }
  const auth = n([/^courtAuthority$/i]);
  if (auth !== null) parsed.courtAuthority = clamp(auth);
  if (s([/^courtAuthorityLabel$/i])) {
    parsed.courtAuthorityLabel = s([/^courtAuthorityLabel$/i]);
  }
  if (s([/^legionsAndArray$/i])) parsed.legionsAndArray = s([/^legionsAndArray$/i]);
  const svBalance = n([/^sectVsCourtBalance$/i]);
  if (svBalance !== null) parsed.sectVsCourtBalance = clamp(svBalance);
  if (s([/^sectVsCourtLabel$/i])) parsed.sectVsCourtLabel = s([/^sectVsCourtLabel$/i]);
  if (s([/^sectVsCourtNote$/i])) parsed.sectVsCourtNote = s([/^sectVsCourtNote$/i]);

  if (Array.isArray(raw.relations)) {
    parsed.relations = raw.relations
      .filter(isPlainRecord)
      .map((item) => {
        const name = readStr(item, [/^name$/i]);
        const role = readStr(item, [/factionRole|role/i]);
        const affiliation = readStr(item, [/affiliation|faction/i]);
        const note = readStr(item, [/note/i]);
        return {
          name,
          gender: inferImmortalCourtGender({
            gender: readStr(item, [/gender|gioi[\s_-]?tinh/i]),
            name,
            role,
            affiliation,
            note,
          }),
          factionRole: role || inferFactionRoleTag('', affiliation),
          affiliation: affiliation || 'Triều dã',
          realm: readStr(item, [/realm/i]) || undefined,
          trust: clamp(readNum(item, [/trust/i]) ?? 50),
          affinity: clamp(readNum(item, [/affinity/i]) ?? 50),
          stance: readStr(item, [/stance|attitude/i]) || 'Trung lập',
          note: note || undefined,
        };
      })
      .filter((r) => Boolean(r.name));
  }

  if (Array.isArray(raw.techniques)) {
    parsed.techniques = raw.techniques
      .filter(isPlainRecord)
      .map((item) => ({
        name: readStr(item, [/^name$/i]),
        grade: readStr(item, [/grade|quality/i]) || undefined,
        realmProgress: readStr(item, [/realmProgress|mastery/i]) || undefined,
        category: readStr(item, [/category/i]) || 'Công pháp',
        effect: readStr(item, [/effect/i]) || undefined,
      }))
      .filter((t) => Boolean(t.name));
  }

  if (Array.isArray(raw.artifacts)) {
    parsed.artifacts = raw.artifacts
      .filter(isPlainRecord)
      .map((item) => ({
        name: readStr(item, [/^name$/i]),
        grade: readStr(item, [/grade|quality/i]) || undefined,
        kind: readStr(item, [/kind|category/i]) || 'Pháp bảo',
        effect: readStr(item, [/effect/i]) || undefined,
        equipped: Boolean(item.equipped),
      }))
      .filter((a) => Boolean(a.name));
  }

  if (Array.isArray(raw.decrees)) {
    parsed.decrees = raw.decrees
      .filter(isPlainRecord)
      .map((item) => {
        const rawCat = readStr(item, [/category/i]);
        const category: ImmortalCourtDecree['category'] =
          rawCat === 'Thánh Chỉ' ||
          rawCat === 'Mật Vụ' ||
          rawCat === 'Sắc Phong' ||
          rawCat === 'Triều Vụ'
            ? rawCat
            : 'Thánh Chỉ';
        const rawSt = readStr(item, [/status/i]);
        const status: ImmortalCourtDecree['status'] =
          rawSt === 'Hoàn thành' ||
          rawSt === 'Khẩn cấp' ||
          rawSt === 'Bí mật' ||
          rawSt === 'Đang thi hành'
            ? rawSt
            : 'Đang thi hành';
        return {
          title: readStr(item, [/^title$/i]),
          issuer: readStr(item, [/issuer/i]) || undefined,
          status,
          category,
          reward: readStr(item, [/reward/i]) || undefined,
          detail: readStr(item, [/detail/i]) || undefined,
        };
      })
      .filter((d) => Boolean(d.title));
  }

  if (Array.isArray(raw.storageRing)) {
    parsed.storageRing = raw.storageRing
      .filter(isPlainRecord)
      .map((item) => {
        const name = readStr(item, [/^name$/i]);
        const rawCat = readStr(item, [/category/i]);
        const effect = readStr(item, [/effect|note|description/i]) || undefined;
        const category: ImmortalCourtStorageCategory =
          IMMORTAL_COURT_STORAGE_CATEGORIES.includes(
            rawCat as ImmortalCourtStorageCategory,
          )
            ? (rawCat as ImmortalCourtStorageCategory)
            : classifyImmortalCourtStorageCategory(name, rawCat, effect || '');
        const rawQty = item.quantity;
        return {
          name,
          category,
          quantity: normalizeStorageQuantity(
            typeof rawQty === 'number' || typeof rawQty === 'string'
              ? rawQty
              : undefined,
          ),
          grade: readStr(item, [/grade|quality/i]) || undefined,
          effect,
        };
      })
      .filter((it) => Boolean(it.name));
  }

  const savedSeed = n([/^royalSeed$/i]);
  if (savedSeed !== null) parsed.royalSeed = Math.abs(Math.trunc(savedSeed));
  if (typeof raw.royalNpcSeeded === 'boolean') {
    parsed.royalNpcSeeded = raw.royalNpcSeeded;
  }

  return parsed;
}

export interface ResolveImmortalCourtParams {
  snapshot?: MvuSnapshot | null;
  world?: Partial<WorldInfo> | null;
  player?: Partial<PlayerInfo> | null;
  mcName?: string;
  companionNpcs?: CompanionNpc[];
  characterStates?: CharacterStateSnapshot[];
  turns?: Turn[];
  lorebook?: WorldLorebookEntry[];
  royalSeed?: number;
}

/**
 * Resolves a complete, UI-ready ImmortalCourtMvuState synchronized with
 * snapshot data, player profile, world setup, companions, and recent prose.
 */
export function resolveImmortalCourtState(
  params: ResolveImmortalCourtParams,
): ImmortalCourtMvuState {
  const {
    snapshot,
    world,
    player,
    mcName,
    companionNpcs,
    characterStates,
    turns,
    lorebook,
    royalSeed: explicitRoyalSeed,
  } = params;

  const saved = parseSavedImmortalCourtState(
    getImmortalCourtStatRecord(snapshot?.statData),
  );

  const recentProse = (turns || [])
    .slice(-3)
    .map((t) => `${t?.user || ''}\n${t?.assistant || ''}`)
    .join('\n');

  const mcLorebookCorpus = (lorebook || [])
    .filter((e) => /hồ\s*sơ\s*khởi\s*điểm|nhân\s*vật\s*chính/i.test(e.name || ''))
    .map((e) => e.content || '')
    .join('\n');

  // Dedicated personal corpus so MC's own realm/spiritRoot/daoBody never get polluted by world.setting or encyclopedia lorebook entries
  const playerProfileCorpus = [
    player?.backstory || '',
    player?.description || '',
    player?.role || '',
    mcLorebookCorpus,
    recentProse,
  ].join('\n');

  const combinedCorpus = [
    world?.name || '',
    world?.setting || '',
    world?.rules || '',
    player?.role || '',
    player?.description || '',
    player?.backstory || '',
    snapshot?.destiny?.realm || '',
    snapshot?.destiny?.title || '',
    snapshot?.destiny?.faction || '',
    snapshot?.destiny?.fortune || '',
    snapshot?.destiny?.location || '',
    ...(lorebook || []).slice(0, 6).map((e) => `${e.name || ''}\n${e.content || ''}`),
    recentProse,
  ].join('\n');

  const name =
    saved?.name ||
    snapshot?.destiny?.name?.trim() ||
    mcName?.trim() ||
    player?.name?.trim() ||
    'Chưa định danh';

  const dynastyName =
    saved?.dynastyName || inferDynastyName(world, snapshot, playerProfileCorpus + '\n' + combinedCorpus);

  const explicitQuocDoLine = extractLabeledField(playerProfileCorpus, [
    /quốc\s*độ(?:\s*\/\s*triều\s*đại)?\s*[:：]\s*([^\n;]+)/i,
  ]);
  const settingFirstSentence = (world?.setting || '').split(/[.!?\n]/)[0] || '';

  // Prioritize explicit tier in dynastyName / Quốc độ / world.name / first sentence of setting
  // BEFORE falling back to saved.dynastyTier (which may have been polluted by progression ladder text).
  const explicitTierFromPrimary =
    detectExplicitDynastyTier(dynastyName) ||
    detectExplicitDynastyTier(explicitQuocDoLine) ||
    detectExplicitDynastyTier(world?.name) ||
    detectExplicitDynastyTier(settingFirstSentence);

  const proseAscensionMatch =
    /(?:tấn\s*thăng|lập\s*quốc\s*thành|phong\s*thiện\s*thành)\s+(Vương\s*Triều|Hoàng\s*Triều|Tiên\s*Triều|Đế\s*Triều|Thánh\s*Triều)/i.exec(
      recentProse,
    );
  const ascendedTierFromProse = proseAscensionMatch?.[1]
    ? detectExplicitDynastyTier(proseAscensionMatch[1])
    : null;

  const dynastyTier: ImmortalCourtDynastyTier =
    ascendedTierFromProse ||
    explicitTierFromPrimary ||
    saved?.dynastyTier ||
    detectExplicitDynastyTier(saved?.courtTier) ||
    'Vương Triều';

  const tierCorrectedFromStaleSaved = Boolean(
    explicitTierFromPrimary &&
      !ascendedTierFromProse &&
      saved?.dynastyTier &&
      saved.dynastyTier !== dynastyTier,
  );

  const origin =
    saved?.origin ||
    extractLabeledField(playerProfileCorpus, [
      /xuất\s*thân\s*[:：]\s*([^\n;]+)/i,
      /thân\s*thế\s*[:：]\s*([^\n;]+)/i,
    ]) ||
    player?.backstory
      ?.split(/[.!?\n]/)
      .find((line) => !/quốc\s*độ\s*:/i.test(line))
      ?.trim()
      ?.slice(0, 64) ||
    'Hàn môn tu sĩ nhập triều';

  const officialRank =
    saved?.officialRank ||
    snapshot?.destiny?.title?.trim() ||
    extractLabeledField(playerProfileCorpus, [
      /(?:quan\s*hàm|tước\s*vị|chức\s*vụ|sắc\s*phong)(?:\s*\/\s*tước\s*vị)?(?:\s*khởi\s*đầu)?\s*[:：]\s*([^\n;]+)/i,
    ]) ||
    player?.role?.trim() ||
    'Tòng Ngũ Phẩm · Khâm Thiên Giám Hành Tẩu';

  const safeSavedRealm = !isPollutedFieldValue(saved?.cultivationRealm, 'realm')
    ? saved?.cultivationRealm
    : '';
  const safeDestinyRealm = !isPollutedFieldValue(snapshot?.destiny?.realm, 'realm')
    ? snapshot?.destiny?.realm?.trim()
    : '';

  const cultivationRealm =
    safeSavedRealm ||
    safeDestinyRealm ||
    extractLabeledField(playerProfileCorpus, [
      /(?:cảnh\s*giới(?:\s*hiện\s*tại)?|tu\s*vi)\s*[:：]\s*([^\n;]+)/i,
      /tu\s*vi\s+((?:Phàm\s*Nhân|Luyện\s*Khí|Trúc\s*Cơ|Kim\s*Đan|Nguyên\s*Anh|Hóa\s*Thần|Luyện\s*Hư|Hợp\s*Thể|Đại\s*Thừa|Độ\s*Kiếp|Tán\s*Tiên|Chân\s*Tiên)(?:\s*[^.,;\n·|]{0,24})?(?:\([^)\n]{1,24}\))?)/i,
      /\b((?:Phàm\s*Nhân|Luyện\s*Khí|Trúc\s*Cơ|Kim\s*Đan|Nguyên\s*Anh|Hóa\s*Thần|Luyện\s*Hư|Hợp\s*Thể|Đại\s*Thừa|Độ\s*Kiếp|Tán\s*Tiên|Chân\s*Tiên)(?:\s*(?:Tầng\s*\d+|Sơ\s*Kỳ|Trung\s*Kỳ|Hậu\s*Kỳ|Đỉnh\s*Phong|Viên\s*Mãn)?)?(?:\s*\([^)\n]{1,24}\))?)/i,
    ]) ||
    'Luyện Khí Tầng 3 (Sơ Kỳ)';

  const safeSavedSpiritRoot = !isPollutedFieldValue(saved?.spiritRoot, 'spiritRoot')
    ? saved?.spiritRoot
    : '';
  const safeDestinyAptitude = !isPollutedFieldValue(snapshot?.destiny?.aptitude, 'spiritRoot')
    ? snapshot?.destiny?.aptitude?.trim()
    : '';

  const spiritRoot =
    safeSavedSpiritRoot ||
    extractLabeledField(playerProfileCorpus, [
      /linh\s*căn\s*[:：]\s*([^\n;]+)/i,
      /\b((?:Thiên|Biến\s*Dị|Cực\s*Phẩm|Thượng\s*Phẩm|Trung\s*Phẩm|Hạ\s*Phẩm|Ngũ\s*Hành|Đơn|Song|Tam|Tứ|Hỗn\s*Độn)[^\n,.;(]{0,22}Linh\s*Căn(?:\s*\([^)\n]{1,40}\))?)/i,
    ]) ||
    safeDestinyAptitude ||
    'Thượng Phẩm Thủy Mộc Song Linh Căn';

  const daoBody =
    (saved?.daoBody && !hasUnbalancedParens(saved.daoBody) ? saved.daoBody : '') ||
    extractLabeledField(playerProfileCorpus, [
      /(?:đạo\s*cốt(?:\s*\/\s*thể\s*chất)?|thể\s*chất|tiên\s*thể|thánh\s*thể)\s*[:：]\s*([^\n;]+)/i,
      /\b((?:Chân\s*Long|Hoàng\s*Đạo|Tiên\s*Thiên|Hỗn\s*Độn|Hoang\s*Cổ|Kiếm\s*Tâm|Lôi\s*Linh|Cửu\s*Âm|Trọng\s*Đồng|Chí\s*Tôn\s*Cốt|Phàm\s*Thai)[^\n,.;(]{0,26}(?:Đạo\s*Cốt|Thể|Mạch|Sơ\s*Tỉnh)?(?:\s*\([^)\n]{1,44}\))?)/i,
    ]) ||
    'Phàm Thai Sơ Tỉnh · Đạo Cốt Tiềm Ẩn';

  const lifespan =
    saved?.lifespan ||
    extractLabeledField(playerProfileCorpus, [
      /thọ\s*nguyên\s*[:：]\s*([^\n;]+)/i,
    ]) ||
    (player?.age ? `${player.age} / 150 năm` : '20 / 150 năm');

  const location =
    saved?.location ||
    snapshot?.destiny?.location?.trim() ||
    'Hoàng Thành · Đan Phượng Điện';

  // Tab 2 · Triều Chính & Khí Vận
  const savedCourtTierMatches =
    Boolean(saved?.courtTier) &&
    !tierCorrectedFromStaleSaved &&
    (!detectExplicitDynastyTier(saved?.courtTier) ||
      detectExplicitDynastyTier(saved?.courtTier) === dynastyTier);

  const courtTier =
    (savedCourtTierMatches ? saved?.courtTier : '') ||
    (dynastyTier === 'Đế Triều'
      ? 'Đế Triều · Chấp Chưởng Chư Thiên'
      : dynastyTier === 'Tiên Triều'
        ? 'Tiên Triều · Cửu Đỉnh Quy Nhất'
        : dynastyTier === 'Hoàng Triều'
          ? 'Hoàng Triều · Trung Hưng Thống Ngự'
          : 'Vương Triều · Lập Quốc Sơ Thành');

  const dragonVeinPercentMatch =
    /(?:long\s*mạch|khí\s*vận\s*quốc\s*gia|quốc\s*vận)[^\d%\n]{0,24}(\d{1,3})\s*%/i.exec(
      recentProse,
    );
  const defaultDragonVeinByTier =
    dynastyTier === 'Đế Triều'
      ? 88
      : dynastyTier === 'Tiên Triều'
        ? 74
        : dynastyTier === 'Hoàng Triều'
          ? 62
          : 48;
  const useSavedDragonPercent =
    saved?.dragonVeinPercent !== undefined && !tierCorrectedFromStaleSaved;

  const dragonVeinPercent = clamp(
    dragonVeinPercentMatch
      ? Number(dragonVeinPercentMatch[1])
      : useSavedDragonPercent
        ? (saved?.dragonVeinPercent as number)
        : defaultDragonVeinByTier,
  );

  const dragonVeinName =
    (!tierCorrectedFromStaleSaved &&
    saved?.dragonVeinName &&
    !MARKDOWN_HEADING_NOISE_RE.test(saved.dragonVeinName)
      ? saved.dragonVeinName
      : '') ||
    extractLabeledField(playerProfileCorpus + '\n' + (world?.setting || ''), [
      /long\s*mạch\s*[:：]\s*([^\n;]+)/i,
    ]) ||
    (dynastyTier === 'Đế Triều'
      ? 'Cửu Trảo Kim Long Tổ Mạch'
      : dynastyTier === 'Tiên Triều'
        ? 'Thất Trảo Tiên Long Khí Vận'
        : dynastyTier === 'Hoàng Triều'
          ? 'Ngũ Trảo Hoàng Long Long Mạch'
          : 'Tứ Trảo Giao Long Hộ Quốc Mạch');

  const dragonVeinStage =
    (!tierCorrectedFromStaleSaved ? saved?.dragonVeinStage : '') ||
    (dragonVeinPercent >= 80
      ? 'Khí Vận Thăng Hoa · Long Khí Xung Thiên'
      : dragonVeinPercent >= 55
        ? 'Long Mạch Ổn Định · Đang Tích Lực'
        : dragonVeinPercent >= 35
          ? 'Khí Vận Dao Động · Cần Bồi Dưỡng'
          : 'Long Mạch Suy Vi · Nguy Cơ Phản Phệ');

  const safeSavedTreasury = !isPollutedFieldValue(saved?.treasurySpiritStones, 'treasury')
    ? saved?.treasurySpiritStones
    : '';
  const safeVitalsCurrency = !isPollutedFieldValue(snapshot?.vitals?.currency, 'treasury')
    ? snapshot?.vitals?.currency?.trim()
    : '';

  const treasurySpiritStones =
    safeSavedTreasury ||
    safeVitalsCurrency ||
    extractLabeledField(playerProfileCorpus + '\n' + (world?.setting || ''), [
      /(?:quốc\s*khố|linh\s*thạch\s*quốc\s*khố|ngân\s*khố)\s*[:：]\s*([^\n;]+)/i,
    ]) ||
    '85 vạn Hạ phẩm Linh thạch · 3.200 Trung phẩm';

  const isLowStatusCourtRole =
    /thất\s*sủng|lãnh\s*cung|giáng\s*biên|biên\s*trấn|chờ\s*cơ\s*hội|hàn\s*sĩ|hàn\s*môn|tán\s*tu|đệ\s*tử\s*mới|ám\s*vệ|cung\s*phụng|chính\s*cửu/i.test(
      `${origin} ${officialRank}`,
    );

  const courtAuthority = clamp(
    saved?.courtAuthority ??
      (isLowStatusCourtRole
        ? 18
        : /hoàng\s*đế|nữ\s*đế|nhiếp\s*chính|quốc\s*sư|thừa\s*tướng|tể\s*tướng|thủ\s*phụ/i.test(
              officialRank,
            )
          ? 76
          : /thượng\s*thư|thân\s*vương|thái\s*tử|đại\s*tướng/i.test(officialRank)
            ? 58
            : 34),
  );

  const courtAuthorityLabel =
    saved?.courtAuthorityLabel ||
    (courtAuthority >= 80
      ? 'Nhất Ngôn Cửu Đỉnh · Quyền Khuynh Triều Dã'
      : courtAuthority >= 55
        ? 'Trọng Thần Cốt Cán · Chưởng Khống Yếu Cục'
        : courtAuthority >= 30
          ? 'Sơ Lộ Phong Mang · Có Tiếng Nói Trong Triều'
          : isLowStatusCourtRole
            ? 'Thất Sủng Ẩn Nhẫn · Chờ Thời Cơ Lập Công'
            : 'Mới Nhập Quan Trường · Cần Lập Công Danh');

  const safeSavedLegions = !isPollutedFieldValue(saved?.legionsAndArray, 'legions')
    ? saved?.legionsAndArray
    : '';

  const extractedLegions = extractLabeledField(
    `${playerProfileCorpus}\n${world?.setting || ''}`,
    [
      /(?:quân\s*đoàn\s*(?:tu\s*sĩ)?|hộ\s*quốc\s*đại\s*trận|cấm\s*quân)\s*[:：]\s*([^\n;]+)/i,
    ],
  );

  const legionsAndArray =
    safeSavedLegions ||
    (!isPollutedFieldValue(extractedLegions, 'legions') ? extractedLegions : '') ||
    (dynastyTier === 'Đế Triều'
      ? 'Thiên Đế Tiên Quân · Vạn Cổ Hỗn Độn Hộ Quốc Đại Trận'
      : dynastyTier === 'Tiên Triều'
        ? 'Hộ Quốc Tiên Quân · Cửu Tiêu Tỏa Long Đại Trận'
        : dynastyTier === 'Hoàng Triều'
          ? 'Huyền Giáp Cấm Vệ Quân · Cửu Đỉnh Hộ Quốc Đại Trận'
          : 'Trấn Biên Thiết Kỵ & Tu Sĩ Doanh · Tứ Tượng Hộ Thành Đại Trận');

  const sectVsCourtBalance = clamp(saved?.sectVsCourtBalance ?? 54);
  const sectVsCourtLabel =
    saved?.sectVsCourtLabel ||
    (sectVsCourtBalance >= 68
      ? 'Triều Đình Áp Chế · Tông Môn Thần Phục'
      : sectVsCourtBalance >= 45
        ? 'Thế Cân Bằng · Minh Tranh Ám Đấu'
        : 'Tông Môn Lấn Át · Triều Đình Chịu Sức Ép');

  const sectVsCourtNote =
    saved?.sectVsCourtNote ||
    extractLabeledField(playerProfileCorpus, [
      /(?:tình\s*thế\s*tông\s*môn|tông\s*môn\s*vs\s*triều\s*đình)\s*[:：]\s*([^\n]+)/i,
    ]) ||
    'Các đại Tiên Môn nắm giữ linh mạch danh sơn, trong khi Triều Đình dựa vào Nhân Đạo Khí Vận và Sắc Phong Quan Vị để kiềm chế.';

  const baseRelations = mapSnapshotRelationsToCourt(
    snapshot,
    companionNpcs,
    characterStates,
    recentProse,
    saved?.relations || [],
  );

  const royalOriginCorpus = [
    origin,
    officialRank,
    player?.role || '',
    player?.backstory || '',
    player?.description || '',
  ].join(' ');

  const isRoyalOrigin = isImmortalCourtRoyalOrigin(royalOriginCorpus);
  const resolvedRoyalSeed =
    explicitRoyalSeed ??
    saved?.royalSeed ??
    hashSeedString(
      `${world?.name || ''}|${dynastyName}|${name}|${turns?.[0]?.id || ''}|${turns?.[0]?.createdAt || ''}`,
    );

  // Chỉ khởi tạo ngẫu nhiên 1 lần duy nhất (khi mới tạo ván hoặc save cũ chưa từng seed), giữ cố định cho cả ván
  const shouldSeedRoyalFamily =
    isRoyalOrigin &&
    (!saved?.royalNpcSeeded || baseRelations.length === 0);

  const seededRoyalRelations = shouldSeedRoyalFamily
    ? buildSeededRoyalFamilyRelations({
        mcName: name,
        dynastyName,
        dynastyTier,
        origin,
        officialRank,
        lorebook: lorebook || world?.lorebook,
        existingRelations: baseRelations,
        seed: resolvedRoyalSeed,
      })
    : [];

  const relations = [...baseRelations, ...seededRoyalRelations];
  const royalNpcSeeded = Boolean(
    saved?.royalNpcSeeded || (isRoyalOrigin && relations.length > 0),
  );

  const storageRing = mapStorageRingItems(
    snapshot,
    saved?.storageRing || [],
    recentProse,
  );
  const techniques = mapTechniques(snapshot?.techniques, saved?.techniques || []);
  const artifacts = mapArtifacts(snapshot, saved?.artifacts || []);
  const decrees = mapDecrees(snapshot?.objectives, saved?.decrees || []);

  return {
    name,
    dynastyName,
    dynastyTier,
    origin,
    officialRank,
    cultivationRealm,
    spiritRoot,
    daoBody,
    lifespan,
    location,
    courtTier,
    dragonVeinName,
    dragonVeinPercent,
    dragonVeinStage,
    treasurySpiritStones,
    courtAuthority,
    courtAuthorityLabel,
    legionsAndArray,
    sectVsCourtBalance,
    sectVsCourtLabel,
    sectVsCourtNote,
    relations,
    royalSeed: resolvedRoyalSeed,
    royalNpcSeeded,
    storageRing,
    techniques,
    artifacts,
    decrees,
  };
}

export interface ImmortalCourtQuickStatusSummary {
  realm: string;
  treasuryCompact: string;
  dragonVeinLabel: string;
  dynastyLabel: string;
  secondaryLine: string;
  fullText: string;
}

/**
 * Formats the clean quick MVU status strip for Triều Đình Tu Tiên outside the modal.
 * Explicitly NEVER reads `sectVsCourtBalance` as currency and NEVER shows `💰`.
 */
export function buildImmortalCourtQuickStatus(
  state: ImmortalCourtMvuState,
): ImmortalCourtQuickStatusSummary {
  const realm = state.cultivationRealm.trim() || 'Luyện Khí Sơ Kỳ';
  const rawTreasury = state.treasurySpiritStones.trim();
  const treasuryCompact = rawTreasury.includes('·')
    ? rawTreasury.split('·')[0].trim()
    : rawTreasury || 'Quốc khố ổn định';
  const dragonVeinLabel = `Long Mạch ${state.dragonVeinPercent}%`;
  const hasTierInName = Boolean(detectExplicitDynastyTier(state.dynastyName));
  const dynastyLabel = hasTierInName
    ? state.dynastyName
    : `${state.dynastyName} (${state.dynastyTier})`;
  const secondaryLine = [treasuryCompact, dragonVeinLabel, dynastyLabel]
    .filter(Boolean)
    .join(' · ');

  return {
    realm,
    treasuryCompact,
    dragonVeinLabel,
    dynastyLabel,
    secondaryLine,
    fullText: `${realm} · ${secondaryLine}`,
  };
}

/**
 * Seeds an initial MvuSnapshot enriched with `statData.immortalCourt`
 * when creating a new Triều Đình Tu Tiên world.
 */
export function createInitialImmortalCourtMvuSnapshot(params: {
  baseSnapshot?: MvuSnapshot | null;
  world?: Partial<WorldInfo> | null;
  player?: Partial<PlayerInfo> | null;
  mcName?: string;
  companionNpcs?: CompanionNpc[];
  lorebook?: WorldLorebookEntry[];
  openingScenario?: string;
}): MvuSnapshot {
  const base = params.baseSnapshot;
  const syntheticTurns: Turn[] = params.openingScenario
    ? [
        {
          id: 'immortal_court_seed',
          user: params.openingScenario,
          assistant: '',
          createdAt: Date.now(),
        },
      ]
    : [];

  // Tạo seed ngẫu nhiên mới duy nhất 1 lần khi khởi tạo ván mới để mỗi thế giới có dàn tên Hoàng thất khác nhau
  const freshRoyalSeed = generateFreshRoyalSeed();

  const resolved = resolveImmortalCourtState({
    snapshot: base,
    world: params.world,
    player: params.player,
    mcName: params.mcName,
    companionNpcs: params.companionNpcs,
    lorebook: params.lorebook,
    turns: syntheticTurns,
    royalSeed: freshRoyalSeed,
  });

  const seededSnapshotRelations: MvuRelationItem[] =
    base?.relations && base.relations.length > 0
      ? base.relations
      : resolved.relations.map((rel) => ({
          name: rel.name,
          kind: rel.factionRole,
          faction: rel.affiliation,
          realm: rel.realm || 'Chưa rõ',
          attitude: rel.stance,
          affinity: Math.round((rel.affinity - 50) * 2),
          statusNote: rel.note || '',
        }));

  return {
    ...(base || {
      destiny: {
        name: resolved.name,
        realm: resolved.cultivationRealm,
        aptitude: resolved.spiritRoot,
        title: resolved.officialRank,
        faction: resolved.dynastyName,
        location: resolved.location,
        fortune: resolved.dragonVeinStage,
      },
      vitals: {
        hp: { current: 100, max: 100 },
        qi: { current: 100, max: 100 },
        condition: 'Khí tức ổn định',
        currency: resolved.treasurySpiritStones,
        reputation: resolved.courtAuthorityLabel,
      },
      techniques: [],
      inventory: [],
      relations: seededSnapshotRelations,
      objectives: [],
    }),
    relations: seededSnapshotRelations,
    destiny: {
      ...(base?.destiny || {}),
      name: base?.destiny?.name?.trim() || resolved.name,
      realm: resolved.cultivationRealm,
      aptitude: resolved.spiritRoot,
      title: base?.destiny?.title?.trim() || resolved.officialRank,
      faction: resolved.dynastyName,
      location: base?.destiny?.location?.trim() || resolved.location,
      fortune: resolved.dragonVeinStage,
    },
    vitals: {
      ...(base?.vitals || {
        hp: { current: 100, max: 100 },
        qi: { current: 100, max: 100 },
        condition: 'Khí tức ổn định',
      }),
      currency: resolved.treasurySpiritStones,
      reputation: resolved.courtAuthorityLabel,
    },
    statData: {
      ...(base?.statData || {}),
      immortalCourt: resolved,
    },
  };
}

/**
 * Synchronizes an extracted turn snapshot with Immortal Court structured state
 * inside `snapshot.statData.immortalCourt`.
 */
export function syncImmortalCourtSnapshotFromTurn(params: {
  snapshot: MvuSnapshot;
  previousMvu?: MvuSnapshot | null;
  world?: Partial<WorldInfo> | null;
  player?: Partial<PlayerInfo> | null;
  mcName?: string;
  companionNpcs?: CompanionNpc[];
  characterStates?: CharacterStateSnapshot[];
  turns?: Turn[];
  currentProse?: string;
}): MvuSnapshot {
  const prevState = parseSavedImmortalCourtState(
    params.previousMvu?.statData?.immortalCourt,
  );
  const seededSnapshot: MvuSnapshot = prevState
    ? {
        ...params.snapshot,
        statData: {
          ...(params.snapshot.statData || {}),
          immortalCourt: {
            ...prevState,
            ...(isPlainRecord(params.snapshot.statData?.immortalCourt)
              ? (params.snapshot.statData?.immortalCourt as Record<string, unknown>)
              : {}),
          },
        },
      }
    : params.snapshot;

  const extraTurns: Turn[] = params.currentProse
    ? [
        ...(params.turns || []).slice(-2),
        {
          id: 'immortal_court_current',
          user: '',
          assistant: params.currentProse,
          createdAt: Date.now(),
        },
      ]
    : params.turns || [];

  const nextState = resolveImmortalCourtState({
    snapshot: seededSnapshot,
    world: params.world,
    player: params.player,
    mcName: params.mcName,
    companionNpcs: params.companionNpcs,
    characterStates: params.characterStates,
    turns: extraTurns,
    lorebook: params.world?.lorebook,
  });

  return {
    ...params.snapshot,
    destiny: {
      ...params.snapshot.destiny,
      name: nextState.name,
      realm: nextState.cultivationRealm,
      aptitude: nextState.spiritRoot,
      title: nextState.officialRank,
      faction: nextState.dynastyName,
      location: nextState.location,
      fortune: nextState.dragonVeinStage,
    },
    vitals: {
      ...params.snapshot.vitals,
      currency: nextState.treasurySpiritStones,
      reputation: nextState.courtAuthorityLabel,
    },
    statData: {
      ...(params.snapshot.statData || {}),
      immortalCourt: nextState,
    },
  };
}
