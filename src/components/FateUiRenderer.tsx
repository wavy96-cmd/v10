import React, { memo, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileSignature,
  Flame,
  Globe,
  Heart,
  Image as ImageIcon,
  Landmark,
  MessageCircle,
  MessageSquare,
  Repeat2,
  Sparkles,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';

export interface ParsedFateUiBlock {
  type: string;
  rawLines: string[];
}

export type StoryFateUiSegment =
  | { kind: 'prose'; text: string }
  | { kind: 'fate_ui'; blocks: ParsedFateUiBlock[] };

const SUPPORTED_STANDALONE_TYPES = new Set([
  'wechat',
  'sms',
  'qq',
  'call',
  'email',
  'chat',
  'notification',
  'notify',
  'system',
  'alert',
  'notice',
  'bank',
  'contract',
  'document',
  'forum',
  'lkn',
  'long_khong',
  'weibo',
  'trending',
  'breaking',
  'news',
  'newspaper',
  'moments',
  'qzone',
  'dashboard',
  'stats',
  'backend',
  'hau_dai',
  'tangyuan',
  'thangyuan',
  'thang',
  'thang_vien',
  'zhagao',
  'cao',
  'banh_ran',
  'novel',
  'novel_chapter',
  'manuscript',
  'schedule',
  'grade',
  'medical',
  'order',
  'meeting',
  'card',
  'fate_ui',
  'stamp',
  'lk_stamp',
  'lk_status',
  'lk_hud',
  'lk_card',
  'lk_note',
  'lk_scene',
  'lk_parallel',
  'lk_undertone',
  'lk_world',
  'lk_hidden',
  'lk_extra',
  'lk_sidestory',
  'lk_side',
  'lk_omake',
  'lk_theater',
  'lk_title',
  'lk_header',
  'lk_box',
  'lk_banner',
  // Tuyến ngầm song song
  'parallel',
  'parallel_world',
  'parallel-world',
  'wave_parallel',
  'undertone',
  'subtext',
  'hidden_line',
  'hidden_plot',
  'an_tuyen',
  'tuyen_ngam',
  'tuyen_an',
  'song_song',
  // Ngoại truyện
  'extra',
  'sidestory',
  'side_story',
  'side-story',
  'omake',
  'bonus',
  'ngoai_truyen',
  'ngoai-truyen',
  'phien_ngoai',
  'phien-ngoai',
  // Hiệu ứng tiêu đề
  'title',
  'title_card',
  'title-card',
  'header',
  'header_effect',
  'header-effect',
  'scene_title',
  'chapter_title',
  'banner',
]);

// Types that Kính Giới Preset owns when active — never steal these into Ark FateUI before Kính Giới Regex runs
const KINH_GIOI_DEFERRED_STANDALONE_TYPES = new Set([
  'stamp',
  'parallel',
  'parallel_world',
  'parallel-world',
  'wave_parallel',
  'undertone',
  'subtext',
  'hidden_line',
  'hidden_plot',
  'an_tuyen',
  'tuyen_ngam',
  'tuyen_an',
  'song_song',
  'extra',
  'sidestory',
  'side_story',
  'side-story',
  'omake',
  'bonus',
  'ngoai_truyen',
  'ngoai-truyen',
  'phien_ngoai',
  'phien-ngoai',
  'title',
  'title_card',
  'title-card',
  'header',
  'header_effect',
  'header-effect',
  'scene_title',
  'chapter_title',
  'banner',
]);

function isKinhGioiDeferredStandaloneType(rawType: string): boolean {
  const norm = rawType.trim().toLowerCase();
  return /^lk_[a-z0-9_-]+$/i.test(norm) || KINH_GIOI_DEFERRED_STANDALONE_TYPES.has(norm);
}

const TECHNICAL_TAG_BLOCK_RE =
  /<(UpdateVariable|Analysis|JSONPatch|CP32_EVENT|lk_cot|tawa_cot|cot|thinking|thought|think|reasoning|reflection)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
const STRAY_TECHNICAL_TAG_RE =
  /<\/?(?:UpdateVariable|Analysis|JSONPatch|CP32_EVENT|StatusPlaceHolder[A-Za-z0-9_-]*|lk_cot|tawa_cot|cot|thinking|thought|think|reasoning|reflection|content)\b[^>]*\/?>/gi;

const FATE_UI_OPEN_LINE_RE = /^<fate_ui\b[^>]*>$/i;
const FATE_UI_CLOSE_LINE_RE = /^<\/fate_ui\s*>$/i;
const NOVEL_OPEN_LINE_RE = /^<novel_chapter\b[^>]*>$/i;
const NOVEL_CLOSE_LINE_RE = /^<\/novel_chapter\s*>$/i;
const TRIPLE_COLON_OPEN_RE = /^:::[ \t]*([a-zA-Z0-9_-]+)(?:[ \t]+(.*))?$/;
const TRIPLE_COLON_CLOSE_RE = /^:::\s*$/;
const META_BRACKET_RE = /^\[([^\]|\r\n]{1,40})\|([^\]\r\n]*)\]$/;
const CURLY_TOKEN_RE = /^\{([^}|\r\n]{1,36})\|([\s\S]*)\}$/;

// Legacy auto-detection for older saved turns without <novel_chapter> tags
const LEGACY_CHAPTER_HEADING_LINE_RE =
  /^\s*(?:#{1,4}\s+)?(?:\*{1,2}|_{1,2})?(?:[【\[]\s*)?(?:Chương|Hồi)\s+(\d+)(?:\s*[:：\-–—]\s*([^\n*#]+?))?(?:\s*[】\]])?(?:\*{1,2}|_{1,2})?\s*$/iu;
const LEGACY_CHAPTER_END_LINE_RE =
  /^\s*(?:[-—–*=~·\s]*(?:Hết\s+(?:chương|đoạn\s+bản\s+thảo|phần\s+chính\s+văn)(?:\s+\d+)?|Kết\s+thúc\s+chương(?:\s+\d+)?)[\s\-—–*=~·]*|\[\s*Tầng\s+Hiện\s+Thực[^\]]*\])\s*$/iu;
const LEGACY_HUD_OR_REALWORLD_BOUNDARY_RE =
  /^\s*(?:(?:✍️?|📊|📋|🧭|🗓️|⛰️|🎮|⚽)\s*\[|\[\s*(?:KHỞI\s*ĐIỂM|Tầng\s*Hiện\s*Thực|BẢNG\s*TRẠNG\s*THÁI|Gợi\s*ý|Lựa\s*chọn)\b|<\/?(?:mvu_state|lk_choices|wave_parallel|parallel_world)\b)/iu;
const LEGACY_DIVIDER_LINE_RE = /^\s*(?:[-*_]{3,}|═{3,}|─{3,}|━{3,})\s*$/;
const WEBNOVEL_CONTEXT_HINT_RE =
  /(?:KHỞI\s*ĐIỂM|<\/?fate_ui\b|:::(?:wechat|notification|bank|contract|forum|weibo|dashboard|tangyuan|thangyuan|zhagao|novel)\b|Mật\s*Ong|Thang\s*Viên|Bánh\s*Rán|hậu\s*đài\s*tác\s*giả|bản\s*thảo|bút\s*danh|độc\s*giả|tỷ\s*lệ\s*đọc\s*tiếp|cất\s*giữ|phiếu\s*đề\s*cử)/i;

/**
 * Strip technical metadata tags (<UpdateVariable>, <Analysis>, <JSONPatch>, <thinking>)
 * and unwrap <content>...</content> cleanly for display.
 */
export function stripTechnicalAiTags(
  raw: string,
  options?: { preserveLkpMarkers?: boolean },
): string {
  if (!raw) return '';
  let out = raw;
  out = out.replace(TECHNICAL_TAG_BLOCK_RE, '');
  out = out.replace(STRAY_TECHNICAL_TAG_RE, '');
  if (
    !options?.preserveLkpMarkers &&
    (out.includes('lkp-prose-on') ||
      out.includes('::::') ||
      out.includes('◇'))
  ) {
    if (out.includes('lkp-prose-on')) {
      out = out
        .replace(
          /<span\b[^>]*\bclass\s*=\s*(?:["'][^"']*\blkp-prose-on\b[^"']*["']|lkp-prose-on(?:\s|>|\/))[^>]*>\s*<\/span\s*>/gi,
          '',
        )
        .replace(
          /&lt;span\b(?:(?!&gt;).)*?\blkp-prose-on\b(?:(?!&gt;).)*?&gt;\s*&lt;\/span\s*&gt;/gi,
          '',
        );
    }
    if (out.includes('::::')) {
      out = out
        .replace(/:{4,}[ \t]*system\b[ \t]*/gi, '')
        .replace(/:{4,}/g, '');
    }
    if (out.includes('◇')) {
      out = out
        .replace(/^[ \t\u00a0\u3000]*◇(?:[ \t\u00a0\u3000]*◇)*[ \t\u00a0\u3000]*$/gm, '')
        .replace(/[ \t\u00a0\u3000]*◇+[ \t\u00a0\u3000]*(?=\r?\n|$)/g, '');
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

const KNOWN_TRIPLE_COLON_TYPES_RE_SRC =
  'wechat|notification|notify|system|alert|notice|bank|contract|document|forum|lkn|long_khong|weibo|dashboard|stats|backend|hau_dai|tangyuan|thangyuan|thang|thang_vien|zhagao|cao|banh_ran|news|novel|novel_chapter|manuscript|chat|qq|sms|call|email|moments|qzone|trending|breaking|newspaper|schedule|grade|medical|order|meeting|fate_ui|card|stamp|parallel|parallel_world|parallel-world|wave_parallel|undertone|subtext|hidden_line|hidden_plot|an_tuyen|tuyen_ngam|tuyen_an|song_song|extra|sidestory|side_story|side-story|omake|bonus|ngoai_truyen|ngoai-truyen|phien_ngoai|phien-ngoai|title|title_card|title-card|header|header_effect|header-effect|scene_title|chapter_title|banner|lk_[a-z0-9_-]+';

const FATE_UI_GLUED_OPEN_TRIPLE_COLON_RE = /(<fate_ui\b[^>]*>)[ \t]*(?=:::)/gi;
const FATE_UI_GLUED_CLOSE_TRIPLE_COLON_RE = /(?<!:):::(?!:)[ \t]*(<\/fate_ui\s*>)/gi;

const TRIPLE_COLON_OPEN_SPACE_INLINE_RE = new RegExp(
  `([^\\n])[ \\t]*(?<!:):::(?!:)[ \\t]*(${KNOWN_TRIPLE_COLON_TYPES_RE_SRC})\\b`,
  'gi',
);
const TRIPLE_COLON_OPEN_SPACE_LEAD_RE = new RegExp(
  `^([ \\t]*)(?<!:):::(?!:)[ \\t]+(${KNOWN_TRIPLE_COLON_TYPES_RE_SRC})\\b`,
  'gim',
);
const TRIPLE_COLON_OPEN_ADJACENT_STRUCT_RE = new RegExp(
  `^([ \\t]*(?<!:):::(?!:)(?:${KNOWN_TRIPLE_COLON_TYPES_RE_SRC}))(?=[\\[【{])`,
  'gim',
);
const TRIPLE_COLON_OPEN_WITH_TEXT_RE = new RegExp(
  `^([ \\t]*(?<!:):::(?!:)(?:${KNOWN_TRIPLE_COLON_TYPES_RE_SRC})\\b)[ \\t]+(.+)$`,
  'gim',
);
const TRIPLE_COLON_CLOSE_INLINE_RE = new RegExp(
  `([^\\n\\r \\t:])[ \\t]*(?<!:):::(?!:)(?![ \\t]*(?:${KNOWN_TRIPLE_COLON_TYPES_RE_SRC})\\b)[ \\t]*`,
  'gi',
);
const TRIPLE_COLON_CLOSE_LEADING_TEXT_RE = new RegExp(
  `^([ \\t]*)(?<!:):::(?!:)(?![ \\t]*(?:${KNOWN_TRIPLE_COLON_TYPES_RE_SRC})\\b)(?![a-zA-Z0-9_-]+[ \\t]*$)[ \\t]*([^\\n]+)$`,
  'gim',
);

const STRAY_BANK_SUFFIX_LINE_RE =
  /^([ \t]*\[[^\]|\r\n]{1,40}\|[^\]\r\n]*\])[ \t]*bank[ \t.,;]*$/i;

export function sanitizeTripleColonCardLine(line: string): string {
  if (!line) return line;
  let out = line;
  if (out.includes(']')) {
    out = out.replace(STRAY_BANK_SUFFIX_LINE_RE, '$1');
  }
  if (out.includes(':::')) {
    out = out.replace(/[ \t]*(?<!:):::(?!:)[ \t]*$/, '');
  }
  return out;
}

/**
 * Mandatory pre-processing pass BEFORE any regex/parser:
 * 1. Splits `<fate_ui>:::` into `<fate_ui>\n:::` and ensures `<fate_ui>` / `</fate_ui>` sit on dedicated lines.
 * 2. Splits `:::</fate_ui>` into `:::\n</fate_ui>`.
 * 3. Splits ANY closing `:::` glued to line content (`}:::`, `.:::`, `]:::`, or any char before `:::`) onto `\n:::`.
 * 4. Splits inline opening `:::type` markers onto their own line.
 */
export function preprocessFateUiAndTripleColons(
  input: string,
  options?: { skipLenticularWrap?: boolean },
): string {
  if (!input) return input;
  // Temporarily protect <style> and <script> blocks so Kính Giới CSS/JS is never mutated
  const protectedAssets: string[] = [];
  let out = /<(?:style|script)\b/i.test(input)
    ? input.replace(
        /<(style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
        (full) => {
          const idx = protectedAssets.length;
          protectedAssets.push(full);
          return `\uE00DARKFATEASSET_${idx}\uE00E`;
        },
      )
    : input;

  // 1. Separate glued `<fate_ui>:::` and `:::</fate_ui>` as well as standalone `<fate_ui>` / `</fate_ui>` tags
  if (/<\/?fate_ui\b/i.test(out)) {
    out = out
      .replace(FATE_UI_GLUED_OPEN_TRIPLE_COLON_RE, '$1\n')
      .replace(FATE_UI_GLUED_CLOSE_TRIPLE_COLON_RE, ':::\n$1')
      .replace(/(<fate_ui\b[^>]*>)/gi, '\n$1\n')
      .replace(/(<\/fate_ui\s*>)/gi, '\n$1\n');
  }

  if (/<\/?novel_chapter\b/i.test(out)) {
    out = out
      .replace(/(<novel_chapter\b[^>]*>)/gi, '\n$1\n')
      .replace(/(<\/novel_chapter\s*>)/gi, '\n$1\n');
  }

  // Strip stray trailing `bank` stuck right after `]` on `[Nội dung|...]bank` lines
  if (/\]\s*bank\b/i.test(out)) {
    out = out.replace(
      /^([ \t]*\[[^\]|\r\n]{1,40}\|[^\]\r\n]*\])[ \t]*bank[ \t.,;]*$/gim,
      '$1',
    );
  }

  if (out.includes(':::')) {
    // 2. Separate opening `:::type` markers onto their own line
    out = out
      .replace(TRIPLE_COLON_OPEN_SPACE_INLINE_RE, '$1\n:::$2')
      .replace(TRIPLE_COLON_OPEN_SPACE_LEAD_RE, '$1:::$2')
      .replace(TRIPLE_COLON_OPEN_ADJACENT_STRUCT_RE, '$1\n')
      .replace(TRIPLE_COLON_OPEN_WITH_TEXT_RE, '$1\n$2');

    // 3. Separate ANY glued closing `:::` (`}:::`, `.:::`, `]:::`, etc.) onto its own `\n:::` line
    out = out
      .replace(
        TRIPLE_COLON_CLOSE_INLINE_RE,
        (match: string, prev: string, offset: number, full: string) => {
          const nextIdx = offset + match.length;
          const nextChar = nextIdx < full.length ? full[nextIdx] : '';
          const needAfter =
            nextChar !== '' && nextChar !== '\n' && nextChar !== '\r';
          return `${prev}\n:::${needAfter ? '\n' : ''}`;
        },
      )
      .replace(TRIPLE_COLON_CLOSE_LEADING_TEXT_RE, '$1:::\n$2');
  }

  // 4. Auto-group 2+ consecutive `【...】` system/mission lines outside <fate_ui> / ::: / <lk_*> / HTML containers into `:::system ... :::`
  if (!options?.skipLenticularWrap && out.includes('【')) {
    out = wrapConsecutiveLenticularSystemClusters(out);
  }

  if (protectedAssets.length > 0) {
    out = out.replace(
      /\uE00DARKFATEASSET_(\d+)\uE00E/g,
      (_m, idxStr: string) => protectedAssets[Number(idxStr)] ?? '',
    );
  }

  return out;
}

const LENTICULAR_LINE_PREFIX_RE =
  /^[ \t]*(?:[-•*▪▸▹►]\s+)?(?:\*{1,2}|_{1,2})?(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)?【([^】\r\n]{1,220})】(.*)$/u;

const LENTICULAR_EXCLUDED_HEADER_RE =
  /^(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm(?:\s*song\s*song)?|Tuyến\s*song\s*song|Ẩn\s*tuyến|Tuyến\s*ẩn|Ám\s*tuyến|Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story|Extra(?:\s*Story)?|Omake|Tiếng\s*lòng|Gợi\s*ý|Lựa\s*chọn)\b/iu;

const LENTICULAR_SYSTEM_CUE_RE =
  /(?:nhiệm\s*vụ|hệ\s*thống|thông\s*báo|cảnh\s*báo|kích\s*hoạt|phát\s*hành|mục\s*tiêu|điều\s*kiện|thời\s*hạn|phần\s*thưởng|thưởng|hoàn\s*thành|hoàn\s*tiền|chi\s*tiêu|tỷ\s*lệ|cấp\s*độ|ký\s*chủ|trạng\s*thái|hạn\s*mức|đinh[!！]|ting[!！]|chúc\s*mừng|tiến\s*độ|quy\s*tắc|cơ\s*chế|đặc\s*quyền|mở\s*khóa|nâng\s*cấp|tài\s*khoản|số\s*dư|hảo\s*cảm|kỹ\s*năng|danh\s*hiệu|thất\s*bại|trừng\s*phạt|khởi\s*động|xác\s*nhận|cập\s*nhật|vật\s*phẩm|điểm\s*thưởng)/iu;

const LENTICULAR_KV_INSIDE_RE = /^[^:：]{1,38}[:：]\s*\S/;

const LENTICULAR_PROTECTED_XML_TAG_RE =
  /<(\/?)(style|script|svg|pre|code|table|details|div|section|article|aside|header|footer|main|blockquote|ul|ol|li|form|fieldset|dialog|nav|figure|fate_ui|novel_chapter|mvu_state|UpdateVariable|JSONPatch|lk_[a-z0-9_-]+|wave_mind|wave_parallel|parallel|parallel_world|extra|sidestory|side_story|omake|tawa_cot|thinking|thought|cot|reasoning)\b[^>]*>/gi;

function isLenticularSystemCandidateLine(rawLine: string): boolean {
  if (!rawLine || !rawLine.includes('【')) return false;
  // Never touch already-rendered HTML lines (e.g. inside Kính Giới cards)
  if (/<[a-z/!]/i.test(rawLine)) return false;
  const m = LENTICULAR_LINE_PREFIX_RE.exec(rawLine);
  if (!m) return false;
  const inner = (m[1] || '').trim();
  const tail = (m[2] || '').replace(/^\*{1,2}|^_{1,2}|\*{1,2}$|_{1,2}$/g, '').trim();
  if (!inner) return false;
  if (LENTICULAR_EXCLUDED_HEADER_RE.test(inner)) return false;
  // Avoid accidentally capturing long literary prose dialogue following a bracketed tag
  if (tail.length > 160 && /["“”‘’«»]/.test(tail)) return false;
  return true;
}

function hasSystemOrMissionCueInCluster(clusterLines: string[]): boolean {
  if (clusterLines.length < 2) return false;
  for (const ln of clusterLines) {
    const m = LENTICULAR_LINE_PREFIX_RE.exec(ln);
    if (!m) continue;
    const inner = (m[1] || '').trim();
    const tail = (m[2] || '').trim();
    if (LENTICULAR_KV_INSIDE_RE.test(inner)) return true;
    if (LENTICULAR_SYSTEM_CUE_RE.test(inner) || LENTICULAR_SYSTEM_CUE_RE.test(tail)) {
      return true;
    }
  }
  return false;
}

/**
 * Scans lines outside `<fate_ui>`, `:::type ... :::`, code fences, and protected XML blocks
 * (`<lk_*>`, `<style>`, `<script>`, `<mvu_state>`, etc.). Any cluster of 2+ consecutive `【...】`
 * system/mission lines is wrapped in a `:::system ... :::` block so it renders as a single clean frame.
 * Single standalone `【Đinh! ...】` lines are left untouched.
 */
function wrapConsecutiveLenticularSystemClusters(input: string): string {
  if (!input || !input.includes('【')) return input;
  const lines = input.split(/\r?\n/);
  const out: string[] = [];

  let inCodeFence = false;
  let inTripleColon = false;
  const openTagStack: string[] = [];

  const updateContainerState = (rawLine: string, lineIdx: number) => {
    const trimmed = rawLine.trim();
    if (/^```/.test(trimmed)) {
      inCodeFence = !inCodeFence;
      return;
    }
    if (inCodeFence) return;

    if (TRIPLE_COLON_OPEN_RE.test(trimmed)) {
      inTripleColon = true;
    } else if (TRIPLE_COLON_CLOSE_RE.test(trimmed)) {
      inTripleColon = false;
    }

    if (rawLine.includes('<')) {
      LENTICULAR_PROTECTED_XML_TAG_RE.lastIndex = 0;
      let tm: RegExpExecArray | null;
      while ((tm = LENTICULAR_PROTECTED_XML_TAG_RE.exec(rawLine)) !== null) {
        const isClosing = tm[1] === '/';
        const isSelfClosing = /\/\s*>$/.test(tm[0]);
        if (isSelfClosing) continue;
        const tag = tm[2].toLowerCase();
        if (isClosing) {
          for (let s = openTagStack.length - 1; s >= 0; s -= 1) {
            if (openTagStack[s] === tag) {
              openTagStack.splice(s, 1);
              break;
            }
          }
        } else {
          // Only push onto protected stack if a matching closing tag exists on this or a later line
          const closeRe = new RegExp(`</${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*>`, 'i');
          const remainingHasClose =
            closeRe.test(rawLine.slice(tm.index + tm[0].length)) ||
            lines.slice(lineIdx + 1).some((l) => closeRe.test(l));
          if (remainingHasClose) {
            openTagStack.push(tag);
          }
        }
      }
    }
  };

  let i = 0;
  let changed = false;

  while (i < lines.length) {
    const line = lines[i];
    const isProtected = inCodeFence || inTripleColon || openTagStack.length > 0;

    if (!isProtected && isLenticularSystemCandidateLine(line)) {
      const cluster: string[] = [line];
      let j = i + 1;
      while (j < lines.length) {
        const nextLine = lines[j];
        if (isLenticularSystemCandidateLine(nextLine)) {
          cluster.push(nextLine);
          j += 1;
          continue;
        }
        // Allow at most 1 blank line separating consecutive `【...】` mission/system lines
        if (
          !nextLine.trim() &&
          j + 1 < lines.length &&
          isLenticularSystemCandidateLine(lines[j + 1])
        ) {
          j += 1;
          continue;
        }
        break;
      }

      if (cluster.length >= 2 && hasSystemOrMissionCueInCluster(cluster)) {
        changed = true;
        out.push('', ':::system', ...cluster, ':::', '');
        i = j;
        continue;
      }
    }

    updateContainerState(line, i);
    out.push(line);
    i += 1;
  }

  return changed ? out.join('\n') : input;
}

function hasConsecutiveLenticularSystemCluster(raw: string): boolean {
  if (!raw || !raw.includes('【')) return false;
  const lines = raw.split(/\r?\n/);
  let streak: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    if (isLenticularSystemCandidateLine(ln)) {
      streak.push(ln);
      if (streak.length >= 2 && hasSystemOrMissionCueInCluster(streak)) {
        return true;
      }
      continue;
    }
    if (
      !ln.trim() &&
      streak.length > 0 &&
      i + 1 < lines.length &&
      isLenticularSystemCandidateLine(lines[i + 1])
    ) {
      continue;
    }
    streak = [];
  }
  return false;
}

export function normalizeTripleColonBoundaries(input: string): string {
  return preprocessFateUiAndTripleColons(input);
}

const PARALLEL_TRIPLE_COLON_TYPES = new Set([
  'parallel',
  'parallel_world',
  'parallel-world',
  'wave_parallel',
  'undertone',
  'subtext',
  'hidden_line',
  'hidden_plot',
  'an_tuyen',
  'tuyen_ngam',
  'tuyen_an',
  'song_song',
  'lk_parallel',
  'lk_undertone',
  'lk_world',
  'lk_hidden',
]);

const EXTRA_TRIPLE_COLON_TYPES = new Set([
  'extra',
  'sidestory',
  'side_story',
  'side-story',
  'omake',
  'bonus',
  'ngoai_truyen',
  'ngoai-truyen',
  'phien_ngoai',
  'phien-ngoai',
  'lk_extra',
  'lk_sidestory',
  'lk_side',
  'lk_omake',
  'lk_theater',
]);

const TITLE_EFFECT_TRIPLE_COLON_TYPES = new Set([
  'title',
  'title_card',
  'title-card',
  'header',
  'header_effect',
  'header-effect',
  'scene_title',
  'chapter_title',
  'banner',
  'lk_title',
  'lk_banner',
  'lk_header',
]);

export function isParallelBlockType(rawType: string): boolean {
  return PARALLEL_TRIPLE_COLON_TYPES.has((rawType || '').trim().toLowerCase());
}

export function isExtraStoryBlockType(rawType: string): boolean {
  return EXTRA_TRIPLE_COLON_TYPES.has((rawType || '').trim().toLowerCase());
}

export function isTitleEffectBlockType(rawType: string): boolean {
  return TITLE_EFFECT_TRIPLE_COLON_TYPES.has(
    (rawType || '').trim().toLowerCase(),
  );
}

const SPECIAL_TITLE_META_SIGNAL_RE =
  /(?:[·•|｜—–]|\/\/|\b\d{1,2}[:hH]\d{2}\b|^\s*(?:Ngày|Đêm|Sáng|Trưa|Chiều|Tối|Khuya|Rạng\s*sáng|Chương|Hồi|Màn|Cảnh|Act|Scene|Chapter|Part|Phần|Tập|Năm|Tháng|Thứ|Ký\s*túc\s*xá|Phòng|Tầng|Khu|Đường|Phố|Sân|Quán|Nhà|Bệnh\s*viện|Trường)\b)/iu;

const SPECIAL_TITLE_SINGLE_LINE_RE =
  /^\s*(?:#{1,4}\s+)?(?:\*{1,2}|_)([^*\n_]{4,140}?)(?:\*{1,2}|_)(?:\s*(?:[—–\-|｜:：]\s*|\s+))(?:\*{1,2})?([^*\n]{2,110}?)(?:\*{1,2})?\s*$/;

const SPECIAL_TITLE_STAMP_ONLY_RE =
  /^\s*(?:#{1,4}\s+)?(?:\*{1,2}|_)([^*\n_]{5,140}?)(?:\*{1,2}|_)\s*$/;

const SPECIAL_TITLE_HEADLINE_ONLY_RE =
  /^\s*(?:(?:#{1,4}\s+)([^\n]{2,95})|(?:\*\*)([^*\n]{2,95})(?:\*\*))\s*$/;

function isValidSpecialTitleText(candidate: string): boolean {
  const title = candidate.trim();
  if (title.length < 2 || title.length > 95) return false;
  if (/["“”‘’«»「」<>]/.test(title)) return false;
  if (/[.!?。！？]\s+\S/.test(title)) return false;
  const commaCount = (title.match(/[,，]/g) || []).length;
  if (commaCount > 1) return false;
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length > 16) return false;
  if (title.length > 45 && /[.。]$/.test(title)) return false;
  return true;
}

/**
 * Recognizes special scene/chapter title effect lines such as:
 *   *Ký túc xá 402 · Ngũ Giác Trường · 23:59* Ba con số cuối cùng
 * Returns `{ meta, title }` when the line clearly matches a scene-stamp + title header.
 */
export function parseSpecialTitleEffectLine(
  rawLine: string,
): { meta: string; title: string } | null {
  if (!rawLine) return null;
  const trimmed = rawLine.trim();
  if (trimmed.length < 8 || trimmed.length > 260) return null;
  if (trimmed.startsWith(':::') || trimmed.startsWith('<')) return null;

  const m = SPECIAL_TITLE_SINGLE_LINE_RE.exec(trimmed);
  if (!m) return null;
  const meta = (m[1] || '').trim();
  const title = (m[2] || '').trim();
  if (!meta || !title) return null;
  if (/["“”‘’«»「」<>]/.test(meta)) return null;
  if (!SPECIAL_TITLE_META_SIGNAL_RE.test(meta)) return null;
  if (!isValidSpecialTitleText(title)) return null;
  return { meta, title };
}

/**
 * Recognizes a 2-line title effect pair where line 1 is an italic scene stamp
 * (`*Ký túc xá 402 · Ngũ Giác Trường · 23:59*`) and line 2 is a bold/heading title
 * (`**Ba con số cuối cùng**` or `### Ba con số cuối cùng`).
 */
export function parseTwoLineTitleEffect(
  line1: string,
  line2: string | undefined,
): { meta: string; title: string } | null {
  if (!line1 || !line2) return null;
  const m1 = SPECIAL_TITLE_STAMP_ONLY_RE.exec(line1.trim());
  if (!m1) return null;
  const meta = (m1[1] || '').trim();
  if (!meta || /["“”‘’«»「」<>]/.test(meta)) return null;
  if (!/(?:[·•|｜—–]|\b\d{1,2}[:hH]\d{2}\b)/.test(meta)) return null;

  const m2 = SPECIAL_TITLE_HEADLINE_ONLY_RE.exec(line2.trim());
  if (!m2) return null;
  const title = (m2[1] || m2[2] || '').trim();
  if (!isValidSpecialTitleText(title)) return null;
  return { meta, title };
}

const PROSE_LIKE_TRIPLE_COLON_TYPES = new Set([
  'novel',
  'novel_chapter',
  'manuscript',
  ...PARALLEL_TRIPLE_COLON_TYPES,
  ...EXTRA_TRIPLE_COLON_TYPES,
]);

const CHAT_TRIPLE_COLON_TYPES = new Set([
  'wechat',
  'chat',
  'sms',
  'qq',
  'call',
  'email',
]);

const SOCIAL_TRIPLE_COLON_TYPES = new Set([
  'forum',
  'lkn',
  'long_khong',
  'weibo',
  'trending',
  'breaking',
  'news',
  'newspaper',
  'moments',
  'qzone',
  'tangyuan',
  'thangyuan',
  'thang',
  'thang_vien',
  'zhagao',
  'cao',
  'banh_ran',
]);

const CHAT_STRUCTURAL_PREFIX_RE =
  /^(?:Nhận|Gửi|Tôi|Bạn|Liên\s*hệ|Người\s*gửi|Người\s*nhận|Thời\s*gian|Tin\s*nhắn|Hệ\s*thống|Nhóm|Chuyển\s*khoản|Lì\s*xì|Hình\s*ảnh|Ghi\s*âm|Cuộc\s*gọi)\s*[:：]/i;

const SYSTEM_STRUCTURAL_PREFIX_RE =
  /^(?:Nhánh\b|Ký\s*chủ\b|Cấp\s*độ\b|Hệ\s*thống\b|Trạng\s*thái\b|Nhiệm\s*vụ\b|Phần\s*thưởng\b|Thưởng\b|Điều\s*kiện\b|Yêu\s*cầu\b|Hiệu\s*ứng\b|Tiến\s*độ\b|Số\s*dư\b|Số\s*tiền\b|Tài\s*khoản\b|Ngân\s*hàng\b|Giao\s*dịch\b|Biến\s*động\b|Tỷ\s*lệ\b|Hoàn\s*tiền\b|Mục\s*tiêu\b|Cảnh\s*báo\b|Thông\s*báo\b|Lưu\s*ý\b|Ghi\s*chú\b|Quy\s*tắc\b|Cơ\s*chế\b|Kỹ\s*năng\b|Đặc\s*quyền\b|Danh\s*hiệu\b|Giới\s*hạn\b|Thời\s*hạn\b|Ứng\s*dụng\b|Tiêu\s*đề\b|Nội\s*dung\b|Tóm\s*tắt\b|Tổng\b|Chủ\s*đề\b|Địa\s*điểm\b|Thời\s*gian\b|Ngày\b|Hạn\s*mức\b|Độ\s*hảo\s*cảm\b|Hảo\s*cảm\b|Điểm\b|EXP\b|HP\b|MP\b|Lv\.?\b)/iu;

const NUMBERED_LIST_LINE_RE = /^\d{1,2}[.)、]\s+\S/;
const BULLET_LIST_LINE_RE = /^(?:[-•▪▸▹►→➤✓✔✦★☆❖◆◇]|(?:\*\s+))\s*\S/;
const SHORT_KV_LINE_RE =
  /^[^:：.!?。！？"“”‘’«»\n]{1,34}[:：]\s+\S/;
const SHORT_CHAT_SPEAKER_RE =
  /^[^:：.!?。！？"“”‘’«»\n]{1,24}[:：]\s+\S/;

/**
 * Checks whether a non-empty line still belongs to the internal structure of a `:::type` UI block
 * (used to auto-close unclosed blocks before narrative prose leaks inside).
 */
export function isStructuredLineForTripleColonBlock(
  containerType: string,
  rawLine: string,
): boolean {
  const trimmed = sanitizeTripleColonCardLine(rawLine).trim();
  if (!trimmed) return false;

  const normType = containerType.trim().toLowerCase();
  if (PROSE_LIKE_TRIPLE_COLON_TYPES.has(normType)) return true;

  // Universal UI markers: [...], {...}, 【...】, dividers
  if (
    trimmed.startsWith('[') ||
    trimmed.startsWith('{') ||
    /^[【〖〔]/.test(trimmed) ||
    LEGACY_DIVIDER_LINE_RE.test(trimmed)
  ) {
    return true;
  }

  // Strip leading emoji/bold decorators for keyword/list checks (never strip quotes so dialogue prose isn't misclassified)
  const stripped = trimmed
    .replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, '')
    .replace(/^(?:\*\*|__)(.+?)(?:\*\*|__)/, '$1')
    .trim();

  if (
    stripped.startsWith('[') ||
    stripped.startsWith('{') ||
    /^[【〖〔]/.test(stripped)
  ) {
    return true;
  }

  if (
    CHAT_STRUCTURAL_PREFIX_RE.test(stripped) ||
    SYSTEM_STRUCTURAL_PREFIX_RE.test(stripped) ||
    NUMBERED_LIST_LINE_RE.test(stripped) ||
    BULLET_LIST_LINE_RE.test(trimmed)
  ) {
    return true;
  }

  // Never treat narrative quoted dialogue lines as Key: Value
  if (/^["“”‘’«»—–]/.test(trimmed)) {
    return false;
  }

  if (CHAT_TRIPLE_COLON_TYPES.has(normType)) {
    if (SHORT_CHAT_SPEAKER_RE.test(stripped)) {
      const colonIdx = stripped.search(/[:：]/);
      const speaker = colonIdx > 0 ? stripped.slice(0, colonIdx).trim() : '';
      const wordCount = speaker ? speaker.split(/\s+/).length : 99;
      if (wordCount <= 4) return true;
    }
    return false;
  }

  if (SOCIAL_TRIPLE_COLON_TYPES.has(normType)) {
    if (
      /^[#@]/.test(stripped) ||
      /^(?:Lầu\s*\d+|Bình\s*luận|Chủ\s*thớt|Hot|TOP\s*\d+)/i.test(stripped) ||
      SHORT_KV_LINE_RE.test(stripped)
    ) {
      return true;
    }
    return false;
  }

  // system, notification, bank, dashboard, contract, card, lk_*, etc.
  if (SHORT_KV_LINE_RE.test(stripped)) {
    const colonIdx = stripped.search(/[:：]/);
    const keyPart = colonIdx > 0 ? stripped.slice(0, colonIdx).trim() : '';
    const keyWords = keyPart ? keyPart.split(/\s+/).length : 99;
    if (keyWords <= 6) return true;
  }

  return false;
}

const SPECIAL_XML_BOUNDARY_LINE_RE =
  /^<\/?(?:parallel|parallel_world|parallel-world|wave_parallel|undertone|subtext|hidden_line|hidden_plot|an_tuyen|tuyen_ngam|tuyen_an|song_song|extra|sidestory|side_story|side-story|omake|ngoai_truyen|ngoai-truyen|phien_ngoai|phien-ngoai|title|title_card|title-card|header_effect|header-effect|scene_title|chapter_title|banner|lk_[a-z0-9_-]+|wave_mind|inner_thought|mvu_state|UpdateVariable|JSONPatch)\b[^>]*>/i;

const SECTION_HEADER_BOUNDARY_RE =
  /^\s*(?:#{1,6}\s*)?(?:[*_~`>\s]*)(?:[\p{Extended_Pictographic}\uFE0F\s]*)?(?:(?:\*{1,2})?[\[【]\s*(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm(?:\s*song\s*song)?|Tuyến\s*song\s*song|Ẩn\s*tuyến|Tuyến\s*ẩn|Ám\s*tuyến|Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story|Extra|Omake|Hiệu\s*ứng\s*tiêu\s*đề)\b[^\]】]{0,40}[\]】](?:\*{1,2})?|(?:\*{1,2}|#{1,4}\s*)\s*(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm(?:\s*song\s*song)?|Tuyến\s*song\s*song|Ẩn\s*tuyến|Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story)\b)/iu;

/**
 * Finds the end line index of a `:::type` block starting at `startIndex` (the line right after `:::type`).
 * Supports explicit closing `:::` as well as automatic closing when the closing `:::` is omitted:
 * stops at a new `:::type` open, `<fate_ui>`/`<novel_chapter>`/XML block boundary, narrative prose line, or EOF.
 */
export function findTripleColonBlockEnd(
  lines: string[],
  startIndex: number,
  containerType: string,
  extraStopPredicate?: (line: string, trimmed: string) => boolean,
): { endIndex: number; closedExplicitly: boolean } {
  const normType = containerType.trim().toLowerCase();
  const isProseBlock = PROSE_LIKE_TRIPLE_COLON_TYPES.has(normType);
  const isTitleBlock = TITLE_EFFECT_TRIPLE_COLON_TYPES.has(normType);

  const isHardBoundary = (raw: string, trimmed: string): boolean =>
    FATE_UI_OPEN_LINE_RE.test(trimmed) ||
    FATE_UI_CLOSE_LINE_RE.test(trimmed) ||
    NOVEL_OPEN_LINE_RE.test(trimmed) ||
    NOVEL_CLOSE_LINE_RE.test(trimmed) ||
    TRIPLE_COLON_OPEN_RE.test(trimmed) ||
    SPECIAL_XML_BOUNDARY_LINE_RE.test(trimmed) ||
    LEGACY_HUD_OR_REALWORLD_BOUNDARY_RE.test(raw) ||
    (isProseBlock && SECTION_HEADER_BOUNDARY_RE.test(raw)) ||
    Boolean(extraStopPredicate?.(raw, trimmed));

  // 1. Check whether this block has a genuine nearby explicit closing `:::` before any hard boundary
  //    or blank-line-separated narrative paragraph
  let nonStructStreak = 0;
  let sawBlankBeforeNonStruct = false;
  let prevWasBlank = false;
  let hasContentSoFar = false;
  let titleLineCount = 0;

  for (let p = startIndex; p < lines.length; p += 1) {
    const raw = lines[p];
    const trimmed = raw.trim();
    if (TRIPLE_COLON_CLOSE_RE.test(trimmed)) {
      if (
        isProseBlock ||
        (isTitleBlock && titleLineCount <= 5) ||
        (!isTitleBlock && !sawBlankBeforeNonStruct && nonStructStreak <= 2)
      ) {
        return { endIndex: p, closedExplicitly: true };
      }
      break;
    }
    if (isHardBoundary(raw, trimmed)) {
      break;
    }
    if (!trimmed) {
      if (hasContentSoFar) prevWasBlank = true;
      continue;
    }
    hasContentSoFar = true;
    if (isTitleBlock) {
      titleLineCount += 1;
      if (prevWasBlank || titleLineCount > 5 || trimmed.length > 180) {
        break;
      }
    } else if (!isProseBlock) {
      if (isStructuredLineForTripleColonBlock(normType, raw)) {
        nonStructStreak = 0;
      } else {
        if (prevWasBlank) sawBlankBeforeNonStruct = true;
        nonStructStreak += 1;
        if (nonStructStreak > 2 || sawBlankBeforeNonStruct) {
          break;
        }
      }
    }
    prevWasBlank = false;
  }

  // 2. Unclosed block (missing `:::`): auto-close on next `:::`, hard boundary, narrative prose, or EOF
  let k = startIndex;
  let collectedTitleLines = 0;
  while (k < lines.length) {
    const raw = lines[k];
    const trimmed = raw.trim();

    if (TRIPLE_COLON_CLOSE_RE.test(trimmed)) {
      return { endIndex: k, closedExplicitly: true };
    }
    if (isHardBoundary(raw, trimmed)) {
      return { endIndex: k, closedExplicitly: false };
    }

    if (isTitleBlock) {
      if (!trimmed) {
        if (collectedTitleLines > 0) {
          return { endIndex: k, closedExplicitly: false };
        }
        k += 1;
        continue;
      }
      const isShortTitleLine =
        trimmed.length <= 150 &&
        !/^["“”‘’«»]/.test(trimmed) &&
        (isStructuredLineForTripleColonBlock(normType, raw) ||
          collectedTitleLines < 2);
      if (!isShortTitleLine || collectedTitleLines >= 3) {
        return { endIndex: k, closedExplicitly: false };
      }
      collectedTitleLines += 1;
      k += 1;
      continue;
    }

    if (!trimmed) {
      // Blank line lookahead: keep inside block ONLY if the next non-empty line is still structural (or prose-like block)
      let nextIdx = k + 1;
      while (nextIdx < lines.length && !lines[nextIdx].trim()) {
        nextIdx += 1;
      }
      if (nextIdx >= lines.length) {
        return { endIndex: k, closedExplicitly: false };
      }
      const nextRaw = lines[nextIdx];
      const nextTrimmed = nextRaw.trim();
      if (TRIPLE_COLON_CLOSE_RE.test(nextTrimmed)) {
        return { endIndex: nextIdx, closedExplicitly: true };
      }
      if (isHardBoundary(nextRaw, nextTrimmed)) {
        return { endIndex: k, closedExplicitly: false };
      }
      if (
        !isProseBlock &&
        !isStructuredLineForTripleColonBlock(normType, nextRaw)
      ) {
        return { endIndex: k, closedExplicitly: false };
      }
      k += 1;
      continue;
    }

    if (!isProseBlock && !isStructuredLineForTripleColonBlock(normType, raw)) {
      // Allow a single short headline line right at block start ONLY if followed immediately by a structural line
      if (k === startIndex && trimmed.length <= 160 && !/^["“”‘’«»]/.test(trimmed)) {
        let nextIdx = k + 1;
        while (nextIdx < lines.length && !lines[nextIdx].trim()) {
          nextIdx += 1;
        }
        if (
          nextIdx < lines.length &&
          !isHardBoundary(lines[nextIdx], lines[nextIdx].trim()) &&
          isStructuredLineForTripleColonBlock(normType, lines[nextIdx])
        ) {
          k += 1;
          continue;
        }
      }
      return { endIndex: k, closedExplicitly: false };
    }

    k += 1;
  }

  return { endIndex: lines.length, closedExplicitly: false };
}

export function hasFateUiMarkup(
  raw: string,
  options?: { forKinhGioi?: boolean },
): boolean {
  if (!raw) return false;
  const forKinhGioi = Boolean(options?.forKinhGioi);
  if (/<\/?(?:fate_ui|novel_chapter)\b/i.test(raw)) {
    return true;
  }
  const tripleColonRe = new RegExp(
    `(?:^|\\n|>)[ \\t]*(?<!:):::(?!:)[ \\t]*(${KNOWN_TRIPLE_COLON_TYPES_RE_SRC})\\b`,
    'gi',
  );
  let tm: RegExpExecArray | null;
  while ((tm = tripleColonRe.exec(raw)) !== null) {
    if (!forKinhGioi || !isKinhGioiDeferredStandaloneType(tm[1] || '')) {
      return true;
    }
  }
  if (hasConsecutiveLenticularSystemCluster(raw)) {
    return true;
  }
  // Backward-compatible detection for older saved turns with titled "Chương X: ..." headings
  // (DISABLED in Kính Giới mode so chapter headings never swallow <lk_*> tags or Kính Giới HTML into an Ark manuscript card)
  if (
    !forKinhGioi &&
    /(?:^|\n)[ \t]*(?:#{1,4}[ \t]+)?(?:\*{1,2}|_{1,2})?(?:[【\[]\s*)?Chương[ \t]+\d+[ \t]*[:：\-–—][ \t]*[^\n]+/iu.test(
      raw,
    )
  ) {
    return true;
  }
  return false;
}

function normalizeFateUiBoundaries(input: string): string {
  return preprocessFateUiAndTripleColons(input);
}

function inferCardTypeFromLines(lines: string[]): string {
  const sample = lines.slice(0, 6).join('\n');
  if (/\{Thang\||Thang\s*Viên|Bánh\s*Trôi/i.test(sample)) return 'tangyuan';
  if (/\{Cao\||Bánh\s*Rán/i.test(sample)) return 'zhagao';
  if (/\[Liên\s*hệ\||\{Nhận\||\{Gửi\|/i.test(sample)) return 'wechat';
  if (/\[Ngân\s*hàng\||\[Số\s*dư\|/i.test(sample)) return 'bank';
  if (/\[Bên\s*A\||\{Điều\|/i.test(sample)) return 'contract';
  if (/\{Lầu\||\[Chủ\s*thớt\|/i.test(sample)) return 'forum';
  if (/\[Xác\s*thực\||\{Bình\||\[Chia\s*sẻ\|/i.test(sample)) return 'weibo';
  if (/\[Cất\s*giữ\||\[Sưu\s*tầm\||\[Phiếu\s*đề\s*cử\|/i.test(sample))
    return 'dashboard';
  if (/\[Ứng\s*dụng\|/i.test(sample)) return 'notification';
  return 'notification';
}

function parseFateUiInnerBlocks(fateLines: string[]): ParsedFateUiBlock[] {
  const blocks: ParsedFateUiBlock[] = [];
  let orphan: string[] = [];
  let i = 0;

  const flushOrphan = () => {
    const cleaned = orphan.filter((l) => l.trim().length > 0);
    if (cleaned.length > 0) {
      blocks.push({
        type: inferCardTypeFromLines(cleaned),
        rawLines: cleaned,
      });
    }
    orphan = [];
  };

  while (i < fateLines.length) {
    const lt = fateLines[i].trim();
    const openMatch = TRIPLE_COLON_OPEN_RE.exec(lt);
    if (openMatch) {
      flushOrphan();
      const subType = openMatch[1].toLowerCase();
      const subLines: string[] = [];
      if (openMatch[2]?.trim()) {
        subLines.push(sanitizeTripleColonCardLine(openMatch[2].trim()));
      }
      const { endIndex, closedExplicitly } = findTripleColonBlockEnd(
        fateLines,
        i + 1,
        subType,
      );
      for (let k = i + 1; k < endIndex; k += 1) {
        subLines.push(sanitizeTripleColonCardLine(fateLines[k]));
      }
      i = closedExplicitly ? endIndex + 1 : endIndex;
      blocks.push({ type: subType, rawLines: subLines });
      continue;
    }
    if (TRIPLE_COLON_CLOSE_RE.test(lt)) {
      i += 1;
      continue;
    }
    orphan.push(sanitizeTripleColonCardLine(fateLines[i]));
    i += 1;
  }

  flushOrphan();
  return blocks;
}

/**
 * Splits a narrative message into alternating prose segments and structured Fate UI card blocks.
 */
export function splitStoryIntoFateUiSegments(
  raw: string,
  options?: { forKinhGioi?: boolean },
): StoryFateUiSegment[] {
  const forKinhGioi = Boolean(options?.forKinhGioi);
  const cleaned = stripTechnicalAiTags(raw, {
    preserveLkpMarkers: forKinhGioi,
  });
  if (!cleaned) return [];
  if (!hasFateUiMarkup(cleaned, { forKinhGioi })) {
    return [{ kind: 'prose', text: cleaned }];
  }

  const normalized = normalizeFateUiBoundaries(cleaned);
  const lines = normalized.split(/\r?\n/);
  const segments: StoryFateUiSegment[] = [];
  const hasWebnovelContextHint = WEBNOVEL_CONTEXT_HINT_RE.test(cleaned);
  const allowLegacyChapterAutoDetect =
    !forKinhGioi &&
    !/<\/?novel_chapter\b/i.test(cleaned) &&
    !/(?:^|\n)[ \t]*:::(?:novel|novel_chapter|manuscript)\b/i.test(cleaned);

  let proseBuf: string[] = [];
  let i = 0;

  const flushProse = () => {
    const joined = proseBuf.join('\n').trim();
    if (joined) {
      segments.push({ kind: 'prose', text: joined });
    }
    proseBuf = [];
  };

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    // 1. Explicit <novel_chapter>...</novel_chapter> block (supports streaming unclosed tails)
    if (NOVEL_OPEN_LINE_RE.test(trimmed)) {
      flushProse();
      const chapterLines: string[] = [];
      i += 1;
      while (i < lines.length && !NOVEL_CLOSE_LINE_RE.test(lines[i].trim())) {
        if (
          FATE_UI_OPEN_LINE_RE.test(lines[i].trim()) ||
          LEGACY_HUD_OR_REALWORLD_BOUNDARY_RE.test(lines[i])
        ) {
          break;
        }
        chapterLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && NOVEL_CLOSE_LINE_RE.test(lines[i].trim())) {
        i += 1;
      }
      if (chapterLines.some((ln) => ln.trim().length > 0)) {
        segments.push({
          kind: 'fate_ui',
          blocks: [{ type: 'novel', rawLines: chapterLines }],
        });
      }
      continue;
    }

    if (NOVEL_CLOSE_LINE_RE.test(trimmed)) {
      i += 1;
      continue;
    }

    // 2. Explicit <fate_ui>...</fate_ui> block
    if (FATE_UI_OPEN_LINE_RE.test(trimmed)) {
      flushProse();
      const fateLines: string[] = [];
      i += 1;
      while (i < lines.length && !FATE_UI_CLOSE_LINE_RE.test(lines[i].trim())) {
        fateLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && FATE_UI_CLOSE_LINE_RE.test(lines[i].trim())) {
        i += 1;
      }
      const parsedBlocks = parseFateUiInnerBlocks(fateLines);
      const nonLegacyChatBlocks: ParsedFateUiBlock[] = [];
      for (const blk of parsedBlocks) {
        const blkType = blk.type.trim().toLowerCase();
        const isExplicitMessagingCard =
          blkType === 'wechat' ||
          blkType === 'sms' ||
          blkType === 'qq' ||
          blkType === 'call' ||
          blkType === 'email';
        const hasLegacyChatSyntax =
          !isExplicitMessagingCard &&
          blk.rawLines.some((ln) =>
            /^\s*(?:[-*•]\s*)?(?:\*{1,2})?(?:Liên\s*hệ|Gửi|Nhận)\s*(?:\*{1,2})?\s*[:：]/i.test(
              ln,
            ),
          );
        if (blkType === 'chat' || hasLegacyChatSyntax) {
          if (nonLegacyChatBlocks.length > 0) {
            segments.push({ kind: 'fate_ui', blocks: [...nonLegacyChatBlocks] });
            nonLegacyChatBlocks.length = 0;
          }
          const plain = blk.rawLines.join('\n').trim();
          if (plain) {
            segments.push({ kind: 'prose', text: plain });
          }
        } else {
          nonLegacyChatBlocks.push(blk);
        }
      }
      if (nonLegacyChatBlocks.length > 0) {
        segments.push({ kind: 'fate_ui', blocks: nonLegacyChatBlocks });
      }
      continue;
    }

    // 3. Standalone :::type ... ::: block (with auto-close when closing ::: is omitted)
    const standaloneMatch = TRIPLE_COLON_OPEN_RE.exec(trimmed);
    if (
      standaloneMatch &&
      (!forKinhGioi || !isKinhGioiDeferredStandaloneType(standaloneMatch[1])) &&
      (SUPPORTED_STANDALONE_TYPES.has(standaloneMatch[1].toLowerCase()) ||
        /^lk_[a-z0-9_-]+$/i.test(standaloneMatch[1]))
    ) {
      flushProse();
      const subType = standaloneMatch[1].toLowerCase();
      const cardLines: string[] = [];
      if (standaloneMatch[2]?.trim()) {
        cardLines.push(sanitizeTripleColonCardLine(standaloneMatch[2].trim()));
      }
      const { endIndex, closedExplicitly } = findTripleColonBlockEnd(
        lines,
        i + 1,
        subType,
      );
      for (let k = i + 1; k < endIndex; k += 1) {
        cardLines.push(sanitizeTripleColonCardLine(lines[k]));
      }
      i = closedExplicitly ? endIndex + 1 : endIndex;
      segments.push({
        kind: 'fate_ui',
        blocks: [{ type: subType, rawLines: cardLines }],
      });
      continue;
    }

    // 4. Backward-compatible auto-detection for legacy turns starting a chapter with "Chương X: ..."
    const legacyHeadingMatch = allowLegacyChapterAutoDetect
      ? LEGACY_CHAPTER_HEADING_LINE_RE.exec(trimmed)
      : null;
    if (
      legacyHeadingMatch &&
      (hasWebnovelContextHint || Boolean(legacyHeadingMatch[2]?.trim()))
    ) {
      const startIdx = i;
      const chapterLines: string[] = [lines[i]];
      let j = i + 1;
      let nonEmptyBodyCount = 0;

      while (j < lines.length) {
        const nextTrimmed = lines[j].trim();
        if (
          FATE_UI_OPEN_LINE_RE.test(nextTrimmed) ||
          FATE_UI_CLOSE_LINE_RE.test(nextTrimmed) ||
          NOVEL_OPEN_LINE_RE.test(nextTrimmed) ||
          TRIPLE_COLON_OPEN_RE.test(nextTrimmed) ||
          LEGACY_HUD_OR_REALWORLD_BOUNDARY_RE.test(lines[j])
        ) {
          break;
        }
        if (LEGACY_CHAPTER_END_LINE_RE.test(nextTrimmed)) {
          // Consume explicit "— Hết chương —" marker line (unless it's [Tầng Hiện Thực])
          if (!/^\s*\[\s*Tầng\s+Hiện\s+Thực/i.test(nextTrimmed)) {
            j += 1;
          }
          break;
        }
        if (LEGACY_DIVIDER_LINE_RE.test(nextTrimmed)) {
          // Divider after chapter body separates back to Real-World Tier
          if (nonEmptyBodyCount > 0) {
            j += 1;
            break;
          }
          j += 1;
          continue;
        }
        if (
          nonEmptyBodyCount > 0 &&
          LEGACY_CHAPTER_HEADING_LINE_RE.test(nextTrimmed)
        ) {
          // Next chapter starts on its own manuscript card
          break;
        }
        if (nextTrimmed.length > 0) {
          nonEmptyBodyCount += 1;
        }
        chapterLines.push(lines[j]);
        j += 1;
      }

      if (nonEmptyBodyCount >= 1) {
        flushProse();
        segments.push({
          kind: 'fate_ui',
          blocks: [{ type: 'novel', rawLines: chapterLines }],
        });
        i = j;
        continue;
      }
      // If only a standalone heading with no body, leave it in prose
      i = startIdx;
    }

    if (
      FATE_UI_CLOSE_LINE_RE.test(trimmed) ||
      TRIPLE_COLON_CLOSE_RE.test(trimmed)
    ) {
      i += 1;
      continue;
    }

    proseBuf.push(lines[i]);
    i += 1;
  }

  flushProse();
  return segments;
}

/**
 * Formats numbers >= 10,000 into Chinese/Vietnamese webnovel "Vạn" unit (e.g. 12500 -> "1,25 Vạn").
 */
export function formatWanNumber(raw: string | number | undefined): string {
  if (raw === undefined || raw === null) return '—';
  const str = String(raw).trim();
  if (!str) return '—';
  if (/vạn|万|%|chưa|không/i.test(str)) return str;

  const numericCandidate = str.replace(/[,._\s]/g, '');
  if (!/^[+-]?\d+$/.test(numericCandidate)) {
    return str;
  }
  const num = Number(numericCandidate);
  if (!Number.isFinite(num)) return str;
  const abs = Math.abs(num);
  if (abs >= 10_000) {
    const wan = num / 10_000;
    const formatted =
      Math.abs(wan) >= 100
        ? wan.toFixed(0)
        : Number(wan.toFixed(2)).toString().replace('.', ',');
    return `${formatted} Vạn`;
  }
  return num.toLocaleString('en-US');
}

function normalizeKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface ParsedMetaAndItems {
  meta: Record<string, string>;
  orderedMeta: Array<{ key: string; normKey: string; value: string }>;
  tokens: Array<{ tag: string; normTag: string; rest: string }>;
  plainLines: string[];
}

function parseBlockContent(rawLines: string[]): ParsedMetaAndItems {
  const meta: Record<string, string> = {};
  const orderedMeta: Array<{ key: string; normKey: string; value: string }> = [];
  const tokens: Array<{ tag: string; normTag: string; rest: string }> = [];
  const plainLines: string[] = [];

  for (const rawLine of rawLines) {
    const line = sanitizeTripleColonCardLine(rawLine).trim();
    if (!line) continue;

    const metaMatch = META_BRACKET_RE.exec(line);
    if (metaMatch) {
      const key = metaMatch[1].trim();
      const value = metaMatch[2].trim();
      const normKey = normalizeKey(key);
      meta[normKey] = value;
      orderedMeta.push({ key, normKey, value });
      continue;
    }

    const curlyMatch = CURLY_TOKEN_RE.exec(line);
    if (curlyMatch) {
      const tag = curlyMatch[1].trim();
      const rest = curlyMatch[2].trim();
      tokens.push({ tag, normTag: normalizeKey(tag), rest });
      continue;
    }

    plainLines.push(line);
  }

  return { meta, orderedMeta, tokens, plainLines };
}

function pickMeta(meta: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    const norm = normalizeKey(k);
    if (meta[norm]) return meta[norm];
  }
  return '';
}

function highlightWeiboText(text: string): React.ReactNode {
  const parts = text.split(/(#[^#\n]{1,42}#)/g);
  return parts.map((part, idx) =>
    part.startsWith('#') && part.endsWith('#') && part.length > 2 ? (
      <span key={idx} className="font-medium text-sky-400">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
}

function resolveIsImmortalCourtRenderMode(
  isImmortalCourt?: boolean,
  worldGenre?: string,
): boolean {
  if (typeof isImmortalCourt === 'boolean') return isImmortalCourt;
  if (worldGenre) return worldGenre === 'immortal_court';
  if (typeof document !== 'undefined') {
    return document.documentElement?.dataset?.arkWorldGenre === 'immortal_court';
  }
  return false;
}

function getImmortalCourtMessagingBadge(rawType?: string): string {
  const t = (rawType || '').trim().toLowerCase();
  if (t === 'email' || t === 'lk_letter') return 'Mật Hàm · Thư Tín';
  if (t === 'chat' || t === 'sms' || t === 'call' || t === 'lk_chat' || t === 'lk_phone') {
    return 'Truyền Âm Phù';
  }
  return 'Ngọc Giản Truyền Tin';
}

/* ============================================================================
 * 1. WECHAT CARD (:::wechat / :::chat)
 * ============================================================================ */
const WeChatCard = memo(function WeChatCard({
  lines,
  isImmortalCourt = false,
  cardType = 'wechat',
}: {
  lines: string[];
  isImmortalCourt?: boolean;
  cardType?: string;
}) {
  const parsed = parseBlockContent(lines);
  const ancientBadge = getImmortalCourtMessagingBadge(cardType);
  const rawContact = pickMeta(parsed.meta, [
    'Liên hệ',
    'Người gửi',
    'Nhóm',
    'Tiêu đề',
    'Contact',
  ]);
  const contact =
    isImmortalCourt && (!rawContact || /^(?:wechat|chat|tin\s*nhắn|sms|qq)$/i.test(rawContact))
      ? ancientBadge
      : rawContact || (isImmortalCourt ? ancientBadge : 'WeChat');

  type Bubble =
    | { kind: 'time'; text: string }
    | { kind: 'sent'; sender?: string; text: string }
    | { kind: 'received'; sender: string; text: string };

  const bubbles: Bubble[] = [];

  for (const tok of parsed.tokens) {
    if (
      tok.normTag === 'thoi gian' ||
      tok.normTag === 'time' ||
      tok.normTag === 'he thong'
    ) {
      if (tok.rest) bubbles.push({ kind: 'time', text: tok.rest });
      continue;
    }

    if (
      tok.normTag === 'gui' ||
      tok.normTag === 'toi' ||
      tok.normTag === 'me' ||
      tok.normTag === 'user' ||
      tok.normTag === 'sent'
    ) {
      const pipeIdx = tok.rest.indexOf('|');
      if (pipeIdx > 0) {
        const maybeSender = tok.rest.slice(0, pipeIdx).trim();
        const body = tok.rest.slice(pipeIdx + 1).trim();
        if (body && maybeSender.length <= 36) {
          bubbles.push({
            kind: 'sent',
            sender: /^(?:tôi|toi|me|user|bạn|ban)$/i.test(maybeSender)
              ? undefined
              : maybeSender,
            text: body,
          });
          continue;
        }
      }
      bubbles.push({ kind: 'sent', text: tok.rest });
      continue;
    }

    if (
      tok.normTag === 'nhan' ||
      tok.normTag === 'msg' ||
      tok.normTag === 'recv' ||
      tok.normTag === 'received'
    ) {
      const pipeIdx = tok.rest.indexOf('|');
      if (pipeIdx > 0) {
        const sender = tok.rest.slice(0, pipeIdx).trim();
        const body = tok.rest.slice(pipeIdx + 1).trim();
        bubbles.push({ kind: 'received', sender: sender || contact, text: body });
      } else {
        bubbles.push({ kind: 'received', sender: contact, text: tok.rest });
      }
      continue;
    }

    // Legacy fallback: {Mật Ong|Nội dung}
    bubbles.push({
      kind: 'received',
      sender: tok.tag,
      text: tok.rest,
    });
  }

  for (const plain of parsed.plainLines) {
    const colonMatch = /^([^:：]{1,24})\s*[:：]\s*(.+)$/.exec(plain);
    if (colonMatch) {
      const who = colonMatch[1].trim();
      const body = colonMatch[2].trim();
      if (/^(?:tôi|me|user|gửi)$/i.test(who)) {
        bubbles.push({ kind: 'sent', text: body });
      } else {
        bubbles.push({ kind: 'received', sender: who, text: body });
      }
    } else {
      bubbles.push({ kind: 'received', sender: contact, text: plain });
    }
  }

  if (isImmortalCourt) {
    return (
      <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-amber-400/30 bg-[#181410] shadow-md">
        {/* Ancient Jade Slip / Sound Transmission Talisman top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/20 bg-gradient-to-r from-[#241b13] via-[#1f1813] to-[#1a1510] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/35">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="truncate text-xs font-bold tracking-wide text-amber-100">
              {contact}
            </span>
          </div>
          <span className="shrink-0 rounded-md border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-amber-200/90">
            {ancientBadge}
          </span>
        </div>

        {/* Message area */}
        <div className="space-y-2.5 bg-[#15110e] px-3 py-3.5 sm:px-4">
          {bubbles.length === 0 ? (
            <div className="text-center text-xs italic text-amber-200/60">
              Đang khai mở {ancientBadge}...
            </div>
          ) : (
            bubbles.map((b, idx) => {
              if (b.kind === 'time') {
                return (
                  <div key={idx} className="flex justify-center py-0.5">
                    <span className="rounded-md border border-amber-400/15 bg-amber-500/[0.06] px-2 py-0.5 text-[10.5px] text-amber-200/75">
                      {b.text}
                    </span>
                  </div>
                );
              }
              if (b.kind === 'sent') {
                return (
                  <div key={idx} className="flex flex-col items-end">
                    {b.sender && (
                      <div className="mb-0.5 pr-1 text-[10.5px] font-semibold text-amber-300/80">
                        {b.sender}
                      </div>
                    )}
                    <div className="max-w-[84%] rounded-2xl rounded-tr-sm border border-emerald-400/30 bg-[#172b24] px-3 py-2 text-[13.5px] leading-relaxed font-medium text-amber-50 shadow-sm break-words [overflow-wrap:anywhere]">
                      {b.text}
                    </div>
                  </div>
                );
              }
              const initials = (b.sender || 'Ngọc').slice(0, 1).toUpperCase();
              return (
                <div key={idx} className="flex items-start gap-2">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/35">
                    {initials}
                  </div>
                  <div className="min-w-0 max-w-[82%]">
                    <div className="mb-0.5 text-[10.5px] font-semibold text-amber-200/75">
                      {b.sender}
                    </div>
                    <div className="rounded-2xl rounded-tl-sm border border-amber-300/20 bg-[#231c15] px-3 py-2 text-[13.5px] leading-relaxed text-amber-50/95 shadow-sm break-words [overflow-wrap:anywhere]">
                      {b.text}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-emerald-500/25 bg-[#121920] shadow-md">
      {/* WeChat top bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#1a242d] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#07c160]/20 text-[#07c160] ring-1 ring-[#07c160]/35">
            <MessageCircle className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-bold tracking-wide text-slate-100">
            {contact}
          </span>
        </div>
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
          WeChat
        </span>
      </div>

      {/* Message area */}
      <div className="space-y-2.5 bg-[#141c24] px-3 py-3.5 sm:px-4">
        {bubbles.length === 0 ? (
          <div className="text-center text-xs italic text-slate-400">
            Đang nhận tin nhắn WeChat...
          </div>
        ) : (
          bubbles.map((b, idx) => {
            if (b.kind === 'time') {
              return (
                <div key={idx} className="flex justify-center py-0.5">
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10.5px] text-slate-400">
                    {b.text}
                  </span>
                </div>
              );
            }
            if (b.kind === 'sent') {
              return (
                <div key={idx} className="flex flex-col items-end">
                  {b.sender && (
                    <div className="mb-0.5 pr-1 text-[10.5px] font-semibold text-emerald-300/80">
                      {b.sender}
                    </div>
                  )}
                  <div className="max-w-[84%] rounded-2xl rounded-tr-sm bg-[#95ec69] px-3 py-2 text-[13.5px] leading-relaxed font-medium text-slate-950 shadow-sm break-words [overflow-wrap:anywhere]">
                    {b.text}
                  </div>
                </div>
              );
            }
            const initials = (b.sender || 'W').slice(0, 1).toUpperCase();
            return (
              <div key={idx} className="flex items-start gap-2">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/30">
                  {initials}
                </div>
                <div className="min-w-0 max-w-[82%]">
                  <div className="mb-0.5 text-[10.5px] font-semibold text-slate-400">
                    {b.sender}
                  </div>
                  <div className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[13.5px] leading-relaxed text-slate-900 shadow-sm break-words [overflow-wrap:anywhere]">
                    {b.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 2. NOTIFICATION BANNER (:::notification)
 * ============================================================================ */
const NotificationCard = memo(function NotificationCard({
  lines,
  isImmortalCourt = false,
}: {
  lines: string[];
  isImmortalCourt?: boolean;
}) {
  const hadStrayBankSuffix = lines.some((ln) => STRAY_BANK_SUFFIX_LINE_RE.test(ln));
  const cleanedLines = lines.map((ln) => sanitizeTripleColonCardLine(ln));
  const parsed = parseBlockContent(cleanedLines);
  const rawAppName = pickMeta(parsed.meta, ['Ứng dụng', 'App', 'Nguồn', 'Nền tảng']);
  const title = pickMeta(parsed.meta, ['Tiêu đề', 'Title']);
  const content = pickMeta(parsed.meta, ['Nội dung', 'Content', 'Chi tiết']);
  const timeText = pickMeta(parsed.meta, ['Thời gian', 'Time']) || 'Vừa xong';

  const combinedText = `${rawAppName} ${title} ${content} ${parsed.plainLines.join(' ')}`;
  const isBankNotice =
    !isImmortalCourt &&
    (hadStrayBankSuffix ||
      /ngân\s*hàng|bank|biến\s*động\s*số\s*dư|tài\s*khoản\s*(?:đuôi|\d)|chuyển\s*khoản|hoàn\s*tiền|vietcombank|techcombank|mbbank|bidv|agribank|vpbank|tpbank|acb|sacombank|icbc|ccb|boc/i.test(
        combinedText,
      ));

  const normalizedRawApp = rawAppName.trim();
  const isGenericModernAppName =
    !normalizedRawApp ||
    /^(?:system|hệ\s*thống|thông\s*báo|thông\s*báo\s*hệ\s*thống|notification|alert|notice)$/i.test(
      normalizedRawApp,
    );
  const appName = isImmortalCourt
    ? isGenericModernAppName
      ? 'Thánh Chỉ · Thiên Cơ'
      : normalizedRawApp
    : normalizedRawApp ||
      (isBankNotice ? 'Thông Báo Ngân Hàng' : 'Thông Báo Hệ Thống');

  const extraMeta = parsed.orderedMeta.filter(
    (m) =>
      ![
        'ung dung',
        'app',
        'nguon',
        'nen tang',
        'tieu de',
        'title',
        'noi dung',
        'content',
        'chi tiet',
        'thoi gian',
        'time',
      ].includes(m.normKey),
  );

  const bodyLines = [
    ...(content ? [content] : []),
    ...parsed.plainLines,
    ...parsed.tokens.map((t) => `${t.tag}: ${t.rest}`),
  ];

  return (
    <div
      className={`my-3.5 w-full max-w-full overflow-hidden rounded-2xl border p-3.5 shadow-md ${
        isImmortalCourt
          ? 'border-amber-400/35 bg-gradient-to-br from-[#211612] via-[#1a1412] to-[#130f0d]'
          : isBankNotice
            ? 'border-emerald-400/30 bg-gradient-to-br from-[#0e1e1c] via-[#101c24] to-[#0c141d]'
            : 'border-amber-400/25 bg-gradient-to-br from-[#191c2b] to-[#111522]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ring-1 ${
              isBankNotice
                ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/35'
                : 'bg-amber-500/20 text-amber-300 ring-amber-400/35'
            }`}
          >
            {isBankNotice ? (
              <Landmark className="h-3.5 w-3.5" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
          </span>
          <span
            className={`truncate text-[11.5px] font-bold tracking-wide ${
              isBankNotice ? 'text-emerald-200' : 'text-amber-200'
            }`}
          >
            {appName}
          </span>
        </div>
        <span className="shrink-0 text-[10.5px] text-slate-400">{timeText}</span>
      </div>
      {title && (
        <div className="mb-1 text-[13.5px] font-bold text-slate-50 break-words">
          {title}
        </div>
      )}
      {extraMeta.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
          {extraMeta.map((m, idx) => (
            <span key={idx}>
              <span className="text-slate-400">{m.key}: </span>
              <span className="font-semibold text-slate-100">{m.value}</span>
            </span>
          ))}
        </div>
      )}
      {bodyLines.length > 0 && (
        <div className="space-y-1 text-[13px] leading-relaxed text-slate-200/95 break-words [overflow-wrap:anywhere]">
          {bodyLines.map((ln, idx) => (
            <p key={idx}>{ln}</p>
          ))}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 2B. SYSTEM PANEL CARD (:::system)
 * ============================================================================ */
const SystemPanelCard = memo(function SystemPanelCard({
  lines,
  isImmortalCourt = false,
}: {
  lines: string[];
  isImmortalCourt?: boolean;
}) {
  type SystemRow =
    | { kind: 'section'; text: string }
    | { kind: 'kv'; key: string; value: string }
    | { kind: 'numbered'; num: string; text: string }
    | { kind: 'bullet'; text: string }
    | { kind: 'text'; text: string };

  let headerTitle = isImmortalCourt ? 'THÁNH CHỈ · THIÊN CƠ' : 'BẢNG HỆ THỐNG';
  let headerSet = false;
  const rows: SystemRow[] = [];

  for (const rawLine of lines) {
    const trimmed = sanitizeTripleColonCardLine(rawLine).trim();
    if (!trimmed) continue;
    if (LEGACY_DIVIDER_LINE_RE.test(trimmed)) continue;

    // 【TITLE】 banner or 【Key: Value】 mission/system row (with optional bold/bullet/emoji prefix)
    const cleanLenticularLine = trimmed
      .replace(/^(?:[-•*▪▸▹►]\s+)?(?:\*{1,2}|_{1,2})?(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)?(?=【)/u, '')
      .replace(/(?<=】)(?:\*{1,2}|_{1,2})$/u, '')
      .trim();
    const fullBannerMatch = /^【([^】]+)】(.*)$/.exec(cleanLenticularLine);
    if (fullBannerMatch) {
      const innerTitle = fullBannerMatch[1].trim();
      const rest = fullBannerMatch[2]
        .replace(/^\*{1,2}|^_{1,2}|\*{1,2}$|_{1,2}$/g, '')
        .replace(/^[:：\s-]+/, '')
        .trim();
      const colonIdx = innerTitle.search(/[:：]/);
      if (colonIdx > 0 && !rest) {
        const k = innerTitle.slice(0, colonIdx).trim();
        const v = innerTitle.slice(colonIdx + 1).trim();
        if (k && k.length <= 38 && v) {
          rows.push({ kind: 'kv', key: k, value: v });
          continue;
        }
      }
      const isDingChime = /^(?:đinh|ting)[!！\s]/i.test(innerTitle);
      if (!headerSet && innerTitle && !rest && !isDingChime) {
        headerTitle = innerTitle;
        headerSet = true;
      } else if (isDingChime && !rest) {
        rows.push({ kind: 'text', text: innerTitle });
      } else {
        rows.push({ kind: 'section', text: innerTitle });
        if (rest) rows.push({ kind: 'text', text: rest });
      }
      continue;
    }

    // [Key|Value] bracket line (including [Thông Báo Kích Hoạt|...])
    const metaMatch = META_BRACKET_RE.exec(trimmed);
    if (metaMatch) {
      const k = metaMatch[1].trim();
      const v = metaMatch[2].trim();
      if (
        !headerSet &&
        /^(?:hệ\s*thống|tiêu\s*đề|title|ứng\s*dụng|tên)$/i.test(k) &&
        v
      ) {
        headerTitle = v;
        headerSet = true;
      } else if (
        !headerSet &&
        /^(?:thông\s*báo|cảnh\s*báo|kích\s*hoạt|nhiệm\s*vụ)/i.test(k)
      ) {
        headerTitle = k;
        headerSet = true;
        if (v) {
          rows.push({ kind: 'text', text: v });
        }
      } else {
        rows.push({ kind: 'kv', key: k, value: v });
      }
      continue;
    }

    // [Section Title] or [Key: Value]
    if (trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.length > 2) {
      const inner = trimmed.slice(1, -1).trim();
      const colonIdx = inner.search(/[:：]/);
      if (colonIdx > 0) {
        const k = inner.slice(0, colonIdx).trim();
        const v = inner.slice(colonIdx + 1).trim();
        if (k && v) {
          rows.push({ kind: 'kv', key: k, value: v });
          continue;
        }
      }
      if (!headerSet) {
        headerTitle = inner;
        headerSet = true;
      } else {
        rows.push({ kind: 'section', text: inner });
      }
      continue;
    }

    // Numbered list item: 1. ... / 2. ... / 3. ... / 4. ...
    const numMatch = /^(?:\*{1,2})?(\d{1,2})[.)、]\s*(.+)$/.exec(trimmed);
    if (numMatch) {
      rows.push({
        kind: 'numbered',
        num: numMatch[1],
        text: numMatch[2].replace(/^\*{1,2}|\*{1,2}$/g, '').trim(),
      });
      continue;
    }

    // Bullet item
    const bulletMatch = /^(?:[-•▪▸▹►→➤]|\*\s+)\s*(.+)$/.exec(trimmed);
    if (bulletMatch) {
      const bText = bulletMatch[1].trim();
      const bKv = /^([^:：]{1,30})[:：]\s+(.+)$/.exec(bText);
      if (bKv) {
        rows.push({
          kind: 'kv',
          key: bKv[1].replace(/^\*{1,2}|\*{1,2}$/g, '').trim(),
          value: bKv[2].trim(),
        });
      } else {
        rows.push({ kind: 'bullet', text: bText });
      }
      continue;
    }

    // Key: Value line (Ký chủ: ..., Cấp độ: ..., Nhánh ...: ...)
    const kvMatch =
      /^(?:\*{1,2})?([^:：.!?。！？"“”\n]{1,34})(?:\*{1,2})?\s*[:：]\s+(.+)$/.exec(
        trimmed,
      );
    if (kvMatch) {
      rows.push({
        kind: 'kv',
        key: kvMatch[1].replace(/^\*{1,2}|\*{1,2}$/g, '').trim(),
        value: kvMatch[2].trim(),
      });
      continue;
    }

    rows.push({ kind: 'text', text: trimmed });
  }

  if (rows.length === 0 && !headerSet) return null;

  const displayHeaderTitle =
    isImmortalCourt &&
    /^(?:bảng\s*hệ\s*thống|hệ\s*thống|system|thông\s*báo(?:\s*hệ\s*thống)?)$/i.test(
      headerTitle.trim(),
    )
      ? 'THÁNH CHỈ · THIÊN CƠ'
      : headerTitle;

  return (
    <div
      className={`my-3.5 w-full max-w-full overflow-hidden rounded-2xl border shadow-md ${
        isImmortalCourt
          ? 'border-amber-400/35 bg-gradient-to-br from-[#211612] via-[#1a1412] to-[#130f0d]'
          : 'border-cyan-400/30 bg-gradient-to-br from-[#0c192a] via-[#101a2e] to-[#0b1322]'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b px-3.5 py-2.5 ${
          isImmortalCourt
            ? 'border-amber-400/20 bg-amber-500/[0.10]'
            : 'border-cyan-400/15 bg-cyan-500/[0.08]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ring-1 ${
              isImmortalCourt
                ? 'bg-amber-500/20 text-amber-300 ring-amber-400/35'
                : 'bg-cyan-500/20 text-cyan-300 ring-cyan-400/35'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span
            className={`truncate text-xs font-bold tracking-wide ${
              isImmortalCourt ? 'text-amber-100' : 'text-cyan-200'
            }`}
          >
            {displayHeaderTitle}
          </span>
        </div>
        <span
          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider ${
            isImmortalCourt
              ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
              : 'border-cyan-400/25 bg-cyan-500/10 text-cyan-300 uppercase'
          }`}
        >
          {isImmortalCourt ? 'Thánh Chỉ · Thiên Cơ' : 'SYSTEM'}
        </span>
      </div>

      {rows.length > 0 && (
        <div className="space-y-1.5 p-3.5 text-[13px] leading-relaxed text-slate-200/95">
          {rows.map((row, idx) => {
            if (row.kind === 'section') {
              return (
                <div
                  key={idx}
                  className={`text-[12px] font-bold tracking-wide text-amber-300 ${
                    idx > 0 ? 'mt-2 border-t border-white/[0.07] pt-2' : ''
                  }`}
                >
                  【{row.text}】
                </div>
              );
            }
            if (row.kind === 'kv') {
              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-baseline gap-x-1.5 break-words [overflow-wrap:anywhere]"
                >
                  <span
                    className={`font-semibold ${
                      isImmortalCourt ? 'text-amber-300/90' : 'text-cyan-300/90'
                    }`}
                  >
                    {row.key}:
                  </span>
                  <span className="text-slate-100">{row.value}</span>
                </div>
              );
            }
            if (row.kind === 'numbered') {
              return (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 ring-1 ring-inset ring-white/[0.05]"
                >
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums ${
                      isImmortalCourt
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-cyan-500/20 text-cyan-200'
                    }`}
                  >
                    {row.num}
                  </span>
                  <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-slate-100">
                    {row.text}
                  </span>
                </div>
              );
            }
            if (row.kind === 'bullet') {
              return (
                <div
                  key={idx}
                  className="flex items-start gap-2 break-words [overflow-wrap:anywhere]"
                >
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      isImmortalCourt ? 'bg-amber-400/80' : 'bg-cyan-400/80'
                    }`}
                  />
                  <span className="min-w-0 flex-1 text-slate-200">{row.text}</span>
                </div>
              );
            }
            return (
              <p key={idx} className="break-words [overflow-wrap:anywhere] text-slate-200/95">
                {row.text}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 3. BANK BALANCE ALERT (:::bank)
 * ============================================================================ */
const BankCard = memo(function BankCard({ lines }: { lines: string[] }) {
  const parsed = parseBlockContent(lines);
  const bankName =
    pickMeta(parsed.meta, ['Ngân hàng', 'Bank']) || 'Ngân Hàng Trung Quốc';
  const category =
    pickMeta(parsed.meta, ['Thể loại', 'Loại giao dịch', 'Giao dịch']) ||
    'Biến động số dư';
  const amount = pickMeta(parsed.meta, ['Số tiền', 'Tiền', 'Biến động']) || '0';
  const balance = pickMeta(parsed.meta, ['Số dư', 'Số dư hiện tại', 'Balance']);
  const summary =
    pickMeta(parsed.meta, ['Tóm tắt', 'Nội dung', 'Ghi chú']) ||
    parsed.plainLines.join(' · ');

  const isNegative = amount.trim().startsWith('-');
  const isPositive = amount.trim().startsWith('+') || !isNegative;

  return (
    <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0e1e1c] via-[#101c24] to-[#0c141d] shadow-md">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-emerald-500/[0.08] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Landmark className="h-4 w-4 shrink-0 text-emerald-300" />
          <span className="truncate text-xs font-bold text-emerald-100">
            {bankName}
          </span>
        </div>
        <span className="shrink-0 rounded-md bg-white/[0.07] px-2 py-0.5 text-[10.5px] font-semibold text-slate-200">
          {category}
        </span>
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Số tiền biến động
          </span>
          <span
            className={`text-xl font-extrabold tabular-nums tracking-tight ${
              isNegative
                ? 'text-rose-300'
                : isPositive
                  ? 'text-emerald-300'
                  : 'text-slate-100'
            }`}
          >
            {/[¥$€£]|tệ|cny|vnd|vnđ|usd|krw|jpy|đ\b/i.test(amount)
              ? amount
              : `${amount} ¥`}
          </span>
        </div>

        {balance && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-xs ring-1 ring-inset ring-white/[0.06]">
            <span className="text-slate-400">Số dư khả dụng</span>
            <span className="font-bold tabular-nums text-slate-100">
              {/[¥$€£]|tệ|cny|vnd|vnđ|usd|krw|jpy|đ\b/i.test(balance)
                ? balance
                : `${balance} ¥`}
            </span>
          </div>
        )}

        {summary && (
          <div className="mt-2.5 border-t border-white/[0.07] pt-2 text-[12.5px] leading-relaxed text-slate-300 break-words">
            <span className="font-semibold text-slate-400">Tóm tắt: </span>
            {summary}
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 4. OFFICIAL CONTRACT DOCUMENT (:::contract)
 * ============================================================================ */
const ContractCard = memo(function ContractCard({
  lines,
  isImmortalCourt = false,
}: {
  lines: string[];
  isImmortalCourt?: boolean;
}) {
  const parsed = parseBlockContent(lines);
  const title =
    pickMeta(parsed.meta, ['Tiêu đề', 'Tên hợp đồng']) ||
    (isImmortalCourt ? 'Tấu Chương & Đạo Ước Triều Đình' : 'Hợp Đồng Sáng Tác & Bản Quyền');
  const partyA = pickMeta(parsed.meta, ['Bên A', 'Nền tảng', 'Bên lập']);
  const partyB = pickMeta(parsed.meta, ['Bên B', 'Tác giả', 'Bên nhận']);
  const signDate = pickMeta(parsed.meta, ['Ngày ký', 'Thời gian']);
  const note = pickMeta(parsed.meta, ['Ghi chú', 'Lưu ý']);

  const clauses: Array<{ num: string; text: string }> = [];
  for (const tok of parsed.tokens) {
    if (tok.normTag === 'dieu' || tok.normTag === 'khoan' || tok.normTag === 'clause') {
      const pipeIdx = tok.rest.indexOf('|');
      if (pipeIdx > 0) {
        clauses.push({
          num: tok.rest.slice(0, pipeIdx).trim(),
          text: tok.rest.slice(pipeIdx + 1).trim(),
        });
      } else {
        clauses.push({ num: String(clauses.length + 1), text: tok.rest });
      }
    } else {
      clauses.push({ num: tok.tag, text: tok.rest });
    }
  }
  for (const plain of parsed.plainLines) {
    clauses.push({ num: String(clauses.length + 1), text: plain });
  }

  return (
    <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-amber-300/30 bg-[#171620] shadow-md">
      <div className="border-b border-amber-300/20 bg-amber-500/[0.08] px-3.5 py-3 text-center">
        <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest text-amber-300">
          <FileSignature className="h-3.5 w-3.5" />
          <span>
            {isImmortalCourt
              ? 'Thánh Chỉ · Tấu Chương Triều Đình'
              : 'Văn Bản Hợp Đồng Chính Thức'}
          </span>
        </div>
        <h4 className="mt-1 text-sm font-extrabold text-amber-50 break-words">
          {title}
        </h4>
      </div>

      <div className="space-y-3 p-3.5 sm:p-4">
        {(partyA || partyB) && (
          <div className="grid grid-cols-1 gap-2 rounded-xl bg-white/[0.03] p-2.5 text-xs ring-1 ring-inset ring-white/[0.07] sm:grid-cols-2">
            {partyA && (
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  {isImmortalCourt ? 'Chấp Ấn · Bên Lập' : 'Bên A (Nền tảng)'}
                </div>
                <div className="mt-0.5 font-semibold text-slate-100 break-words">
                  {partyA}
                </div>
              </div>
            )}
            {partyB && (
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  {isImmortalCourt ? 'Phụng Chỉ · Bên Nhận' : 'Bên B (Tác giả)'}
                </div>
                <div className="mt-0.5 font-semibold text-slate-100 break-words">
                  {partyB}
                </div>
              </div>
            )}
          </div>
        )}

        {clauses.length > 0 && (
          <div className="space-y-2">
            {clauses.map((cl, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg bg-white/[0.025] px-2.5 py-2 text-[13px] leading-relaxed text-slate-200"
              >
                <span className="mt-0.5 shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-200">
                  Điều {cl.num}
                </span>
                <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                  {cl.text}
                </span>
              </div>
            ))}
          </div>
        )}

        {(signDate || note) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5 text-[11.5px] text-slate-400">
            {note && <span className="min-w-0 flex-1 italic">{note}</span>}
            {signDate && (
              <span className="shrink-0 font-semibold text-amber-200/90 tabular-nums">
                Ngày ký: {signDate}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 5. FORUM / BOOK REVIEW THREAD (:::forum)
 * ============================================================================ */
const ForumCard = memo(function ForumCard({ lines }: { lines: string[] }) {
  const parsed = parseBlockContent(lines);
  const category =
    pickMeta(parsed.meta, ['Chuyên mục', 'Diễn đàn', 'Khu vực']) ||
    'Khu Bình Luận Sách';
  const title =
    pickMeta(parsed.meta, ['Tiêu đề', 'Chủ đề']) || 'Thảo luận độc giả';
  const author =
    pickMeta(parsed.meta, ['Chủ thớt', 'Tác giả', 'ID']) || 'Độc giả ẩn danh';
  const timeText = pickMeta(parsed.meta, ['Thời gian', 'Time']) || 'Gần đây';
  const body = pickMeta(parsed.meta, ['Nội dung', 'Content']);
  const repliesCount = pickMeta(parsed.meta, ['Lượt phản hồi', 'Phản hồi', 'Trả lời']);
  const viewsCount = pickMeta(parsed.meta, ['Lượt xem', 'Xem']);

  const floors: Array<{ floor: string; user: string; text: string }> = [];
  for (const tok of parsed.tokens) {
    if (tok.normTag === 'lau' || tok.normTag === 'tang' || tok.normTag === 'floor') {
      const parts = tok.rest.split('|').map((p) => p.trim());
      if (parts.length >= 3) {
        floors.push({
          floor: parts[0],
          user: parts[1],
          text: parts.slice(2).join(' | '),
        });
      } else if (parts.length === 2) {
        floors.push({
          floor: String(floors.length + 1),
          user: parts[0],
          text: parts[1],
        });
      } else if (tok.rest) {
        floors.push({
          floor: String(floors.length + 1),
          user: 'Độc giả',
          text: tok.rest,
        });
      }
    } else {
      floors.push({
        floor: String(floors.length + 1),
        user: tok.tag,
        text: tok.rest,
      });
    }
  }

  for (const plain of parsed.plainLines) {
    const floorMatch = /^(\d+)[Ll]\s*[:：\-]?\s*(?:([^:：]{1,28})[:：]\s*)?(.+)$/.exec(
      plain,
    );
    if (floorMatch) {
      floors.push({
        floor: floorMatch[1],
        user: floorMatch[2]?.trim() || 'Độc giả',
        text: floorMatch[3].trim(),
      });
    } else if (!body) {
      floors.push({
        floor: String(floors.length + 1),
        user: 'Độc giả',
        text: plain,
      });
    }
  }

  return (
    <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#0e1726] shadow-md">
      {/* Forum header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-cyan-500/[0.08] px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-cyan-300">
          <MessageSquare className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{category}</span>
        </div>
        {(repliesCount || viewsCount) && (
          <div className="flex items-center gap-3 text-[11px] text-slate-400 tabular-nums">
            {repliesCount && (
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="h-3 w-3 text-cyan-400" />
                {formatWanNumber(repliesCount)}
              </span>
            )}
            {viewsCount && (
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3 w-3 text-slate-400" />
                {formatWanNumber(viewsCount)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main post */}
      <div className="p-3.5 sm:p-4">
        <h4 className="text-[14px] font-bold leading-snug text-slate-50 break-words">
          {title}
        </h4>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-semibold text-cyan-200">
            Chủ thớt: {author}
          </span>
          <span>·</span>
          <span>{timeText}</span>
        </div>

        {body && (
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200 break-words [overflow-wrap:anywhere]">
            {body}
          </p>
        )}

        {/* Floors list */}
        {floors.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-3">
            {floors.map((fl, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-white/[0.03] px-3 py-2 ring-1 ring-inset ring-white/[0.06]"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-cyan-200 truncate">
                    {fl.user}
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] font-bold text-slate-400">
                    #{fl.floor.replace(/[lL]$/i, '')}L
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-200/95 break-words [overflow-wrap:anywhere]">
                  {fl.text}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 6. WEIBO POST CARD (:::weibo)
 * ============================================================================ */
const WeiboCard = memo(function WeiboCard({ lines }: { lines: string[] }) {
  const parsed = parseBlockContent(lines);
  const username =
    pickMeta(parsed.meta, ['Tên người dùng', 'Tài khoản', 'Người dùng']) ||
    'Weibo';
  const verified = pickMeta(parsed.meta, ['Xác thực', 'Danh hiệu']);
  const content =
    pickMeta(parsed.meta, ['Nội dung', 'Bài viết']) ||
    parsed.plainLines.join('\n');
  const imageDesc = pickMeta(parsed.meta, ['Hình ảnh', 'Ảnh']);
  const shares = pickMeta(parsed.meta, ['Chia sẻ', 'Chuyển tiếp']) || '0';
  const commentsCount = pickMeta(parsed.meta, ['Bình luận']) || '0';
  const likes = pickMeta(parsed.meta, ['Lượt thích', 'Thích', 'Like']) || '0';

  const comments: Array<{ user: string; text: string; likes?: string }> = [];
  for (const tok of parsed.tokens) {
    if (tok.normTag === 'binh' || tok.normTag === 'cmt' || tok.normTag === 'comment') {
      const parts = tok.rest.split('|').map((p) => p.trim());
      if (parts.length >= 3) {
        comments.push({
          user: parts[0],
          text: parts[1],
          likes: parts[2],
        });
      } else if (parts.length === 2) {
        comments.push({ user: parts[0], text: parts[1] });
      } else if (tok.rest) {
        comments.push({ user: 'Cư dân mạng', text: tok.rest });
      }
    } else {
      comments.push({ user: tok.tag, text: tok.rest });
    }
  }

  return (
    <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-orange-400/25 bg-[#18141f] shadow-md">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-orange-500/[0.08] px-3.5 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-300">
          <Flame className="h-3.5 w-3.5" />
          <span>Weibo</span>
        </div>
        <span className="text-[10px] font-medium text-orange-200/75">
          Tin nóng cộng đồng
        </span>
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500/35 to-rose-500/30 text-xs font-extrabold text-orange-100 ring-1 ring-orange-400/40">
            {username.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="truncate text-[13.5px] font-bold text-slate-50">
                {username}
              </span>
              {verified && (
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
            </div>
            {verified && (
              <div className="truncate text-[11px] text-amber-200/80">
                {verified}
              </div>
            )}
          </div>
        </div>

        {content && (
          <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-100 break-words [overflow-wrap:anywhere]">
            {highlightWeiboText(content)}
          </p>
        )}

        {imageDesc && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
            <ImageIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-300" />
            <span className="break-words">{imageDesc}</span>
          </div>
        )}

        {/* Engagement bar */}
        <div className="mt-3 grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl bg-white/[0.03] py-2 text-center text-[11.5px] font-semibold text-slate-300 tabular-nums ring-1 ring-inset ring-white/[0.06]">
          <div className="flex items-center justify-center gap-1.5">
            <Repeat2 className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatWanNumber(shares)}</span>
          </div>
          <div className="flex items-center justify-center gap-1.5">
            <MessageCircle className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatWanNumber(commentsCount)}</span>
          </div>
          <div className="flex items-center justify-center gap-1.5">
            <Heart className="h-3.5 w-3.5 text-rose-400" />
            <span>{formatWanNumber(likes)}</span>
          </div>
        </div>

        {/* Comments */}
        {comments.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-2.5">
            {comments.map((cmt, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-2 rounded-lg bg-white/[0.025] px-2.5 py-2 text-[12.5px]"
              >
                <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                  <span className="font-semibold text-orange-200">
                    {cmt.user}:{' '}
                  </span>
                  <span className="text-slate-200">{cmt.text}</span>
                </div>
                {cmt.likes && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] text-slate-400 tabular-nums">
                    <ThumbsUp className="h-3 w-3" />
                    {formatWanNumber(cmt.likes)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 7. AUTHOR BACKEND DASHBOARD (:::dashboard)
 * ============================================================================ */
const DashboardCard = memo(function DashboardCard({
  lines,
}: {
  lines: string[];
}) {
  const parsed = parseBlockContent(lines);
  const platform =
    pickMeta(parsed.meta, ['Nền tảng', 'Platform']) || 'Hậu Đài Tác Gia';
  const workTitle =
    pickMeta(parsed.meta, ['Tác phẩm', 'Tiêu đề', 'Sách']) || 'Tác phẩm đang viết';
  const updatedAt = pickMeta(parsed.meta, ['Ngày cập nhật', 'Cập nhật', 'Thời gian']);
  const totalWords = pickMeta(parsed.meta, ['Tổng số chữ', 'Số chữ']);

  const collections = pickMeta(parsed.meta, ['Cất giữ', 'Sưu tầm', 'Thu tàng']);
  const recVotes = pickMeta(parsed.meta, ['Phiếu đề cử', 'Đề cử']);
  const monthlyVotes = pickMeta(parsed.meta, ['Phiếu tháng', 'Nguyệt phiếu', 'Vé tháng']);

  const avgSub = pickMeta(parsed.meta, [
    'Đặt mua trung bình',
    'Quân đính',
    'Đặt đọc bình quân',
  ]);
  const retention = pickMeta(parsed.meta, [
    'Tỷ lệ đọc tiếp',
    'Tỷ lệ đọc đuổi',
    'Tỷ lệ truy độc',
    'Truy độc',
  ]);
  const ranking = pickMeta(parsed.meta, ['Xếp hạng', 'Bảng xếp hạng']);

  const consumedKeys = new Set(
    [
      'Nền tảng',
      'Platform',
      'Tác phẩm',
      'Tiêu đề',
      'Sách',
      'Ngày cập nhật',
      'Cập nhật',
      'Thời gian',
      'Tổng số chữ',
      'Số chữ',
      'Cất giữ',
      'Sưu tầm',
      'Thu tàng',
      'Phiếu đề cử',
      'Đề cử',
      'Phiếu tháng',
      'Nguyệt phiếu',
      'Vé tháng',
      'Đặt mua trung bình',
      'Quân đính',
      'Đặt đọc bình quân',
      'Tỷ lệ đọc tiếp',
      'Tỷ lệ đọc đuổi',
      'Tỷ lệ truy độc',
      'Truy độc',
      'Xếp hạng',
      'Bảng xếp hạng',
    ].map(normalizeKey),
  );

  const extraPairs = parsed.orderedMeta.filter(
    (item) => !consumedKeys.has(item.normKey),
  );

  const secondaryRows: Array<{ label: string; value: string }> = [];
  if (avgSub) {
    secondaryRows.push({
      label: 'Đặt mua trung bình',
      value: formatWanNumber(avgSub),
    });
  }
  if (retention) {
    secondaryRows.push({ label: 'Tỷ lệ đọc tiếp', value: retention });
  }
  if (ranking) {
    secondaryRows.push({ label: 'Xếp hạng', value: ranking });
  }
  for (const extra of extraPairs) {
    secondaryRows.push({
      label: extra.key,
      value: formatWanNumber(extra.value),
    });
  }

  return (
    <div className="my-3.5 w-full max-w-full overflow-hidden rounded-2xl border border-teal-400/25 bg-gradient-to-br from-[#0c1a27] via-[#0e1a28] to-[#0a1320] shadow-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-teal-500/[0.09] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/35">
            <BarChart3 className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[10.5px] font-bold uppercase tracking-wider text-teal-300">
              {platform}
            </div>
            <div className="truncate text-[13px] font-bold text-slate-50">
              {workTitle}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-300 tabular-nums">
          {totalWords && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 font-semibold text-teal-100">
              <BookOpen className="h-3 w-3 text-teal-300" />
              {formatWanNumber(totalWords)} chữ
            </span>
          )}
          {updatedAt && (
            <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-slate-400">
              {updatedAt}
            </span>
          )}
        </div>
      </div>

      {/* 3 Big Metric Tiles */}
      <div className="p-3.5 sm:p-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-teal-400/20 bg-teal-500/[0.07] px-2.5 py-2.5 text-center">
            <div className="text-[10.5px] font-medium text-slate-400">
              Cất giữ
            </div>
            <div className="mt-1 text-base font-extrabold tabular-nums text-teal-200 sm:text-lg">
              {formatWanNumber(collections || '0')}
            </div>
          </div>
          <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.07] px-2.5 py-2.5 text-center">
            <div className="text-[10.5px] font-medium text-slate-400">
              Phiếu đề cử
            </div>
            <div className="mt-1 text-base font-extrabold tabular-nums text-sky-200 sm:text-lg">
              {formatWanNumber(recVotes || '0')}
            </div>
          </div>
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.07] px-2.5 py-2.5 text-center">
            <div className="text-[10.5px] font-medium text-slate-400">
              Phiếu tháng
            </div>
            <div className="mt-1 text-base font-extrabold tabular-nums text-amber-200 sm:text-lg">
              {formatWanNumber(monthlyVotes || '0')}
            </div>
          </div>
        </div>

        {/* Secondary rows */}
        {secondaryRows.length > 0 && (
          <div className="mt-3 divide-y divide-white/[0.06] rounded-xl bg-white/[0.025] px-3 ring-1 ring-inset ring-white/[0.06]">
            {secondaryRows.map((row, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <span className="flex items-center gap-1.5 text-slate-400">
                  <TrendingUp className="h-3 w-3 text-teal-400/75" />
                  <span>{row.label}</span>
                </span>
                <span className="text-right font-semibold tabular-nums text-slate-100">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {parsed.plainLines.length > 0 && (
          <div className="mt-2.5 space-y-1 text-xs leading-relaxed text-slate-300">
            {parsed.plainLines.map((ln, idx) => (
              <p key={idx}>{ln}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 8. AI WRITING ASSISTANT DIALOG (:::tangyuan & :::zhagao)
 * ============================================================================ */
const AssistantDialogCard = memo(function AssistantDialogCard({
  kind,
  lines,
}: {
  kind: 'tangyuan' | 'zhagao';
  lines: string[];
}) {
  const parsed = parseBlockContent(lines);
  const isTangyuan = kind === 'tangyuan';
  const assistantLabel = isTangyuan
    ? 'Trợ Lý Bánh Trôi (Thang Viên)'
    : 'Trợ Lý Bánh Rán';
  const assistantShort = isTangyuan ? 'Thang Viên' : 'Bánh Rán';
  const badgeEmoji = isTangyuan ? '🍡' : '🥐';

  type Msg = { side: 'ai' | 'user'; speaker: string; text: string };
  const messages: Msg[] = [];

  for (const tok of parsed.tokens) {
    if (
      tok.normTag === 'toi' ||
      tok.normTag === 'me' ||
      tok.normTag === 'user' ||
      tok.normTag === 'gui'
    ) {
      messages.push({ side: 'user', speaker: 'Bạn', text: tok.rest });
    } else if (
      tok.normTag === 'thang' ||
      tok.normTag === 'thang vien' ||
      tok.normTag === 'banh troi' ||
      tok.normTag === 'cao' ||
      tok.normTag === 'banh ran' ||
      tok.normTag === 'ai'
    ) {
      messages.push({
        side: 'ai',
        speaker: assistantShort,
        text: tok.rest,
      });
    } else {
      messages.push({ side: 'ai', speaker: tok.tag, text: tok.rest });
    }
  }

  for (const plain of parsed.plainLines) {
    const colonMatch = /^([^:：]{1,22})\s*[:：]\s*(.+)$/.exec(plain);
    if (colonMatch) {
      const who = colonMatch[1].trim();
      const body = colonMatch[2].trim();
      if (/^(?:tôi|me|user|bạn)$/i.test(who)) {
        messages.push({ side: 'user', speaker: 'Bạn', text: body });
      } else {
        messages.push({ side: 'ai', speaker: who, text: body });
      }
    } else {
      messages.push({ side: 'ai', speaker: assistantShort, text: plain });
    }
  }

  const theme = isTangyuan
    ? {
        shell: 'border-violet-400/28 bg-[#151427]',
        header: 'border-violet-400/20 bg-violet-500/[0.10] text-violet-200',
        aiBubble:
          'bg-violet-500/15 text-slate-100 ring-1 ring-inset ring-violet-400/25',
        userBubble:
          'bg-sky-500/25 text-sky-50 ring-1 ring-inset ring-sky-400/35',
        speakerColor: 'text-violet-300',
      }
    : {
        shell: 'border-amber-400/28 bg-[#1a1622]',
        header: 'border-amber-400/20 bg-amber-500/[0.10] text-amber-200',
        aiBubble:
          'bg-amber-500/14 text-slate-100 ring-1 ring-inset ring-amber-400/25',
        userBubble:
          'bg-emerald-500/22 text-emerald-50 ring-1 ring-inset ring-emerald-400/35',
        speakerColor: 'text-amber-300',
      };

  return (
    <div
      className={`my-3.5 w-full max-w-full overflow-hidden rounded-2xl border shadow-md ${theme.shell}`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b px-3.5 py-2.5 ${theme.header}`}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-bold tracking-wide">
          <span className="text-sm">{badgeEmoji}</span>
          <span className="truncate">{assistantLabel}</span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-85">
          <Sparkles className="h-3 w-3" />
          Trợ lý AI
        </span>
      </div>

      <div className="space-y-2.5 px-3 py-3 sm:px-4">
        {messages.length === 0 ? (
          <div className="text-xs italic text-slate-400">
            {assistantShort} đang suy nghĩ...
          </div>
        ) : (
          messages.map((m, idx) =>
            m.side === 'user' ? (
              <div key={idx} className="flex justify-end">
                <div
                  className={`max-w-[84%] rounded-2xl rounded-tr-sm px-3 py-2 text-[13.5px] leading-relaxed break-words [overflow-wrap:anywhere] ${theme.userBubble}`}
                >
                  {m.text}
                </div>
              </div>
            ) : (
              <div key={idx} className="flex items-start gap-2">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-sm ring-1 ring-white/[0.10]">
                  {badgeEmoji}
                </div>
                <div className="min-w-0 max-w-[84%]">
                  <div
                    className={`mb-0.5 text-[10.5px] font-bold ${theme.speakerColor}`}
                  >
                    {m.speaker}
                  </div>
                  <div
                    className={`rounded-2xl rounded-tl-sm px-3 py-2 text-[13.5px] leading-relaxed break-words [overflow-wrap:anywhere] ${theme.aiBubble}`}
                  >
                    {m.text}
                  </div>
                </div>
              </div>
            ),
          )
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 9. MANUSCRIPT / BOOK PAGE CARD (<novel_chapter> / :::novel)
 *    Eye-friendly warm charcoal paper (Dark) & aged parchment (Light)
 * ============================================================================ */
function renderNovelInlineText(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|“[^”\n]+?”|"[^"\n]+?")/g);
  return tokens.map((tok, idx) => {
    if (!tok) return null;
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong
          key={idx}
          className="font-semibold text-[#F4EFE6] [.light_&]:text-[#1A1816] [[data-theme=light]_&]:text-[#1A1816]"
        >
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em
          key={idx}
          className="italic text-[#D7D1C6] [.light_&]:text-[#44403A] [[data-theme=light]_&]:text-[#44403A]"
        >
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (
      (tok.startsWith('“') && tok.endsWith('”')) ||
      (tok.startsWith('"') && tok.endsWith('"'))
    ) {
      return (
        <span
          key={idx}
          className="text-[#F0ECE3] [.light_&]:text-[#1F1D1A] [[data-theme=light]_&]:text-[#1F1D1A]"
        >
          {tok}
        </span>
      );
    }
    return <React.Fragment key={idx}>{tok}</React.Fragment>;
  });
}

const NovelChapterCard = memo(function NovelChapterCard({
  lines,
}: {
  lines: string[];
}) {
  let chapterHeading = '';
  let chapterNumLabel = '';
  let bookSubtitle = '';
  const bodyParagraphs: string[] = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const trimmed = lines[idx].trim();
    if (!trimmed) continue;

    // Optional metadata brackets inside :::novel
    const metaMatch = META_BRACKET_RE.exec(trimmed);
    if (metaMatch) {
      const k = normalizeKey(metaMatch[1]);
      const v = metaMatch[2].trim();
      if (k === 'tieu de' || k === 'chuong' || k === 'title') {
        chapterHeading = v;
        const numProbe = /(?:Chương|Hồi)\s*(\d+)/i.exec(v);
        if (numProbe) chapterNumLabel = `CHƯƠNG ${numProbe[1]}`;
        continue;
      }
      if (k === 'tac pham' || k === 'sach' || k === 'ten sach') {
        bookSubtitle = v;
        continue;
      }
    }

    // Ignore manual end-of-chapter footer markers to avoid duplication
    if (LEGACY_CHAPTER_END_LINE_RE.test(trimmed)) {
      continue;
    }

    // Detect chapter title on the first non-empty line
    if (!chapterHeading && bodyParagraphs.length === 0) {
      const headingMatch = LEGACY_CHAPTER_HEADING_LINE_RE.exec(trimmed);
      if (headingMatch) {
        const cleanTitle = trimmed
          .replace(/^#{1,4}\s+/, '')
          .replace(/^[*_]+|[*_]+$/g, '')
          .trim();
        chapterHeading = cleanTitle;
        chapterNumLabel = `CHƯƠNG ${headingMatch[1]}`;
        continue;
      }
      if (/^#{1,4}\s+/.test(trimmed)) {
        chapterHeading = trimmed
          .replace(/^#{1,4}\s+/, '')
          .replace(/^[*_]+|[*_]+$/g, '')
          .trim();
        const numProbe = /(?:Chương|Hồi)\s*(\d+)/i.exec(chapterHeading);
        if (numProbe) chapterNumLabel = `CHƯƠNG ${numProbe[1]}`;
        continue;
      }
    }

    bodyParagraphs.push(trimmed);
  }

  const headerTag = chapterNumLabel
    ? `BẢN THẢO TIỂU THUYẾT · ${chapterNumLabel}`
    : 'BẢN THẢO TIỂU THUYẾT';

  return (
    <section
      aria-label={chapterHeading || 'Bản thảo tiểu thuyết'}
      className="my-4 w-full max-w-full overflow-hidden rounded-2xl border border-[#2E3340] border-l-[3px] border-l-[#C89D54]/45 bg-[#1B1E26] text-[#E2DDD5] shadow-[0_6px_24px_rgba(0,0,0,0.28)] [.light_&]:border-[#D8CEBE] [.light_&]:border-l-[#B3863B]/65 [.light_&]:bg-[#EFE9DA] [.light_&]:text-[#2C2A27] [[data-theme=light]_&]:border-[#D8CEBE] [[data-theme=light]_&]:border-l-[#B3863B]/65 [[data-theme=light]_&]:bg-[#EFE9DA] [[data-theme=light]_&]:text-[#2C2A27]"
    >
      {/* Subtle manuscript top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E3340]/85 bg-[#161920]/90 px-4 py-2.5 sm:px-6 [.light_&]:border-[#D8CEBE] [.light_&]:bg-[#E7DFCD] [[data-theme=light]_&]:border-[#D8CEBE] [[data-theme=light]_&]:bg-[#E7DFCD]">
        <div className="flex min-w-0 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#C89D54] [.light_&]:text-[#8A6124] [[data-theme=light]_&]:text-[#8A6124]">
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{headerTag}</span>
        </div>
        {bookSubtitle && (
          <span className="truncate text-[11px] font-medium text-[#9B968D] [.light_&]:text-[#6B6459] [[data-theme=light]_&]:text-[#6B6459]">
            《{bookSubtitle}》
          </span>
        )}
      </div>

      {/* Manuscript reading body */}
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        {chapterHeading && (
          <h3 className="mb-4 border-b border-[#2E3340]/70 pb-3 text-[16.5px] font-bold leading-snug tracking-tight text-[#E5C07B] sm:text-[18px] break-words [.light_&]:border-[#D8CEBE] [.light_&]:text-[#7A5117] [[data-theme=light]_&]:border-[#D8CEBE] [[data-theme=light]_&]:text-[#7A5117]">
            {chapterHeading}
          </h3>
        )}

        {bodyParagraphs.length === 0 ? (
          <p className="text-sm italic text-[#9A958C] [.light_&]:text-[#6B6459] [[data-theme=light]_&]:text-[#6B6459]">
            Đang gõ bản thảo...
          </p>
        ) : (
          <div className="space-y-3.5 text-[15.5px] leading-[1.86] tracking-[0.005em] sm:text-[16px]">
            {bodyParagraphs.map((para, idx) => {
              if (LEGACY_DIVIDER_LINE_RE.test(para)) {
                return (
                  <div
                    key={idx}
                    className="my-3 flex items-center justify-center gap-3 text-[11px] text-[#7D7870] [.light_&]:text-[#8D8477] [[data-theme=light]_&]:text-[#8D8477]"
                  >
                    <span className="h-px w-10 bg-[#2E3340] [.light_&]:bg-[#D8CEBE] [[data-theme=light]_&]:bg-[#D8CEBE]" />
                    <span>✦</span>
                    <span className="h-px w-10 bg-[#2E3340] [.light_&]:bg-[#D8CEBE] [[data-theme=light]_&]:bg-[#D8CEBE]" />
                  </div>
                );
              }
              return (
                <p
                  key={idx}
                  className="indent-6 break-words [overflow-wrap:anywhere] sm:indent-7"
                >
                  {renderNovelInlineText(para)}
                </p>
              );
            })}
          </div>
        )}

        {/* Subtle end-of-manuscript mark */}
        <div className="mt-5 flex items-center justify-center gap-3 border-t border-[#2E3340]/60 pt-3 text-[11.5px] italic tracking-wide text-[#9A958C] [.light_&]:border-[#D8CEBE] [.light_&]:text-[#6F685C] [[data-theme=light]_&]:border-[#D8CEBE] [[data-theme=light]_&]:text-[#6F685C]">
          <span>— Hết đoạn bản thảo —</span>
        </div>
      </div>
    </section>
  );
});

/* ============================================================================
 * SCENE STAMP CARD (lk_stamp / stamp)
 * ============================================================================ */
const StampCard = memo(function StampCard({ lines }: { lines: string[] }) {
  const parsed = parseBlockContent(lines);
  const chips: Array<{ icon: string; label?: string; value: string }> = [];
  const extraLines: string[] = [];

  for (const m of parsed.orderedMeta) {
    const kl = m.key.toLowerCase();
    const icon = /thời gian|giờ|ngày|time|date|năm/.test(kl)
      ? '🕒'
      : /địa điểm|vị trí|nơi|loc|place|cảnh/.test(kl)
        ? '📍'
        : /thời tiết|trời|khí hậu|weather/.test(kl)
          ? '🌤️'
          : '✦';
    chips.push({ icon, label: m.key, value: m.value });
  }

  for (const t of parsed.tokens) {
    chips.push({ icon: '✦', label: t.tag, value: t.rest });
  }

  const defaultIcons = ['🕒', '📍', '🌤️', '✦', '📅', '•'];
  if (parsed.plainLines.length === 1) {
    const parts = parsed.plainLines[0]
      .split(/\s*(?:\||｜|┃|·|•|—|–|\/{2,})\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2 && parts.length <= 6) {
      parts.forEach((part, idx) => {
        const kv = /^([^:：]{1,22})[:：]\s*(.+)$/.exec(part);
        if (kv) {
          chips.push({
            icon: defaultIcons[idx] || '✦',
            label: kv[1].trim(),
            value: kv[2].trim(),
          });
        } else {
          chips.push({ icon: defaultIcons[idx] || '•', value: part });
        }
      });
    } else if (parsed.plainLines[0].trim()) {
      chips.push({ icon: '📍', value: parsed.plainLines[0].trim() });
    }
  } else {
    for (const ln of parsed.plainLines) {
      const trimmed = ln.trim();
      if (!trimmed) continue;
      const kv = /^([^:：]{1,24})[:：]\s*(.+)$/.exec(trimmed);
      if (kv && trimmed.length <= 90) {
        chips.push({ icon: '✦', label: kv[1].trim(), value: kv[2].trim() });
      } else {
        extraLines.push(trimmed);
      }
    }
  }

  if (chips.length === 0 && extraLines.length === 0) return null;

  return (
    <div className="lkp-stamp ark-ui-island my-3.5 w-full max-w-full rounded-xl border border-amber-400/30 bg-gradient-to-r from-[#191611]/92 via-[#151824]/92 to-[#111726]/92 px-3.5 py-2.5 shadow-sm">
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-y-1">
          {chips.map((chip, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <span
                  className="mx-1.5 select-none text-amber-400/35"
                  aria-hidden="true"
                >
                  ·
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[12.5px] leading-snug text-amber-100/95">
                <span className="text-[12px] opacity-85" aria-hidden="true">
                  {chip.icon}
                </span>
                <span>
                  {chip.label && (
                    <span className="font-medium text-amber-300/80">
                      {chip.label}:{' '}
                    </span>
                  )}
                  {chip.value}
                </span>
              </span>
            </React.Fragment>
          ))}
        </div>
      )}
      {extraLines.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-amber-400/15 pt-2 text-[13px] leading-relaxed text-slate-200/90">
          {extraLines.map((ln, idx) => (
            <p key={idx} className="mb-0 break-words [overflow-wrap:anywhere]">
              {ln}
            </p>
          ))}
        </div>
      )}
    </div>
  );
});

const LK_FATE_LABEL_MAP: Record<string, string> = {
  lk_status: 'Cục diện & Trạng thái',
  lk_hud: 'Bảng trạng thái',
  lk_card: 'Thẻ thông tin',
  lk_note: 'Ghi chú',
  lk_memo: 'Ghi chép',
  lk_scene: 'Chuyển cảnh',
  lk_parallel: 'Tuyến ngầm song song',
  lk_undertone: 'Tuyến ngầm song song',
  lk_extra: 'Ngoại truyện',
  lk_sidestory: 'Ngoại truyện',
  lk_title: 'Hiệu ứng tiêu đề',
  lk_box: 'Khung nội dung',
  lk_banner: 'Tiêu đề cảnh',
};

const IMMORTAL_COURT_FATE_LABEL_MAP: Record<string, string> = {
  wechat: 'Ngọc Giản Truyền Tin',
  qq: 'Ngọc Giản Truyền Tin',
  lk_msg: 'Ngọc Giản Truyền Tin',
  chat: 'Truyền Âm Phù',
  sms: 'Truyền Âm Phù',
  call: 'Truyền Âm Phù',
  lk_chat: 'Truyền Âm Phù',
  lk_phone: 'Truyền Âm Phù',
  email: 'Mật Hàm · Thư Tín',
  lk_letter: 'Mật Hàm · Thư Tín',
  system: 'Thánh Chỉ · Thiên Cơ',
  notification: 'Thánh Chỉ · Thiên Cơ',
  notify: 'Thánh Chỉ · Thiên Cơ',
  alert: 'Thánh Chỉ · Thiên Cơ',
  notice: 'Thánh Chỉ · Thiên Cơ',
  lk_system: 'Thánh Chỉ · Thiên Cơ',
  lk_alert: 'Thánh Chỉ · Thiên Cơ',
  lk_notice: 'Thánh Chỉ · Thiên Cơ',
  lk_memo: 'Mật Lục',
  lk_note: 'Mật Lục',
  lk_diary: 'Mật Lục',
  memo: 'Mật Lục',
  note: 'Mật Lục',
  notes: 'Mật Lục',
  diary: 'Mật Lục',
  ghi_chep: 'Mật Lục',
  lk_status: 'Khí Vận & Triều Cục',
  lk_hud: 'Khí Vận & Triều Cục',
  lk_card: 'Ngọc Điệp · Hồ Sơ',
  lk_news: 'Thiên Cơ Bảng',
  news: 'Thiên Cơ Bảng',
};

/* ============================================================================
 * PARALLEL / UNDERTONE CARD (:::parallel / :::undertone / :::lk_parallel)
 * ============================================================================ */
const ParallelUndertoneCard = memo(function ParallelUndertoneCard({
  lines,
}: {
  lines: string[];
}) {
  const [expanded, setExpanded] = useState(false);
  const parsed = parseBlockContent(lines);
  const subtitle = pickMeta(parsed.meta, [
    'Tiêu đề',
    'Title',
    'Chủ đề',
    'Địa điểm',
    'Nhân vật',
  ]);
  const paragraphs = parsed.plainLines.filter(
    (ln) => !LEGACY_DIVIDER_LINE_RE.test(ln.trim()),
  );
  if (paragraphs.length === 0 && parsed.orderedMeta.length === 0) return null;

  return (
    <div className="lkp-parallel ark-ui-island my-3.5 w-full max-w-full overflow-hidden rounded-xl border border-cyan-400/25 bg-cyan-950/25 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex min-h-[42px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-cyan-400/10"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Globe className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
          <span className="text-xs font-semibold tracking-wide text-cyan-200 whitespace-nowrap">
            Tuyến ngầm song song
          </span>
          {subtitle ? (
            <span className="truncate text-xs text-cyan-300/80">
              · {subtitle}
            </span>
          ) : paragraphs.length > 0 ? (
            <span className="truncate text-xs text-cyan-300/75">
              · {paragraphs.length} đoạn diễn biến
            </span>
          ) : null}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-cyan-300/80">
          <span>{expanded ? 'Thu gọn' : 'Mở xem'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>
      {expanded && (
        <div className="space-y-2.5 border-t border-cyan-400/15 bg-[#0c1421]/70 px-3.5 py-3 text-[14.5px] leading-[1.75] text-slate-200/95">
          {parsed.orderedMeta.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 border-b border-cyan-400/12 pb-2 text-xs text-cyan-200/90">
              {parsed.orderedMeta.map((m, i) => (
                <span key={i}>
                  <span className="text-cyan-300/75">{m.key}: </span>
                  <span className="font-medium text-slate-100">{m.value}</span>
                </span>
              ))}
            </div>
          )}
          {paragraphs.map((ln, idx) => (
            <p key={idx} className="break-words [overflow-wrap:anywhere]">
              {renderNovelInlineText(ln)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * SIDE STORY / EXTRA CARD (:::extra / :::sidestory / :::ngoai_truyen)
 * ============================================================================ */
const SideStoryCard = memo(function SideStoryCard({
  lines,
}: {
  lines: string[];
}) {
  const [expanded, setExpanded] = useState(true);
  const parsed = parseBlockContent(lines);
  let title = pickMeta(parsed.meta, [
    'Tiêu đề',
    'Title',
    'Tên',
    'Chương',
    'Chủ đề',
  ]);
  const bodyLines = [...parsed.plainLines].filter(
    (ln) => !LEGACY_DIVIDER_LINE_RE.test(ln.trim()),
  );
  if (!title && bodyLines.length >= 2 && bodyLines[0].length <= 90) {
    const first = bodyLines[0].replace(/^#{1,4}\s+/, '').replace(/^\*{1,2}|\*{1,2}$/g, '').trim();
    if (first && !/["“”‘’]/.test(first)) {
      title = first;
      bodyLines.shift();
    }
  }
  if (!title && bodyLines.length === 0) return null;

  return (
    <div className="lkp-extra ark-ui-island my-3.5 w-full max-w-full overflow-hidden rounded-xl border border-indigo-400/30 bg-gradient-to-br from-[#16132a]/92 via-[#131729]/92 to-[#101424]/92 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex min-h-[42px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-indigo-400/10"
      >
        <div className="flex min-w-0 items-center gap-2">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="text-xs font-bold tracking-wide text-amber-200 whitespace-nowrap">
            Ngoại truyện
          </span>
          {title && (
            <span className="truncate text-xs font-medium text-indigo-200/90">
              · {title}
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-indigo-300/80">
          <span>{expanded ? 'Thu gọn' : 'Mở xem'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>
      {expanded && bodyLines.length > 0 && (
        <div className="space-y-2.5 border-t border-indigo-400/15 bg-[#0e1120]/70 px-4 py-3 text-[14.5px] leading-[1.8] text-slate-200/95">
          {bodyLines.map((ln, idx) => (
            <p key={idx} className="break-words [overflow-wrap:anywhere]">
              {renderNovelInlineText(ln)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * TITLE EFFECT CARD (:::title / :::title_card / :::header_effect / :::banner)
 * ============================================================================ */
const TitleEffectCard = memo(function TitleEffectCard({
  lines,
}: {
  lines: string[];
}) {
  const parsed = parseBlockContent(lines);
  let metaText = pickMeta(parsed.meta, [
    'Bối cảnh',
    'Thời gian',
    'Địa điểm',
    'Cảnh',
    'Meta',
    'Stamp',
    'Chương',
  ]);
  let mainTitle = pickMeta(parsed.meta, ['Tiêu đề', 'Title', 'Tên']);
  let subtitle = pickMeta(parsed.meta, ['Phụ đề', 'Subtitle', 'Mô tả']);

  const remaining: string[] = [];
  for (const ln of parsed.plainLines) {
    const trimmed = ln.trim();
    if (!trimmed || LEGACY_DIVIDER_LINE_RE.test(trimmed)) continue;
    const special = parseSpecialTitleEffectLine(trimmed);
    if (special && !mainTitle) {
      metaText = metaText || special.meta;
      mainTitle = special.title;
      continue;
    }
    remaining.push(
      trimmed
        .replace(/^#{1,4}\s+/, '')
        .replace(/^\*{1,2}(.+)\*{1,2}$/, '$1')
        .trim(),
    );
  }

  if (!mainTitle && remaining.length >= 2) {
    if (!metaText && SPECIAL_TITLE_META_SIGNAL_RE.test(remaining[0])) {
      metaText = remaining.shift() || '';
    }
    mainTitle = remaining.shift() || '';
    if (!subtitle && remaining.length > 0) {
      subtitle = remaining.join(' · ');
    }
  } else if (!mainTitle && remaining.length === 1) {
    mainTitle = remaining[0];
  } else if (!subtitle && remaining.length > 0) {
    subtitle = remaining.join(' · ');
  }

  if (!metaText && !mainTitle && !subtitle) return null;

  return (
    <div className="lkp-title-card ark-ui-island my-4 w-full max-w-full overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#1b1612]/95 via-[#151828]/95 to-[#101524]/95 px-4 py-3.5 text-center shadow-md">
      {metaText && (
        <div className="mb-1.5 flex items-center justify-center gap-2 text-[11.5px] font-medium tracking-wide text-amber-200/85">
          <span className="h-px w-6 bg-gradient-to-r from-transparent to-amber-400/50" />
          <span className="italic">{metaText}</span>
          <span className="h-px w-6 bg-gradient-to-l from-transparent to-amber-400/50" />
        </div>
      )}
      {mainTitle && (
        <div className="text-[17px] font-bold tracking-tight text-amber-50 sm:text-[18.5px] break-words">
          {mainTitle}
        </div>
      )}
      {subtitle && (
        <div className="mt-1 text-xs text-slate-300/85 break-words">
          {subtitle}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * GENERIC FALLBACK CARD (for any custom :::type)
 * ============================================================================ */
const GenericFateCard = memo(function GenericFateCard({
  type,
  lines,
  isImmortalCourt = false,
}: {
  type: string;
  lines: string[];
  isImmortalCourt?: boolean;
}) {
  const parsed = parseBlockContent(lines);
  const lowerType = type.trim().toLowerCase();
  let displayType =
    (isImmortalCourt ? IMMORTAL_COURT_FATE_LABEL_MAP[lowerType] : undefined) ||
    LK_FATE_LABEL_MAP[lowerType] ||
    (lowerType.startsWith('lk_')
      ? lowerType.replace(/^lk_/, '').replace(/[_-]+/g, ' ').trim() || 'Thẻ Kính Giới'
      : type);

  if (isImmortalCourt) {
    if (/^(?:ghi\s*ch[eé]p|ghi\s*ch[uú]|memo|note|nh[aậ]t\s*k[yý])$/i.test(displayType.trim())) {
      displayType = 'Mật Lục';
    } else if (/^(?:wechat|chat|tin\s*nh[aắ]n)$/i.test(displayType.trim())) {
      displayType = 'Ngọc Giản Truyền Tin';
    } else if (/^(?:system|h[eệ]\s*th[oố]ng|th[oô]ng\s*b[aá]o)$/i.test(displayType.trim())) {
      displayType = 'Thánh Chỉ · Thiên Cơ';
    }
  }

  return (
    <div
      className={`my-3.5 w-full max-w-full overflow-hidden rounded-2xl border shadow-md ${
        isImmortalCourt
          ? 'border-amber-400/30 bg-[#191512]'
          : 'border-slate-700/80 bg-[#121928]'
      }`}
    >
      <div
        className={`flex items-center gap-2 border-b px-3.5 py-2 text-xs font-bold tracking-wide ${
          isImmortalCourt
            ? 'border-amber-400/18 bg-amber-500/[0.08] text-amber-100'
            : 'border-white/[0.07] bg-white/[0.04] uppercase text-slate-200'
        }`}
      >
        {isImmortalCourt ? (
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
        ) : (
          <Building2 className="h-3.5 w-3.5 text-sky-300" />
        )}
        <span>{displayType}</span>
      </div>
      <div className="space-y-1.5 p-3.5 text-[13.5px] leading-relaxed text-slate-200">
        {parsed.orderedMeta.map((m, idx) => (
          <div key={`m_${idx}`} className="text-xs">
            <span className="font-semibold text-slate-400">{m.key}: </span>
            <span className="text-slate-100">{m.value}</span>
          </div>
        ))}
        {parsed.tokens.map((t, idx) => (
          <div key={`t_${idx}`}>
            <span
              className={`font-semibold ${
                isImmortalCourt ? 'text-amber-300' : 'text-sky-300'
              }`}
            >
              {t.tag}:{' '}
            </span>
            <span>{t.rest}</span>
          </div>
        ))}
        {parsed.plainLines.map((ln, idx) => (
          <p key={`p_${idx}`} className="break-words [overflow-wrap:anywhere]">
            {ln}
          </p>
        ))}
      </div>
    </div>
  );
});

export interface FateUiRendererProps {
  blocks: ParsedFateUiBlock[];
  isImmortalCourt?: boolean;
  worldGenre?: string;
}

export const FateUiRenderer = memo(function FateUiRenderer({
  blocks,
  isImmortalCourt,
  worldGenre,
}: FateUiRendererProps) {
  if (!blocks || blocks.length === 0) return null;
  const ancientCourt = resolveIsImmortalCourtRenderMode(
    isImmortalCourt,
    worldGenre,
  );

  return (
    <div className="w-full max-w-full space-y-2.5">
      {blocks.map((block, idx) => {
        const t = block.type.trim().toLowerCase();
        if (t === 'lk_stamp' || t === 'stamp') {
          return <StampCard key={idx} lines={block.rawLines} />;
        }
        if (isTitleEffectBlockType(t)) {
          return <TitleEffectCard key={idx} lines={block.rawLines} />;
        }
        if (isParallelBlockType(t)) {
          return <ParallelUndertoneCard key={idx} lines={block.rawLines} />;
        }
        if (isExtraStoryBlockType(t)) {
          return <SideStoryCard key={idx} lines={block.rawLines} />;
        }
        if (t === 'novel' || t === 'novel_chapter' || t === 'manuscript') {
          return <NovelChapterCard key={idx} lines={block.rawLines} />;
        }
        if (
          t === 'wechat' ||
          t === 'chat' ||
          (ancientCourt && (t === 'sms' || t === 'qq' || t === 'call' || t === 'email'))
        ) {
          return (
            <WeChatCard
              key={idx}
              lines={block.rawLines}
              isImmortalCourt={ancientCourt}
              cardType={t}
            />
          );
        }
        if (t === 'system') {
          return (
            <SystemPanelCard
              key={idx}
              lines={block.rawLines}
              isImmortalCourt={ancientCourt}
            />
          );
        }
        if (
          t === 'notification' ||
          t === 'notify' ||
          t === 'alert' ||
          t === 'notice'
        ) {
          return (
            <NotificationCard
              key={idx}
              lines={block.rawLines}
              isImmortalCourt={ancientCourt}
            />
          );
        }
        if (t === 'bank') {
          return <BankCard key={idx} lines={block.rawLines} />;
        }
        if (t === 'contract' || t === 'document') {
          return (
            <ContractCard
              key={idx}
              lines={block.rawLines}
              isImmortalCourt={ancientCourt}
            />
          );
        }
        if (t === 'forum' || t === 'lkn' || t === 'long_khong' || t === 'news') {
          return <ForumCard key={idx} lines={block.rawLines} />;
        }
        if (t === 'weibo') {
          return <WeiboCard key={idx} lines={block.rawLines} />;
        }
        if (t === 'dashboard' || t === 'stats' || t === 'backend' || t === 'hau_dai') {
          return <DashboardCard key={idx} lines={block.rawLines} />;
        }
        if (t === 'tangyuan' || t === 'thangyuan' || t === 'thang' || t === 'thang_vien') {
          return (
            <AssistantDialogCard
              key={idx}
              kind="tangyuan"
              lines={block.rawLines}
            />
          );
        }
        if (t === 'zhagao' || t === 'cao' || t === 'banh_ran') {
          return (
            <AssistantDialogCard
              key={idx}
              kind="zhagao"
              lines={block.rawLines}
            />
          );
        }
        return (
          <GenericFateCard
            key={idx}
            type={block.type}
            lines={block.rawLines}
            isImmortalCourt={ancientCourt}
          />
        );
      })}
    </div>
  );
});
