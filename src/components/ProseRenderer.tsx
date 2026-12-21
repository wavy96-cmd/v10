import React, {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronDown, ChevronUp, Globe, Sparkles } from 'lucide-react';
import {
  extractSpeakerPrefixFromLine,
  normalizeCharacterKey,
} from '../utils/characterUtils';
import { findMatchRanges } from '../utils/search';
import { normalizeFootballLevelUpHud } from '../utils/footballMvuHelper';
import {
  sanitizeFateUiSpeakerTokens,
  stripHiddenMvuTags,
  stripHiddenSceneAuditTags,
} from '../utils/saveParser';
import {
  applySillyTavernRegexRules,
  getEffectiveKinhGioiBookSkin,
  getSillyTavernRegexVersion,
  hasActiveLkpDisplayRegexRules,
  hasLkpHtmlMarkup,
  sanitizeMalformedLkFxTags,
  subscribeSillyTavernRegexRules,
  type KinhGioiSkinId,
} from '../utils/sillyTavernPreset';
import { CharacterNameBadge } from './CharacterNameBadge';
import {
  compileLkpDisplayHtml,
  extractFateUiPlaceholdersForLkp,
} from './ChatMessage';
import { FateUiBlock } from './FateUiBlock';
import {
  FateUiRenderer,
  findTripleColonBlockEnd,
  isExtraStoryBlockType,
  isParallelBlockType,
  isTitleEffectBlockType,
  normalizeTripleColonBoundaries,
  parseSpecialTitleEffectLine,
  parseTwoLineTitleEffect,
  preprocessFateUiAndTripleColons,
  sanitizeTripleColonCardLine,
  splitStoryIntoFateUiSegments,
} from './FateUiRenderer';

interface ProseRendererProps {
  text: string;
  highlightQuery?: string;
  isStreaming?: boolean;
  showRawTags?: boolean;
  emptyPlaceholder?: string;
  knownCharacterKeys?: Set<string>;
  mcNameKey?: string;
  prevFootballOvr?: number;
  knownFootballOvr?: number;
  useArkDefaultUI?: boolean;
  onCharacterClick?: (characterName: string) => void;
  openingSlot?: React.ReactNode;
  middleSlot?: React.ReactNode;
  endingSlot?: React.ReactNode;
}

const RAW_META_OPEN_TAG_RE =
  /<(?:lk_cot|tawa_cot|cot|thinking|thought|think|reasoning|reflection|analysis|plan|outline|draft|scratchpad|preset|meta|system)\b[^>]*>/gi;
const RAW_META_CLOSE_TAG_RE =
  /<\/(?:lk_cot|tawa_cot|cot|thinking|thought|think|reasoning|reflection|analysis|plan|outline|draft|scratchpad|preset|meta|system)\s*>/gi;

function updateMetaBlockDepth(
  line: string,
  currentDepth: number,
): {
  insideMeta: boolean;
  nextDepth: number;
} {
  if (!line.includes('<')) {
    return { insideMeta: currentDepth > 0, nextDepth: currentDepth };
  }
  const opens = (line.match(RAW_META_OPEN_TAG_RE) || []).length;
  const closes = (line.match(RAW_META_CLOSE_TAG_RE) || []).length;
  const insideMeta = currentDepth > 0 || opens > 0;
  const nextDepth = Math.max(0, currentDepth + opens - closes);
  return { insideMeta, nextDepth };
}

function renderWithHighlights(
  text: string,
  query: string | undefined,
  baseClass: string,
  keyPrefix: string,
): React.ReactNode {
  if (!query || !query.trim()) {
    return <span className={baseClass}>{text}</span>;
  }
  const ranges = findMatchRanges(text, query);
  if (!ranges.length) {
    return <span className={baseClass}>{text}</span>;
  }
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach(([start, end], i) => {
    if (start > cursor) {
      parts.push(
        <span key={`${keyPrefix}-t-${i}`} className={baseClass}>
          {text.slice(cursor, start)}
        </span>,
      );
    }
    parts.push(
      <mark
        key={`${keyPrefix}-m-${i}`}
        className="rounded bg-amber-400/25 px-0.5 text-amber-100"
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  });
  if (cursor < text.length) {
    parts.push(
      <span key={`${keyPrefix}-e`} className={baseClass}>
        {text.slice(cursor)}
      </span>,
    );
  }
  return parts;
}

const STRAY_INLINE_HTML_TAG_RE =
  /<\/?(?:span|lk_fx|lk_ruby|em|strong|b|i|u|s|mark|small|sub|sup|ruby|rt|rp|br)\b[^>]*>/gi;

function stripStrayInlineHtmlTags(text: string): string {
  if (!text || !text.includes('<')) return text;
  return text.replace(STRAY_INLINE_HTML_TAG_RE, '');
}

/**
 * Renders inline Markdown (**bold**, *italic*), Kính Giới inline spans (`<span class="lkp-dlg">`,
 * `<span class="lkp-fx">`, valid short `<lk_fx>`), `<lk_ruby>`, and quoted dialogue ("...", “...”, ‘...’).
 * Strips any stray/unclosed inline HTML tags so raw HTML never leaks onto the screen.
 */
function renderStyledRuns(
  segment: string,
  highlightQuery?: string,
  softenTrailing = false,
  baseTextClass = 'text-[#e8eff8]',
): React.ReactNode[] {
  let cleanSegment = sanitizeMalformedLkFxTags(segment);
  if (cleanSegment.includes('&lt;')) {
    cleanSegment = cleanSegment.replace(
      /&lt;span\b(?:(?!&gt;).)*?\bclass=(?:&quot;([a-zA-Z0-9_\s-]+)&quot;|&#0*39;([a-zA-Z0-9_\s-]+)&#0*39;|&#x0*27;([a-zA-Z0-9_\s-]+)&#x0*27;)(?:(?!&gt;).)*?&gt;((?:(?!&lt;\/?span\b)[\s\S])*?)&lt;\/span\s*&gt;/gi,
      (
        full,
        clsDq?: string,
        clsSq?: string,
        clsHex?: string,
        inner?: string,
      ) => {
        const cls = (clsDq ?? clsSq ?? clsHex ?? '').trim();
        if (!cls || !/\blkp-[a-z0-9_-]+\b/i.test(cls)) return full;
        return `<span class="${cls}">${inner ?? ''}</span>`;
      },
    );
  }

  const tokenRe =
    /(<lk_ruby\b[^>]*>[^<\n]*<\/lk_ruby\s*>|<lk_fx\b[^>]*>[^<\n]{1,200}<\/lk_fx\s*>|<span\b[^>]*class=(?:"[^"]*\blkp-dlg\b[^"]*"|'[^']*\blkp-dlg\b[^']*')[^>]*>[^<\n]*<\/span\s*>|<span\b[^>]*class=(?:"[^"]*\blkp-fx\b[^"]*"|'[^']*\blkp-fx\b[^']*')[^>]*>[^<\n]*<\/span\s*>|<(?:strong|b)\b[^>]*>[^<\n]*<\/(?:strong|b)\s*>|<(?:em|i)\b[^>]*>[^<\n]*<\/(?:em|i)\s*>|"[^"\n]+"|“[^”\n]+”|‘[^’\n]+’|\*\*[^*\n]+\*\*|\*(?!\s)[^*\n]+?(?<!\s)\*)/gi;
  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(cleanSegment)) !== null) {
    if (match.index > lastIdx) {
      const plainBefore = stripStrayInlineHtmlTags(
        cleanSegment.slice(lastIdx, match.index),
      );
      if (plainBefore) {
        nodes.push(
          <React.Fragment key={`a-${keyIdx}`}>
            {renderWithHighlights(
              plainBefore,
              highlightQuery,
              baseTextClass,
              `a-${keyIdx}`,
            )}
          </React.Fragment>,
        );
        keyIdx++;
      }
    }
    const tok = match[0];
    if (/^<lk_ruby\b/i.test(tok)) {
      const rubyMatch =
        /^<lk_ruby\b[^>]*?\brt=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))[^>]*>([^<\n]*)<\/lk_ruby\s*>$/i.exec(
          tok,
        );
      if (rubyMatch) {
        const rt = (rubyMatch[1] ?? rubyMatch[2] ?? rubyMatch[3] ?? '').trim();
        const base = (rubyMatch[4] || '').trim();
        if (base) {
          nodes.push(
            rt ? (
              <ruby
                key={`r-${keyIdx}`}
                className="mx-[1px] align-baseline text-slate-100"
              >
                {base}
                <rp className="sr-only"> (</rp>
                <rt className="px-0.5 text-[10px] font-normal leading-none tracking-tight text-sky-300/90 select-none">
                  {rt}
                </rt>
                <rp className="sr-only">)</rp>
              </ruby>
            ) : (
              <span key={`r-${keyIdx}`} className={baseTextClass}>
                {base}
              </span>
            ),
          );
        }
      }
    } else if (/^<span\b[^>]*\blkp-dlg\b/i.test(tok)) {
      const innerText = tok.replace(/^<span\b[^>]*>|<\/span\s*>$/gi, '');
      if (innerText) {
        nodes.push(
          <span key={`dlg-${keyIdx}`} className="lkp-dlg font-medium text-emerald-300">
            {renderWithHighlights(
              innerText,
              highlightQuery,
              'font-medium text-emerald-300',
              `dlg-${keyIdx}`,
            )}
          </span>,
        );
      }
    } else if (/^<(?:lk_fx\b|span\b[^>]*\blkp-fx\b)/i.test(tok)) {
      const innerText = tok
        .replace(/^<(?:lk_fx|span)\b[^>]*>|<\/(?:lk_fx|span)\s*>$/gi, '')
        .trim();
      if (innerText) {
        nodes.push(
          <span key={`fx-${keyIdx}`} className="lkp-fx font-semibold text-amber-200">
            {renderWithHighlights(
              innerText,
              highlightQuery,
              'font-semibold text-amber-200',
              `fx-${keyIdx}`,
            )}
          </span>,
        );
      }
    } else if (/^<(?:strong|b)\b/i.test(tok)) {
      const innerText = tok.replace(
        /^<(?:strong|b)\b[^>]*>|<\/(?:strong|b)\s*>$/gi,
        '',
      );
      if (innerText) {
        nodes.push(
          <React.Fragment key={`sb-${keyIdx}`}>
            {renderWithHighlights(
              innerText,
              highlightQuery,
              'font-semibold text-slate-100',
              `sb-${keyIdx}`,
            )}
          </React.Fragment>,
        );
      }
    } else if (/^<(?:em|i)\b/i.test(tok)) {
      const innerText = tok.replace(
        /^<(?:em|i)\b[^>]*>|<\/(?:em|i)\s*>$/gi,
        '',
      );
      if (innerText) {
        nodes.push(
          <React.Fragment key={`se-${keyIdx}`}>
            {renderWithHighlights(
              innerText,
              highlightQuery,
              'italic text-sky-200/90',
              `se-${keyIdx}`,
            )}
          </React.Fragment>,
        );
      }
    } else if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      nodes.push(
        <React.Fragment key={`b-${keyIdx}`}>
          {renderWithHighlights(
            tok.slice(2, -2),
            highlightQuery,
            'font-semibold text-slate-100',
            `b-${keyIdx}`,
          )}
        </React.Fragment>,
      );
    } else if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      nodes.push(
        <React.Fragment key={`i-${keyIdx}`}>
          {renderWithHighlights(
            tok.slice(1, -1),
            highlightQuery,
            'italic text-sky-200/90',
            `i-${keyIdx}`,
          )}
        </React.Fragment>,
      );
    } else {
      nodes.push(
        <React.Fragment key={`d-${keyIdx}`}>
          {renderWithHighlights(
            tok,
            highlightQuery,
            'font-medium text-emerald-300',
            `d-${keyIdx}`,
          )}
        </React.Fragment>,
      );
    }
    keyIdx++;
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < cleanSegment.length) {
    const rest = stripStrayInlineHtmlTags(cleanSegment.slice(lastIdx));
    if (!rest) return nodes;
    if (softenTrailing && !highlightQuery && rest.length > 4) {
      const tipLen = Math.min(6, rest.length);
      const midLen = Math.min(8, Math.max(0, rest.length - tipLen));
      const softLen = Math.min(14, Math.max(0, rest.length - tipLen - midLen));
      const headEnd = rest.length - tipLen - midLen - softLen;
      const softEnd = headEnd + softLen;
      const midEnd = softEnd + midLen;

      if (headEnd > 0) {
        nodes.push(
          <span
            key={`r-${keyIdx}-head`}
            className={`${baseTextClass} transition-colors duration-500 ease-out`}
          >
            {rest.slice(0, headEnd)}
          </span>,
        );
      }
      if (softLen > 0) {
        nodes.push(
          <span
            key={`r-${keyIdx}-soft`}
            className="text-[#e8eff8]/80 transition-colors duration-500 ease-out"
          >
            {rest.slice(headEnd, softEnd)}
          </span>,
        );
      }
      if (midLen > 0) {
        nodes.push(
          <span
            key={`r-${keyIdx}-mid`}
            className="text-[#e8eff8]/65 transition-colors duration-500 ease-out"
          >
            {rest.slice(softEnd, midEnd)}
          </span>,
        );
      }
      nodes.push(
        <span
          key={`r-${keyIdx}-tip`}
          className="text-[#e8eff8]/45 transition-colors duration-500 ease-out"
        >
          {rest.slice(midEnd)}
        </span>,
      );
    } else {
      nodes.push(
        <React.Fragment key={`r-${keyIdx}`}>
          {renderWithHighlights(
            rest,
            highlightQuery,
            `${baseTextClass} transition-colors duration-500 ease-out`,
            `r-${keyIdx}`,
          )}
        </React.Fragment>,
      );
    }
  }

  return nodes;
}

type ProseBlock =
  | {
      kind: 'paragraph';
      text: string;
      initialMetaDepth: number;
    }
  | {
      kind: 'hud_card';
      text: string;
    }
  | {
      kind: 'wave_mind';
      text: string;
      unclosed?: boolean;
    }
  | {
      kind: 'wave_parallel';
      text: string;
      unclosed?: boolean;
    }
  | {
      kind: 'fate_ui';
      text: string;
      unclosed?: boolean;
    }
  | {
      kind: 'extra_story';
      title?: string;
      text: string;
      unclosed?: boolean;
    }
  | {
      kind: 'title_card';
      meta?: string;
      title: string;
      subtitle?: string;
      unclosed?: boolean;
    }
  | {
      kind: 'lk_stamp';
      text: string;
      attrs?: Record<string, string>;
      unclosed?: boolean;
    }
  | {
      kind: 'lk_card';
      tagName: string;
      text: string;
      attrs?: Record<string, string>;
      unclosed?: boolean;
    };

const LK_PROSE_CONTROL_OR_INLINE_TAGS: ReadonlySet<string> = new Set([
  'lk_cot',
  'lk_review',
  'lk_ruby',
  'lk_fx',
  'lk_beat',
  'lk_wc',
]);

function parseProseLkAttrs(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!rawAttrs || !rawAttrs.trim()) return attrs;
  const attrRe =
    /([a-zA-Z_][a-zA-Z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'/>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(rawAttrs)) !== null) {
    const key = m[1].toLowerCase();
    const val = (m[2] ?? m[3] ?? m[4] ?? '').trim();
    if (val) attrs[key] = val;
  }
  return attrs;
}

const STRAY_PARALLEL_OR_MIND_TAG_RE =
  /(?:<|&lt;|＜)\s*\/?\s*(?:parallel(?:[\s_-]*world)?|wave[\s_-]*parallel|wave[\s_-]*mind|undertone|subtext|hidden[\s_-]*(?:line|plot)|an[\s_-]*tuyen|tuyen[\s_-]*(?:ngam|an)|song[\s_-]*song|extra|side[\s_-]*story|sidestory|omake|ngoai[\s_-]*truyen|phien[\s_-]*ngoai|title[\s_-]*card|header[\s_-]*effect|scene[\s_-]*title|chapter[\s_-]*title|banner)\b[^>&＞]*?(?:>|&gt;|＞)/gi;

/**
 * Extracts <wave_mind>...</wave_mind> inner-thought cards and <wave_parallel>/<parallel_world>
 * off-stage parallel-world cards cleanly before paragraph splitting, keeping multi-paragraph
 * content grouped inside a single collapsible card and guaranteeing no raw tag leaks into prose.
 */
const MIND_OR_PARALLEL_ENTRY_LINE_RE =
  /^\s*(?:[-*•>]\s*)?(?:#{1,4}\s*)?(?:\*\*[^*\n]{1,90}\*\*|\*[^*\n]{2,}\*$)/;

function findUnclosedSpecialBlockEnd(
  candidate: string,
  kind:
    | 'wave_mind'
    | 'wave_parallel'
    | 'extra_story'
    | 'title_card'
    | 'fate_ui'
    | 'lk_stamp'
    | 'lk_card',
  isStreaming: boolean,
): number {
  if (kind === 'lk_stamp' || kind === 'title_card') {
    const nlIdx = candidate.indexOf('\n');
    return nlIdx >= 0 ? nlIdx : candidate.length;
  }
  if (kind === 'fate_ui' || kind === 'lk_card' || kind === 'extra_story') {
    const boundaryMatch =
      /(?:^|\n)[ \t]*(?:\*{0,2}[\[【]\s*(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm(?:\s*song\s*song)?|Tuyến\s*song\s*song|Ẩn\s*tuyến|Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story)[^\]】]*[\]】]|:::[ \t]*[a-zA-Z0-9_-]+|⛰️?\s*\[THÁI\s*SƠ|⚽?\s*\[EA\s*(?:SPORTS\s*)?FC\s*26|🎮\s*\[EIDOLON)/i.exec(
        candidate,
      );
    return boundaryMatch ? boundaryMatch.index : candidate.length;
  }

  // Split into non-empty paragraphs keeping their exact start/end offsets
  const paraRe = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;
  const paragraphs: Array<{ text: string; start: number; end: number }> = [];
  let pm: RegExpExecArray | null;
  while ((pm = paraRe.exec(candidate)) !== null) {
    paragraphs.push({
      text: pm[0],
      start: pm.index,
      end: pm.index + pm[0].length,
    });
  }

  if (paragraphs.length === 0) return candidate.length;

  if (kind === 'wave_mind') {
    let accumulatedLen = 0;
    let lastMindEnd = paragraphs[0].end;

    // Single unsplit block edge case: bold character thought lines followed immediately by long plain prose on next single newline
    if (paragraphs.length === 1 && paragraphs[0].text.length > 700) {
      const single = paragraphs[0].text;
      const lines = single.split('\n');
      let lineOffset = paragraphs[0].start;
      let sawMindHeader = false;
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const trimmed = line.trim();
        const isHeaderOrThought = MIND_OR_PARALLEL_ENTRY_LINE_RE.test(trimmed);
        if (i === 0 && isHeaderOrThought) sawMindHeader = true;
        if (
          i > 0 &&
          sawMindHeader &&
          trimmed.length > 180 &&
          !isHeaderOrThought &&
          (!isStreaming || i < lines.length - 1)
        ) {
          return lineOffset;
        }
        if (isHeaderOrThought) sawMindHeader = true;
        lineOffset += line.length + 1;
      }
    }

    for (let i = 0; i < paragraphs.length; i += 1) {
      const p = paragraphs[i];
      const trimmed = p.text.trim();
      const firstLine = trimmed.split('\n')[0]?.trim() || '';
      const looksLikeMindEntry =
        MIND_OR_PARALLEL_ENTRY_LINE_RE.test(firstLine) ||
        trimmed
          .split('\n')
          .every((ln) => !ln.trim() || MIND_OR_PARALLEL_ENTRY_LINE_RE.test(ln.trim()));

      if (i === 0) {
        if (!isStreaming && trimmed.length > 650 && !looksLikeMindEntry) {
          return p.start;
        }
        accumulatedLen += trimmed.length;
        lastMindEnd = p.end;
        continue;
      }

      const hasDialogue = /[“”"«»]/.test(trimmed);
      const isClearlyMainProse =
        !looksLikeMindEntry &&
        (trimmed.length > 130 || hasDialogue || accumulatedLen > 520 || !isStreaming);

      if (isClearlyMainProse || accumulatedLen + trimmed.length > 1400) {
        return p.start;
      }

      accumulatedLen += trimmed.length;
      lastMindEnd = p.end;
    }
    return isStreaming ? candidate.length : lastMindEnd;
  }

  // wave_parallel: keep structured bold header / parallel blocks, stop before obvious non-parallel main narrative when not streaming at tail
  if (!isStreaming) {
    let lastParallelEnd = paragraphs[0].end;
    let totalParallelChars = 0;
    for (let i = 0; i < paragraphs.length; i += 1) {
      const p = paragraphs[i];
      const trimmed = p.text.trim();
      const firstLine = trimmed.split('\n')[0]?.trim() || '';
      const hasHeader = MIND_OR_PARALLEL_ENTRY_LINE_RE.test(firstLine);
      if (i >= 4 && !hasHeader && totalParallelChars > 900) {
        return p.start;
      }
      totalParallelChars += trimmed.length;
      lastParallelEnd = p.end;
    }
    return lastParallelEnd;
  }

  return candidate.length;
}

const HUD_EMOJI_LINE_RE =
  /^(?:⚽|🏟️|📅|⭐|⚡|🔥|💎|🌐|👔|💰|📊|❤️|🏠|🤝|📍|🕒|🏆|🎯|📈|👥|💵|🎮|🛡️|⚔️|🎒|📌|📋|🧬|💫|✍️?|💬|👤|🏢|📝|📖|🏅|🏷️?|🎭|💡|⛰️|⏳|🏛️|🧘|💠|🌿|🌟|📜|🥋|🎲|🔒|⏰|━)/u;

const HUD_TITLE_LINE_RE =
  /^(?:(?:⚽|✍️?|⛰️|🎮|📊|📋)\s*)?\[(?:THÁI\s*SƠ\s*LINH\s*GIỚI[^\]]*|EA\s*(?:SPORTS\s*)?FC\s*26[^\]]*HUD|KHỞI\s*ĐIỂM[^\]]*HUD|[^\]]*(?:TU\s*TIÊN\s*VRMMO\s*HUD|PLAYER\s+CAREER\s+HUD|HỒ\s+SƠ\s+TÁC\s+GIẢ|STATUS\s+HUD|BẢNG\s+TRẠNG\s+THÁI|THÔNG\s+TIN\s+HIỆN\s+TẠI)[^\]]*)\]/i;

const HUD_DIVIDER_RE = /^\s*[━─═]{3,}\s*$/;

const PROSE_PARALLEL_HEADER_RE =
  /^\s*(?:#{1,6}\s*)?(?:[*_~`>\s]*)(?:[\p{Extended_Pictographic}\uFE0F\s]*)?(?:(?:\*{1,2})?[\[【]\s*(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm(?:\s*song\s*song)?|Tuyến\s*song\s*song|Ẩn\s*tuyến|Tuyến\s*ẩn|Ám\s*tuyến|Song\s*song|Parallel(?:\s*(?:World|Line|Plot|Scene))?|Undertone)(?:\s*[^\]】]{0,40})?\s*[\]】](?:\*{1,2})?|(?:\*{1,2}|#{1,4}\s*)\s*(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm(?:\s*song\s*song)?|Tuyến\s*song\s*song|Ẩn\s*tuyến|Tuyến\s*ẩn|Ám\s*tuyến|Parallel(?:\s*(?:World|Line))?|Undertone)(?:\*{1,2})?)\s*[:：\-–—·]?\s*(.*)$/iu;

const PROSE_EXTRA_HEADER_RE =
  /^\s*(?:#{1,6}\s*)?(?:[*_~`>\s]*)(?:[\p{Extended_Pictographic}\uFE0F\s]*)?(?:(?:\*{1,2})?[\[【]\s*(?:Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story|Extra(?:\s*Story)?|Omake)(?:\s*[:：\-–—·]\s*([^\]】]{1,60})|\s+([^\]】]{1,40}))?\s*[\]】](?:\*{1,2})?|(?:\*{1,2}|#{1,4}\s*)\s*(?:Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story|Extra(?:\s*Story)?|Omake)(?:\s*[:：\-–—·]\s*([^\n*]{1,70}))?(?:\*{1,2})?)\s*[:：\-–—·]?\s*(.*)$/iu;

const PROSE_PARALLEL_BOUNDARY_RE =
  /^\s*(?:(?:🎮|⚽|📊|🏢|📋|🧭|🗓️|⛰️|✍️?|🌐|🌌|🔮|🧬|💼)\s*\[|\[\s*(?:EIDOLON|KAIRO|EA\s*SPORTS|THÁI\s*SƠ|KHỞI\s*ĐIỂM|REAL\s*WORLD|HOÀNG\s*THIÊN|MINH\s*KÍNH|TRÙNG\s*SÀO|TYCOON|KHÁC\s*BIỆT|BẢNG\s*TRẠNG\s*THÁI|HUD|Gợi\s*ý|Lựa\s*chọn)\b|<\/?(?:mvu_state|UpdateVariable|JSONPatch|lk_choices|wave_mind|wave_parallel|parallel|parallel_world|undertone|extra|sidestory|side_story|title|title_card|header_effect|inner_thought|visual_memory|story_image_prompts)\b)/iu;

const PROSE_DIVIDER_ONLY_RE = /^\s*(?:[-*_]{3,}|═{3,}|─{3,}|━{3,})\s*$/;

function cleanProseParallelBody(rawBody: string): string {
  const lines = String(rawBody || '').split(/\r?\n/);
  const cleaned: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (cleaned.length === 0) {
      if (!trimmed || PROSE_DIVIDER_ONLY_RE.test(trimmed)) continue;
      const redundantHeader = PROSE_PARALLEL_HEADER_RE.exec(lines[i]);
      if (redundantHeader) {
        const inlineRest = (redundantHeader[1] || '').trim();
        if (inlineRest) cleaned.push(inlineRest);
        continue;
      }
    }
    cleaned.push(lines[i]);
  }
  while (
    cleaned.length > 0 &&
    (!cleaned[cleaned.length - 1].trim() ||
      PROSE_DIVIDER_ONLY_RE.test(cleaned[cleaned.length - 1].trim()))
  ) {
    cleaned.pop();
  }
  return cleaned.join('\n').trim();
}

function isHudStatusParagraph(part: string): boolean {
  const trimmed = part.trim();
  if (!trimmed) return false;
  if (PROSE_PARALLEL_HEADER_RE.test(trimmed.split('\n')[0] || '')) {
    return false;
  }
  if (
    /⛰️?\s*\[THÁI\s*SƠ\s*LINH\s*GIỚI[^\]]*HUD\]/i.test(trimmed) ||
    /⚽?\s*\[EA\s*(?:SPORTS\s*)?FC\s*26\s*[·|]\s*PLAYER\s*CAREER\s*HUD\]/i.test(
      trimmed,
    ) ||
    /✍️?\s*\[KHỞI\s*ĐIỂM\s*[·|]\s*HỒ\s*SƠ\s+TÁC\s*GIẢ\s*&\s*SÁNG\s*TÁC\s*HUD\]/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  const lines = trimmed
    .split('\n')
    .map((ln) => ln.trim())
    .filter(Boolean);
  if (lines.length < 4) return false;
  const hudLineCount = lines.filter(
    (ln) => HUD_EMOJI_LINE_RE.test(ln) || HUD_TITLE_LINE_RE.test(ln),
  ).length;
  return hudLineCount >= 4 && hudLineCount / lines.length >= 0.6;
}

function buildProseHudSummary(lines: string[]): { title: string; summary: string } {
  const nonDivider = lines.map((l) => l.trim()).filter((l) => l && !HUD_DIVIDER_RE.test(l));
  const joined = nonDivider.join('\n');
  const isXianxiaHud =
    /THÁI\s*SƠ\s*LINH\s*GIỚI|TU\s*TIÊN\s*VRMMO/i.test(joined) ||
    (/Cảnh\s*giới\s*[:：]/i.test(joined) && /Linh\s*lực|Linh\s*thạch|Tứ\s*Căn\s*Cơ/i.test(joined));

  if (isXianxiaHud) {
    const realmMatch = /Cảnh\s*giới\s*[:：]\s*([^|\n]+)/i.exec(joined);
    const manaMatch = /Linh\s*lực\s*[:：]?\s*(\d+\s*\/\s*\d+)/i.exec(joined);
    const stonesMatch = /Linh\s*thạch\s*[:：]\s*([^|\n]+)/i.exec(joined);
    const parts = [
      realmMatch ? realmMatch[1].trim() : '',
      manaMatch ? `Linh lực ${manaMatch[1].replace(/\s+/g, '')}` : '',
      stonesMatch ? stonesMatch[1].trim() : '',
    ].filter(Boolean);
    return {
      title: '⛰️ Bảng Trạng Thái & HUD Tu Tiên',
      summary: parts.join(' · '),
    };
  }

  const headerLine = nonDivider.find((ln) => HUD_TITLE_LINE_RE.test(ln));
  const title = headerLine
    ? headerLine.replace(/[*_[\]]/g, '').replace(/\s+/g, ' ').trim()
    : '📊 Bảng Trạng Thái & HUD';
  const snippets: string[] = [];
  for (const ln of nonDivider) {
    if (ln === headerLine) continue;
    const cleaned = ln
      .replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '')
      .split('|')[0]
      .trim();
    if (!cleaned || cleaned.length < 3) continue;
    snippets.push(cleaned);
    if (snippets.length >= 2) break;
  }
  return { title, summary: snippets.join(' · ') };
}

function stripResidualFenceWrappers(raw: string, isStreaming = false): string {
  let out = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(
      /(^|\n)[ \t]*```(?:markdown|md|text|txt|plaintext|plain|hud|status)?[ \t]*\n([\s\S]*?)\n[ \t]*```[ \t]*(?=\n|$)/gi,
      '$1$2',
    )
    .replace(
      /(^|\n)[ \t]*```(?:markdown|md|text|txt|plaintext|plain|hud|status)?[ \t]*(?=\n|$)/gi,
      '$1',
    )
    .replace(
      /(^|\n)[ \t]*```(?:markdown|md|text|txt|plaintext|plain|hud|status)[ \t]+/gi,
      '$1',
    )
    .replace(/[ \t]*```[ \t]*(?=\n|$)/g, '');

  if (isStreaming) {
    out = out.replace(/(^|\n)[ \t]*`{1,3}(?:[a-zA-Z]{0,12})?[ \t]*$/, '$1');
  }
  return out;
}

/**
 * Extracts <wave_mind>...</wave_mind> inner-thought cards and <wave_parallel>/<parallel_world>
 * off-stage parallel-world cards cleanly before paragraph splitting, keeping multi-paragraph
 * content grouped inside a single collapsible card and guaranteeing no raw tag leaks into prose.
 */
function parseProseBlocks(
  rawText: string,
  isStreaming = false,
  prevFootballOvr?: number,
  knownFootballOvr?: number,
  showRawTags = false,
  useArkDefaultUI = true,
): ProseBlock[] {
  const mvuSafeInput = showRawTags
    ? stripHiddenSceneAuditTags(String(rawText || ''), { isStreaming })
    : stripHiddenMvuTags(String(rawText || ''), { isStreaming });
  const hudSafeInput = isStreaming
    ? mvuSafeInput
    : normalizeFootballLevelUpHud(mvuSafeInput, prevFootballOvr, {
        knownSyncedOvr: knownFootballOvr,
      }).text;
  const unfencedInput = stripResidualFenceWrappers(hudSafeInput, isStreaming);
  const fateCleanInput = showRawTags
    ? unfencedInput
    : sanitizeMalformedLkFxTags(
        preprocessFateUiAndTripleColons(
          sanitizeFateUiSpeakerTokens(unfencedInput, { isStreaming }),
        ),
      );
  let normalizedInput = fateCleanInput
    .replace(
      /(?:`+|\*\*|__)\s*(?:<|&lt;|＜)\s*(\/?)\s*(?:parallel(?:[\s_-]*world)?|wave[\s_-]*parallel|undertone|subtext|hidden[\s_-]*(?:line|plot)|an[\s_-]*tuyen|tuyen[\s_-]*(?:ngam|an)|song[\s_-]*song)\b[^>&＞]*?(?:>|&gt;|＞)\s*(?:`+|\*\*|__)/gi,
      (_m, slash: string) => (slash ? '</wave_parallel>' : '<wave_parallel>'),
    )
    .replace(
      /(?:<|&lt;|＜)\s*(\/?)\s*(?:parallel(?:[\s_-]*world)?|wave[\s_-]*parallel|undertone|subtext|hidden[\s_-]*(?:line|plot)|an[\s_-]*tuyen|tuyen[\s_-]*(?:ngam|an)|song[\s_-]*song)\b[^>&＞]*?(?:>|&gt;|＞)/gi,
      (_m, slash: string) => (slash ? '</wave_parallel>' : '<wave_parallel>'),
    )
    .replace(
      /(?:`+|\*\*|__)?\s*(?:<|&lt;|＜)\s*(\/?)\s*wave[\s_-]*mind\b[^>&＞]*?(?:>|&gt;|＞)\s*(?:`+|\*\*|__)?/gi,
      (_m, slash: string) => (slash ? '</wave_mind>' : '<wave_mind>'),
    )
    .replace(/(?:<wave_parallel>\s*){2,}/gi, '<wave_parallel>\n')
    .replace(/(?:\s*<\/wave_parallel>){2,}/gi, '\n</wave_parallel>')
    .replace(/(?:<wave_mind>\s*){2,}/gi, '<wave_mind>\n')
    .replace(/(?:\s*<\/wave_mind>){2,}/gi, '\n</wave_mind>');

  const SPECIAL_SEMANTIC_XML_TAG_RE_SRC =
    'lk_[a-z0-9_-]+|extra|sidestory|side_story|side-story|omake|ngoai_truyen|ngoai-truyen|phien_ngoai|phien-ngoai|title|title_card|title-card|header_effect|header-effect|scene_title|chapter_title|banner';

  if (
    !showRawTags &&
    new RegExp(`(?:<|&lt;)\\s*\\/?(?:${SPECIAL_SEMANTIC_XML_TAG_RE_SRC})\\b`, 'i').test(
      normalizedInput,
    )
  ) {
    normalizedInput = normalizedInput
      .replace(/<!--\s*lk_[\s\S]*?-->/gi, '')
      .replace(/<lk_review\b[^>]*>[\s\S]*?<\/lk_review\s*>/gi, '')
      .replace(
        new RegExp(
          `(?:\`+|\\*\\*|__)[ \\t]*(<(\\/?)(${SPECIAL_SEMANTIC_XML_TAG_RE_SRC})\\b[^>]*>)[ \\t]*(?:\`+|\\*\\*|__)`,
          'gi',
        ),
        (_m, fullTag: string, _slash: string, tagName: string) =>
          LK_PROSE_CONTROL_OR_INLINE_TAGS.has(tagName.toLowerCase())
            ? _m
            : fullTag,
      )
      .replace(
        new RegExp(
          `&lt;(\\/?)(${SPECIAL_SEMANTIC_XML_TAG_RE_SRC})\\b((?:(?!&gt;).)*?)(\\/?)\\s*&gt;`,
          'gi',
        ),
        (_m, slash: string, tagName: string, attrs: string, selfClose: string) => {
          if (LK_PROSE_CONTROL_OR_INLINE_TAGS.has(tagName.toLowerCase())) return _m;
          const decodedAttrs = attrs
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&amp;/g, '&');
          return `<${slash}${tagName}${decodedAttrs}${selfClose}>`;
        },
      );
  }

  if (!normalizedInput.trim()) return [];

  const blocks: ProseBlock[] = [];
  let depth = 0;

  const pushPlainParagraphChunk = (subChunk: string) => {
    const rawParts = subChunk
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of rawParts) {
      if (isHudStatusParagraph(part)) {
        blocks.push({ kind: 'hud_card', text: part });
        continue;
      }
      if (!showRawTags) {
        const partLines = part.split('\n');
        let lineBuf: string[] = [];
        const flushLineBuf = () => {
          const joined = lineBuf.join('\n').trim();
          lineBuf = [];
          if (!joined) return;
          const initialMetaDepth = depth;
          for (const ln of joined.split('\n')) {
            depth = updateMetaBlockDepth(ln, depth).nextDepth;
          }
          blocks.push({ kind: 'paragraph', text: joined, initialMetaDepth });
        };

        let li = 0;
        while (li < partLines.length) {
          const singleTitle = parseSpecialTitleEffectLine(partLines[li]);
          if (singleTitle) {
            flushLineBuf();
            blocks.push({
              kind: 'title_card',
              meta: singleTitle.meta,
              title: singleTitle.title,
            });
            li += 1;
            continue;
          }
          const twoLineTitle = parseTwoLineTitleEffect(
            partLines[li],
            partLines[li + 1],
          );
          if (twoLineTitle) {
            flushLineBuf();
            blocks.push({
              kind: 'title_card',
              meta: twoLineTitle.meta,
              title: twoLineTitle.title,
            });
            li += 2;
            continue;
          }
          lineBuf.push(partLines[li]);
          li += 1;
        }
        flushLineBuf();
        continue;
      }
      const initialMetaDepth = depth;
      const lines = part.split('\n');
      for (const ln of lines) {
        depth = updateMetaBlockDepth(ln, depth).nextDepth;
      }
      blocks.push({ kind: 'paragraph', text: part, initialMetaDepth });
    }
  };

  const pushPlainWithStandaloneContainers = (subChunk: string) => {
    const normalizedSub = normalizeTripleColonBoundaries(subChunk);
    if (showRawTags || !normalizedSub.includes(':::')) {
      pushPlainParagraphChunk(normalizedSub);
      return;
    }

    const lines = normalizedSub.split('\n');
    let plainBuf: string[] = [];

    const openRe =
      /^[ \t]*(?:`+|\*\*|__)?:::[ \t]*([a-zA-Z0-9_-]+)(?:[ \t]+(.*?))?(?:`+|\*\*|__)?[ \t]*$/;
    const closeRe = /^[ \t]*(?:`+|\*\*|__)?:::[ \t]*$/;

    const flushPlain = () => {
      const joined = plainBuf.join('\n').trim();
      plainBuf = [];
      if (joined) pushPlainParagraphChunk(joined);
    };

    let idx = 0;
    while (idx < lines.length) {
      const line = lines[idx];
      const openMatch = openRe.exec(line);
      if (openMatch) {
        const type = openMatch[1];
        flushPlain();
        const inlineRest = (openMatch[2] || '').trim();
        if (inlineRest && /[ \t]*:::[ \t]*$/.test(inlineRest)) {
          const singleBody = sanitizeTripleColonCardLine(
            inlineRest.replace(/[ \t]*:::[ \t]*$/, '').trim(),
          );
          if (singleBody) {
            blocks.push({
              kind: 'fate_ui',
              text: `:::${type}\n${singleBody}\n:::`,
              unclosed: false,
            });
          }
          idx += 1;
          continue;
        }

        const cardLines: string[] = [];
        if (inlineRest) {
          cardLines.push(sanitizeTripleColonCardLine(inlineRest));
        }
        const { endIndex, closedExplicitly } = findTripleColonBlockEnd(
          lines,
          idx + 1,
          type,
          (ln) => PROSE_PARALLEL_BOUNDARY_RE.test(ln),
        );
        for (let k = idx + 1; k < endIndex; k += 1) {
          cardLines.push(sanitizeTripleColonCardLine(lines[k]));
        }
        const body = cardLines.join('\n').trim();
        const isStreamingTail =
          isStreaming && !closedExplicitly && endIndex >= lines.length;
        if (body || isStreamingTail) {
          blocks.push({
            kind: 'fate_ui',
            text: `:::${type}\n${body}${isStreamingTail ? '' : '\n:::'}`,
            unclosed: isStreamingTail,
          });
        }
        idx = closedExplicitly ? endIndex + 1 : endIndex;
        continue;
      }

      if (closeRe.test(line)) {
        idx += 1;
        continue;
      }

      plainBuf.push(line);
      idx += 1;
    }

    flushPlain();
  };

  const pushProseChunk = (chunk: string) => {
    const cleanedChunk = chunk.replace(STRAY_PARALLEL_OR_MIND_TAG_RE, '');
    if (
      !showRawTags &&
      /(?:Thế\s*giới\s*song\s*song|Sổ\s*tuyến\s*ẩn|Tuyến\s*ngầm|Tuyến\s*song\s*song|Ẩn\s*tuyến|Tuyến\s*ẩn|Ám\s*tuyến|Song\s*song|Parallel|Undertone|Ngoại\s*truyện|Phiên\s*ngoại|Side\s*Story|Extra|Omake)/i.test(
        cleanedChunk,
      )
    ) {
      const lines = cleanedChunk.split('\n');
      let plainBuf: string[] = [];
      let sectionKind: 'parallel' | 'extra' | null = null;
      let sectionTitle = '';
      let sectionBuf: string[] = [];

      const flushPlainBuf = () => {
        const joined = plainBuf.join('\n').trim();
        plainBuf = [];
        if (joined) pushPlainWithStandaloneContainers(joined);
      };

      const flushSectionBuf = () => {
        if (!sectionKind) return;
        const kind = sectionKind;
        const title = sectionTitle;
        const body = cleanProseParallelBody(sectionBuf.join('\n'));
        sectionKind = null;
        sectionTitle = '';
        sectionBuf = [];
        if (body) {
          if (kind === 'parallel') {
            blocks.push({
              kind: 'wave_parallel',
              text: body,
              unclosed: isStreaming,
            });
          } else {
            blocks.push({
              kind: 'extra_story',
              title: title || undefined,
              text: body,
              unclosed: isStreaming,
            });
          }
        }
      };

      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const parallelMatch = PROSE_PARALLEL_HEADER_RE.exec(line);
        if (parallelMatch) {
          flushPlainBuf();
          flushSectionBuf();
          sectionKind = 'parallel';
          const inlineRest = (parallelMatch[1] || '').trim();
          if (inlineRest) sectionBuf.push(inlineRest);
          continue;
        }
        const extraMatch = PROSE_EXTRA_HEADER_RE.exec(line);
        if (extraMatch) {
          flushPlainBuf();
          flushSectionBuf();
          sectionKind = 'extra';
          sectionTitle = (
            extraMatch[1] ||
            extraMatch[2] ||
            extraMatch[3] ||
            ''
          ).trim();
          const inlineRest = (extraMatch[4] || '').trim();
          if (inlineRest) {
            if (!sectionTitle && inlineRest.length <= 70 && !/["“”]/.test(inlineRest)) {
              sectionTitle = inlineRest;
            } else {
              sectionBuf.push(inlineRest);
            }
          }
          continue;
        }
        if (sectionKind) {
          if (
            PROSE_PARALLEL_BOUNDARY_RE.test(line) ||
            /^[ \t]*:::[ \t]*[a-zA-Z0-9_-]+/.test(line)
          ) {
            flushSectionBuf();
            plainBuf.push(line);
            continue;
          }
          if (PROSE_DIVIDER_ONLY_RE.test(line)) {
            let probe = i + 1;
            while (probe < lines.length && !lines[probe].trim()) probe += 1;
            const nextLine = probe < lines.length ? lines[probe] : '';
            if (
              !nextLine ||
              PROSE_PARALLEL_BOUNDARY_RE.test(nextLine) ||
              PROSE_PARALLEL_HEADER_RE.test(nextLine) ||
              PROSE_EXTRA_HEADER_RE.test(nextLine) ||
              /^[ \t]*:::[ \t]*[a-zA-Z0-9_-]+/.test(nextLine)
            ) {
              flushSectionBuf();
            }
            continue;
          }
          sectionBuf.push(line);
          continue;
        }
        plainBuf.push(line);
      }
      flushSectionBuf();
      flushPlainBuf();
      return;
    }

    pushPlainWithStandaloneContainers(cleanedChunk);
  };

  // Always parse <fate_ui>, Kính Giới / LKP tags, and parallel / extra / title-effect XML tags when !showRawTags
  const alwaysSemanticTagsSrc =
    'fate_ui|lk_[a-z0-9_-]+|wave_parallel|parallel_world|parallel-world|parallel|undertone|subtext|hidden_line|hidden_plot|an_tuyen|tuyen_ngam|tuyen_an|song_song|extra|sidestory|side_story|side-story|omake|ngoai_truyen|ngoai-truyen|phien_ngoai|phien-ngoai|title|title_card|title-card|header_effect|header-effect|scene_title|chapter_title|banner';
  const openTagRe = useArkDefaultUI
    ? new RegExp(`<(wave_mind|${alwaysSemanticTagsSrc})\\b([^>]*)>`, 'gi')
    : new RegExp(`<(${alwaysSemanticTagsSrc})\\b([^>]*)>`, 'gi');
  const anyBoundaryOpenRe = new RegExp(
    `<(?:wave_mind|fate_ui|${alwaysSemanticTagsSrc}|mvu_state|UpdateVariable|story_image_prompts|visual_memory)\\b[^>]*>`,
    'gi',
  );

  let cursor = 0;
  let openMatch: RegExpExecArray | null;

  while (!showRawTags && cursor < normalizedInput.length) {
    openTagRe.lastIndex = cursor;
    openMatch = openTagRe.exec(normalizedInput);
    if (!openMatch) break;

    const rawTag = openMatch[1].toLowerCase();
    const rawAttrStr = openMatch[2] || '';
    const openEnd = openMatch.index + openMatch[0].length;

    // Skip control/inline lk_* tags (lk_cot, lk_review, lk_choices, lk_ruby, lk_beat, lk_wc)
    if (LK_PROSE_CONTROL_OR_INLINE_TAGS.has(rawTag)) {
      pushProseChunk(normalizedInput.slice(cursor, openEnd));
      cursor = openEnd;
      continue;
    }

    if (openMatch.index > cursor) {
      pushProseChunk(normalizedInput.slice(cursor, openMatch.index));
    }

    const attrs = parseProseLkAttrs(rawAttrStr);
    const isSelfClosing = /\/\s*$/.test(rawAttrStr);

    const blockKind:
      | 'wave_mind'
      | 'wave_parallel'
      | 'extra_story'
      | 'title_card'
      | 'fate_ui'
      | 'lk_stamp'
      | 'lk_card' =
      rawTag === 'wave_mind' || rawTag === 'lk_mind'
        ? 'wave_mind'
        : rawTag === 'fate_ui'
          ? 'fate_ui'
          : isParallelBlockType(rawTag)
            ? 'wave_parallel'
            : isExtraStoryBlockType(rawTag)
              ? 'extra_story'
              : isTitleEffectBlockType(rawTag)
                ? 'title_card'
                : rawTag === 'lk_stamp'
                  ? 'lk_stamp'
                  : 'lk_card';

    let rawInner = '';
    let unclosed = false;
    let nextCursor = openEnd;

    if (!isSelfClosing) {
      const escapedTag = rawTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const closeRe = new RegExp(`</${escapedTag}\\s*>`, 'gi');
      closeRe.lastIndex = openEnd;
      const closeMatch = closeRe.exec(normalizedInput);

      anyBoundaryOpenRe.lastIndex = openEnd;
      const nextOpenMatch = anyBoundaryOpenRe.exec(normalizedInput);

      const hasValidCloseBeforeNextOpen =
        Boolean(closeMatch) &&
        (!nextOpenMatch || closeMatch!.index < nextOpenMatch.index);

      if (hasValidCloseBeforeNextOpen && closeMatch) {
        rawInner = normalizedInput.slice(openEnd, closeMatch.index);
        nextCursor = closeMatch.index + closeMatch[0].length;
      } else {
        unclosed = true;
        const boundaryEnd = nextOpenMatch
          ? nextOpenMatch.index
          : normalizedInput.length;
        const candidateSlice = normalizedInput.slice(openEnd, boundaryEnd);
        const boundedEnd = findUnclosedSpecialBlockEnd(
          candidateSlice,
          blockKind,
          isStreaming && boundaryEnd === normalizedInput.length,
        );
        rawInner = candidateSlice.slice(0, boundedEnd);
        nextCursor = openEnd + boundedEnd;
      }
    }

    const rawInnerClean = rawInner
      .replace(STRAY_PARALLEL_OR_MIND_TAG_RE, '')
      .replace(
        unclosed ? /<\/?(?:[a-zA-Z_][a-zA-Z0-9_\s="-]{0,48})?$/ : /$^/,
        '',
      )
      .trim();
    const inner =
      blockKind === 'wave_parallel' || blockKind === 'extra_story'
        ? cleanProseParallelBody(rawInnerClean)
        : rawInnerClean;

    if (blockKind === 'lk_stamp') {
      if (inner || Object.keys(attrs).length > 0 || unclosed) {
        blocks.push({
          kind: 'lk_stamp',
          text: inner,
          attrs,
          unclosed,
        });
      }
    } else if (blockKind === 'title_card') {
      const special = parseSpecialTitleEffectLine(inner);
      const innerLines = inner
        .split('\n')
        .map((ln) => ln.trim())
        .filter(Boolean);
      const meta =
        attrs.meta ||
        attrs.stamp ||
        attrs.scene ||
        attrs.time ||
        attrs.loc ||
        special?.meta ||
        (innerLines.length >= 2 ? innerLines[0] : undefined);
      const title =
        attrs.title ||
        attrs.name ||
        special?.title ||
        (innerLines.length >= 2 ? innerLines[1] : innerLines[0] || '');
      const subtitle =
        attrs.subtitle ||
        attrs.sub ||
        (innerLines.length >= 3 ? innerLines.slice(2).join(' · ') : undefined);
      if (title || meta || unclosed) {
        blocks.push({
          kind: 'title_card',
          meta,
          title: title || meta || '',
          subtitle,
          unclosed,
        });
      }
    } else if (blockKind === 'extra_story') {
      if (inner || attrs.title || unclosed) {
        blocks.push({
          kind: 'extra_story',
          title: (attrs.title || attrs.name || attrs.subtitle || '').trim() || undefined,
          text: inner,
          unclosed,
        });
      }
    } else if (blockKind === 'lk_card') {
      if (inner || Object.keys(attrs).length > 0 || unclosed) {
        blocks.push({
          kind: 'lk_card',
          tagName: rawTag,
          text: inner,
          attrs,
          unclosed,
        });
      }
    } else if (inner || unclosed) {
      const charPrefix =
        rawTag === 'lk_mind' &&
        (attrs.character || attrs.char || attrs.name)
          ? `**${attrs.character || attrs.char || attrs.name}:**\n`
          : '';
      blocks.push({
        kind: blockKind,
        text: charPrefix ? `${charPrefix}${inner}` : inner,
        unclosed,
      });
    }
    cursor = Math.max(openEnd, nextCursor);
  }

  if (cursor < normalizedInput.length) {
    pushProseChunk(normalizedInput.slice(cursor));
  }

  return blocks;
}

function extractWaveMindNames(content: string): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  const boldRe = /\*\*([^*\n]{1,42})\*\*/g;
  let m: RegExpExecArray | null;
  while ((m = boldRe.exec(content)) !== null) {
    const clean = m[1].replace(/[:：]\s*$/, '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(clean);
  }
  return names.slice(0, 4);
}

interface WaveMindCardProps {
  content: string;
  unclosed?: boolean;
  highlightQuery?: string;
  isActiveStreaming?: boolean;
}

const WaveMindCard = memo(function WaveMindCard({
  content,
  unclosed = false,
  highlightQuery,
  isActiveStreaming = false,
}: WaveMindCardProps) {
  const [manualExpanded, setManualExpanded] = useState(false);

  const hasSearchMatch = useMemo(() => {
    if (!highlightQuery || !highlightQuery.trim()) return false;
    return findMatchRanges(content, highlightQuery).length > 0;
  }, [content, highlightQuery]);

  const isExpanded = manualExpanded || hasSearchMatch;

  const characterNames = useMemo(
    () => extractWaveMindNames(content),
    [content],
  );

  const entries = useMemo(
    () =>
      content
        .split(/\n{1,}/)
        .map((line) => line.trim())
        .filter(Boolean),
    [content],
  );

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-violet-400/20 bg-violet-950/25 shadow-sm">
      <button
        type="button"
        onClick={() => setManualExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors hover:bg-violet-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/50"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-300" />
          <span className="text-xs font-semibold tracking-wide text-violet-200 whitespace-nowrap">
            Tiếng lòng
          </span>
          {characterNames.length > 0 && (
            <span className="truncate text-xs text-violet-300/80">
              · {characterNames.join(', ')}
            </span>
          )}
          {unclosed && isActiveStreaming && (
            <span className="text-[11px] italic text-violet-300/70">
              (đang viết...)
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-violet-300/80">
          <span>{isExpanded ? 'Thu gọn' : 'Xem'}</span>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-2 border-t border-violet-400/15 bg-[#0e1322]/55 px-3.5 py-2.5 text-[14px] leading-[1.7] text-slate-200">
          {entries.length > 0 ? (
            entries.map((entry, i) => (
              <p
                key={i}
                className="border-l-2 border-violet-400/35 pl-2.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] min-w-0 max-w-full"
              >
                {renderStyledRuns(
                  entry,
                  highlightQuery,
                  false,
                  'text-violet-100/90',
                )}
              </p>
            ))
          ) : (
            <p className="text-xs italic text-violet-300/70">
              Đang tải nội tâm nhân vật...
            </p>
          )}
        </div>
      )}
    </div>
  );
});

const PARALLEL_HEADER_LINE_RE =
  /^(?:#{1,4}\s*)?\*\*([^*\n]{2,140})\*\*\s*[:：]?$/;

function extractParallelPreviewHeaders(content: string): string[] {
  const headers: string[] = [];
  const seen = new Set<string>();
  const lines = content.split(/\n+/).map((l) => l.trim());
  for (const line of lines) {
    const boldMatch = PARALLEL_HEADER_LINE_RE.exec(line);
    if (!boldMatch) continue;
    const raw = boldMatch[1].trim();
    if (!raw) continue;
    // Prefer the leading "Nhân vật｜Địa điểm" portion for compact mobile preview
    const segments = raw.split(/[｜|]/).map((s) => s.trim()).filter(Boolean);
    const label = segments.length >= 2 ? `${segments[0]} · ${segments[1]}` : raw;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    headers.push(label);
    if (headers.length >= 3) break;
  }
  return headers;
}

interface WaveParallelCardProps {
  content: string;
  unclosed?: boolean;
  highlightQuery?: string;
  isActiveStreaming?: boolean;
}

const WaveParallelCard = memo(function WaveParallelCard({
  content,
  unclosed = false,
  highlightQuery,
  isActiveStreaming = false,
}: WaveParallelCardProps) {
  const [manualExpanded, setManualExpanded] = useState(false);

  const hasSearchMatch = useMemo(() => {
    if (!highlightQuery || !highlightQuery.trim()) return false;
    return findMatchRanges(content, highlightQuery).length > 0;
  }, [content, highlightQuery]);

  const isExpanded = manualExpanded || hasSearchMatch;

  const previewHeaders = useMemo(
    () => extractParallelPreviewHeaders(content),
    [content],
  );

  const paragraphs = useMemo(
    () =>
      content
        .split(/\n{1,}/)
        .map((line) => line.trim())
        .filter(Boolean),
    [content],
  );

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-cyan-400/20 bg-cyan-950/20 shadow-sm">
      <button
        type="button"
        onClick={() => setManualExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-cyan-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Globe className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
          <span className="text-xs font-semibold tracking-wide text-cyan-200 whitespace-nowrap">
            [Thế giới song song]
          </span>
          {previewHeaders.length > 0 ? (
            <span className="truncate text-xs text-cyan-300/80">
              · {previewHeaders.join(' / ')}
            </span>
          ) : paragraphs.length > 0 ? (
            <span className="truncate text-xs text-cyan-300/75">
              · {paragraphs.length} diễn biến
            </span>
          ) : null}
          {unclosed && isActiveStreaming && (
            <span className="text-[11px] italic text-cyan-300/70 whitespace-nowrap">
              (đang viết...)
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-cyan-300/80">
          <span>{isExpanded ? 'Thu gọn' : 'Xem'}</span>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-2.5 border-t border-cyan-400/15 bg-[#0c1421]/65 px-3.5 py-3 text-[14.5px] leading-[1.75] text-slate-200">
          {paragraphs.length > 0 ? (
            paragraphs.map((line, i) => {
              const headerMatch = PARALLEL_HEADER_LINE_RE.exec(line);
              if (headerMatch) {
                return (
                  <div
                    key={i}
                    className={`${
                      i > 0 ? 'mt-3 pt-2.5 border-t border-cyan-400/12' : ''
                    } flex items-center gap-1.5 text-[13px] font-semibold text-cyan-200`}
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400/80" />
                    <span>
                      {renderWithHighlights(
                        headerMatch[1].trim(),
                        highlightQuery,
                        'text-cyan-200',
                        `pw-h-${i}`,
                      )}
                    </span>
                  </div>
                );
              }
              return (
                <p
                  key={i}
                  className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] min-w-0 max-w-full text-slate-200/95"
                >
                  {renderStyledRuns(
                    line,
                    highlightQuery,
                    false,
                    'text-slate-200/95',
                  )}
                </p>
              );
            })
          ) : (
            <p className="text-xs italic text-cyan-300/70">
              Đang tải diễn biến ngoài sân khấu...
            </p>
          )}
        </div>
      )}
    </div>
  );
});

interface MemoParagraphProps {
  part: string;
  initialMetaDepth: number;
  idx: number;
  highlightQuery?: string;
  isActiveStreaming?: boolean;
  knownCharacterKeys?: Set<string>;
  mcNameKey?: string;
  onCharacterClick?: (characterName: string) => void;
}

const MemoParagraph = memo(function MemoParagraph({
  part,
  initialMetaDepth,
  idx,
  highlightQuery,
  isActiveStreaming = false,
  knownCharacterKeys,
  mcNameKey,
  onCharacterClick,
}: MemoParagraphProps) {
  const isThought =
    /^(\[\s*(suy nghĩ|nghĩ thầm|nội tâm)[^\]]*\]|\(\s*(suy nghĩ|nghĩ thầm|nội tâm)[^)]*\))/i.test(
      part,
    );

  // Standalone single-asterisk italic inner thought paragraph (*...*) from "Tiếng lòng Hòa vào chính văn"
  const isStandaloneItalicThought = useMemo(() => {
    const trimmed = part.trim();
    if (trimmed.length < 4) return false;
    if (!trimmed.startsWith('*') || !trimmed.endsWith('*')) return false;
    if (trimmed.startsWith('**') || trimmed.endsWith('**')) return false;
    const inner = trimmed.slice(1, -1);
    return !inner.includes('*');
  }, [part]);

  const lines = useMemo(() => part.split(/\r?\n/), [part]);

  const renderedContent = useMemo(() => {
    if (isThought) {
      return renderWithHighlights(
        part,
        highlightQuery,
        'italic text-sky-300',
        `th-${idx}`,
      );
    }

    if (isStandaloneItalicThought) {
      const inner = part.trim().slice(1, -1).trim();
      return renderWithHighlights(
        inner,
        highlightQuery,
        'italic text-sky-200/90',
        `it-${idx}`,
      );
    }

    let depth = initialMetaDepth;
    return lines.map((line, lineIdx) => {
      const isLastLine = lineIdx === lines.length - 1;
      const { insideMeta, nextDepth } = updateMetaBlockDepth(line, depth);
      depth = nextDepth;
      const soften = isActiveStreaming && isLastLine && !insideMeta;

      const speakerMatch = !insideMeta
        ? extractSpeakerPrefixFromLine(line, knownCharacterKeys)
        : null;

      return (
        <React.Fragment key={`ln-${idx}-${lineIdx}`}>
          {lineIdx > 0 && '\n'}
          {speakerMatch ? (
            <>
              {speakerMatch.leadingPrefix && (
                <span className="text-slate-400">
                  {speakerMatch.leadingPrefix}
                </span>
              )}
              <CharacterNameBadge
                name={speakerMatch.displayName}
                variant="prose"
                isMc={
                  Boolean(mcNameKey) &&
                  normalizeCharacterKey(speakerMatch.displayName) === mcNameKey
                }
                highlightQuery={highlightQuery}
                onClick={
                  onCharacterClick
                    ? () => onCharacterClick(speakerMatch.displayName)
                    : undefined
                }
                className="mr-1"
              />
              {speakerMatch.stageNote && (
                <span className="italic text-slate-400">
                  {speakerMatch.stageNote}
                </span>
              )}
              {speakerMatch.hasColon && (
                <span className="mr-1 text-slate-400">:</span>
              )}
              {speakerMatch.remainder &&
                renderStyledRuns(
                  speakerMatch.remainder,
                  highlightQuery,
                  soften,
                )}
            </>
          ) : (
            renderStyledRuns(line, highlightQuery, soften)
          )}
        </React.Fragment>
      );
    });
  }, [
    highlightQuery,
    idx,
    initialMetaDepth,
    isActiveStreaming,
    isStandaloneItalicThought,
    isThought,
    knownCharacterKeys,
    lines,
    mcNameKey,
    onCharacterClick,
    part,
  ]);

  return (
    <p
      className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] min-w-0 max-w-full transition-opacity duration-700 ease-out ${
        isStandaloneItalicThought
          ? 'border-l-2 border-sky-400/30 pl-3 text-[15px]'
          : ''
      } ${isActiveStreaming ? 'stream-text-breathing' : 'opacity-100'}`}
    >
      {renderedContent}
      {isActiveStreaming && (
        <span
          aria-hidden="true"
          className="stream-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] bg-sky-400 align-baseline"
        />
      )}
    </p>
  );
});

interface HudStatusCardProps {
  content: string;
  highlightQuery?: string;
}

const HudStatusCard = memo(function HudStatusCard({
  content,
  highlightQuery,
}: HudStatusCardProps) {
  const [manualExpanded, setManualExpanded] = useState(false);

  const hasSearchMatch = useMemo(() => {
    if (!highlightQuery || !highlightQuery.trim()) return false;
    return findMatchRanges(content, highlightQuery).length > 0;
  }, [content, highlightQuery]);

  const isExpanded = manualExpanded || hasSearchMatch;

  const lines = useMemo(
    () =>
      content
        .split(/\r?\n/)
        .map((ln) => ln.trimEnd())
        .filter((ln) => ln.trim().length > 0 && !HUD_DIVIDER_RE.test(ln.trim())),
    [content],
  );

  const { title, summary } = useMemo(() => buildProseHudSummary(lines), [lines]);

  return (
    <div className="my-3 min-w-0 max-w-full overflow-hidden rounded-xl border border-emerald-400/20 bg-[#0d1626]/85 shadow-sm">
      <button
        type="button"
        onClick={() => setManualExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex min-h-[40px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 sm:px-3.5"
      >
        <div className="min-w-0 flex-1 truncate text-xs">
          <span className="font-semibold text-emerald-300">{title}</span>
          {summary && (
            <span className="text-[11px] font-normal text-slate-300/85 tabular-nums">
              {' '}
              · {summary}
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-normal text-slate-400">
          <span>[Chạm để mở / thu gọn]</span>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-1 min-w-0 max-w-full border-t border-emerald-400/15 bg-[#0a111f]/75 px-3 py-2.5 text-[12.5px] leading-[1.65] text-slate-200 tabular-nums sm:px-4 sm:py-3 sm:text-[13.5px]">
          {lines.map((line, i) => {
            const isTitle = HUD_TITLE_LINE_RE.test(line.trim());
            return (
              <div
                key={i}
                className={`min-w-0 max-w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                  isTitle
                    ? 'mb-1.5 border-b border-emerald-400/15 pb-1.5 text-[12px] font-bold tracking-wide text-emerald-300 sm:text-[13px]'
                    : 'text-slate-200/95'
                }`}
              >
                {renderStyledRuns(
                  line,
                  highlightQuery,
                  false,
                  isTitle ? 'text-emerald-300 font-semibold' : 'text-slate-200/95',
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

const LkStampCard = memo(function LkStampCard({
  content,
  attrs,
  highlightQuery,
}: {
  content: string;
  attrs?: Record<string, string>;
  highlightQuery?: string;
}) {
  const { chips, extraLines } = useMemo(() => {
    const outChips: Array<{ icon: string; label?: string; value: string }> = [];
    const outExtra: string[] = [];
    const attrMap = attrs || {};
    const order: Array<{ keys: string[]; icon: string }> = [
      { keys: ['chapter', 'ch', 'act', 'arc'], icon: '📖' },
      { keys: ['title', 'scene', 'name'], icon: '✦' },
      { keys: ['date', 'day', 'era', 'year'], icon: '📅' },
      { keys: ['time', 'hour', 'clock'], icon: '🕒' },
      { keys: ['loc', 'location', 'place', 'area', 'addr', 'where'], icon: '📍' },
      { keys: ['weather', 'climate', 'sky', 'temp'], icon: '🌤️' },
      { keys: ['mood', 'tone', 'bgm'], icon: '🎵' },
    ];
    const used = new Set<string>();
    for (const grp of order) {
      for (const k of grp.keys) {
        if (attrMap[k]) {
          outChips.push({ icon: grp.icon, value: attrMap[k] });
          used.add(k);
          break;
        }
      }
    }
    for (const [k, v] of Object.entries(attrMap)) {
      if (used.has(k) || k === 'class' || k === 'id' || k === 'style') continue;
      outChips.push({ icon: '•', label: k, value: v });
    }

    const lines = content
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((ln) => ln.trim())
      .filter(Boolean);
    if (lines.length === 1) {
      const parts = lines[0]
        .split(/\s*(?:\||｜|┃|·|•|—|–|\/{2,})\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2 && parts.length <= 6) {
        const icons = ['🕒', '📍', '🌤️', '✦', '📅', '•'];
        parts.forEach((part, idx) => {
          const kv = /^([^:：]{1,22})[:：]\s*(.+)$/.exec(part);
          if (kv) {
            outChips.push({
              icon: icons[idx] || '✦',
              label: kv[1].trim(),
              value: kv[2].trim(),
            });
          } else {
            outChips.push({ icon: icons[idx] || '•', value: part });
          }
        });
      } else {
        outChips.push({ icon: '📍', value: lines[0] });
      }
    } else {
      for (const ln of lines) {
        const kv = /^([^:：]{1,24})[:：]\s*(.+)$/.exec(ln);
        if (kv && ln.length <= 90) {
          outChips.push({ icon: '✦', label: kv[1].trim(), value: kv[2].trim() });
        } else {
          outExtra.push(ln);
        }
      }
    }
    return { chips: outChips, extraLines: outExtra };
  }, [content, attrs]);

  if (chips.length === 0 && extraLines.length === 0) return null;

  return (
    <div className="lkp-stamp ark-ui-island my-3.5 rounded-xl border border-amber-400/30 bg-gradient-to-r from-[#191611]/92 via-[#151824]/92 to-[#111726]/92 px-3.5 py-2.5 shadow-sm">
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
                  {renderStyledRuns(
                    chip.value,
                    highlightQuery,
                    false,
                    'text-amber-100/95',
                  )}
                </span>
              </span>
            </React.Fragment>
          ))}
        </div>
      )}
      {extraLines.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-amber-400/15 pt-2 text-[13px] leading-relaxed text-slate-200/90">
          {extraLines.map((ln, idx) => (
            <p key={idx} className="mb-0">
              {renderStyledRuns(ln, highlightQuery, false, 'text-slate-200/90')}
            </p>
          ))}
        </div>
      )}
    </div>
  );
});

const LK_PROSE_COLLAPSIBLE_TAGS = new Set([
  'lk_status',
  'lk_hud',
  'lk_stat',
  'lk_panel',
  'lk_ccard',
  'lk_sheet',
]);

const LK_PROSE_TAG_TITLES: Record<string, { icon: string; label: string }> = {
  lk_status: { icon: '📊', label: 'Cục diện & Trạng thái' },
  lk_hud: { icon: '📊', label: 'Bảng trạng thái' },
  lk_stat: { icon: '📊', label: 'Chỉ số & Trạng thái' },
  lk_panel: { icon: '🗂️', label: 'Bảng thông tin' },
  lk_ccard: { icon: '🪪', label: 'Hồ sơ nhân vật' },
  lk_sheet: { icon: '📋', label: 'Bảng dữ liệu' },
  lk_note: { icon: '📝', label: 'Ghi chú' },
  lk_memo: { icon: '📝', label: 'Ghi chép' },
  lk_theater: { icon: '🎭', label: 'Tiểu kịch trường · Ngoại truyện' },
  lk_choices: { icon: '🧭', label: 'Lựa chọn hành động' },
  lk_scene: { icon: '🎬', label: 'Chuyển cảnh' },
  lk_banner: { icon: '🚩', label: 'Tiêu đề cảnh' },
  lk_chapter: { icon: '📖', label: 'Chương hồi' },
  lk_letter: { icon: '✉️', label: 'Thư tín' },
  lk_diary: { icon: '📓', label: 'Nhật ký' },
  lk_msg: { icon: '💬', label: 'Tin nhắn' },
  lk_chat: { icon: '💬', label: 'Hội thoại' },
  lk_alert: { icon: '⚡', label: 'Thông báo' },
  lk_notice: { icon: '🔔', label: 'Thông báo' },
  lk_system: { icon: '⚙️', label: 'Hệ thống' },
  lk_news: { icon: '📰', label: 'Tin tức' },
  lk_quote: { icon: '❝', label: 'Trích dẫn' },
  lk_card: { icon: '🗂️', label: 'Thẻ thông tin' },
  lk_box: { icon: '▣', label: 'Khung nội dung' },
};

const LkFramedCard = memo(function LkFramedCard({
  tagName,
  content,
  attrs,
  highlightQuery,
}: {
  tagName: string;
  content: string;
  attrs?: Record<string, string>;
  highlightQuery?: string;
}) {
  const lower = tagName.toLowerCase();
  const isCollapsible = LK_PROSE_COLLAPSIBLE_TAGS.has(lower);
  const [expanded, setExpanded] = useState(!isCollapsible);

  const meta = LK_PROSE_TAG_TITLES[lower] || {
    icon: '◈',
    label: lower.replace(/^lk_/, '').replace(/[_-]+/g, ' ').trim() || 'Thẻ Kính Giới',
  };
  const customTitle = (
    attrs?.title ||
    attrs?.header ||
    attrs?.label ||
    attrs?.name ||
    ''
  ).trim();
  const headerText = customTitle
    ? `${meta.icon} ${meta.label} · ${customTitle}`
    : `${meta.icon} ${meta.label}`;
  const lines = useMemo(
    () =>
      content
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.trim().length > 0),
    [content],
  );
  const extraAttrs = useMemo(
    () =>
      Object.entries(attrs || {}).filter(
        ([k]) =>
          !['title', 'header', 'label', 'name', 'class', 'id', 'style'].includes(k),
      ),
    [attrs],
  );

  return (
    <div
      className={`${isCollapsible ? 'lkp-status' : 'lkp-card'} ark-ui-island my-3.5 overflow-hidden rounded-xl border ${
        isCollapsible
          ? 'border-emerald-400/25 bg-[#0d1626]/90'
          : 'border-sky-400/25 bg-[#10182b]/90'
      } shadow-sm`}
    >
      {isCollapsible ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-semibold text-emerald-200 transition-colors hover:bg-white/[0.04]"
        >
          <span className="min-w-0 truncate">{headerText}</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-normal text-slate-400">
            <span>Chạm để mở / thu gọn</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.03] px-3.5 py-1.5 text-xs font-semibold text-sky-200">
          <span className="min-w-0 truncate">{headerText}</span>
        </div>
      )}
      {expanded && (
        <div className="space-y-1.5 border-t border-white/[0.07] px-3.5 py-2.5 text-[14px] leading-relaxed text-slate-200/95">
          {extraAttrs.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {extraAttrs.map(([k, v]) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11.5px] text-slate-200"
                >
                  <span className="text-slate-400">{k}:</span> {v}
                </span>
              ))}
            </div>
          )}
          {lines.map((ln, idx) => (
            <p key={idx} className="mb-0">
              {renderStyledRuns(ln.trim(), highlightQuery, false, 'text-slate-200/95')}
            </p>
          ))}
        </div>
      )}
    </div>
  );
});

const ExtraStoryProseCard = memo(function ExtraStoryProseCard({
  title,
  content,
  unclosed = false,
  highlightQuery,
  isActiveStreaming = false,
}: {
  title?: string;
  content: string;
  unclosed?: boolean;
  highlightQuery?: string;
  isActiveStreaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  const paragraphs = useMemo(
    () =>
      content
        .split(/\n{1,}/)
        .map((l) => l.trim())
        .filter(Boolean),
    [content],
  );
  return (
    <div className="lkp-extra ark-ui-island my-3.5 overflow-hidden rounded-xl border border-indigo-400/30 bg-gradient-to-br from-[#16132a]/92 via-[#131729]/92 to-[#101424]/92 shadow-sm">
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
          {unclosed && isActiveStreaming && (
            <span className="text-[11px] italic text-indigo-300/75 whitespace-nowrap">
              (đang viết...)
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-indigo-300/80">
          <span>{expanded ? 'Thu gọn' : 'Xem'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>
      {expanded && (
        <div className="space-y-2.5 border-t border-indigo-400/15 bg-[#0e1120]/70 px-4 py-3 text-[14.5px] leading-[1.8] text-slate-200/95">
          {paragraphs.length > 0 ? (
            paragraphs.map((line, i) => (
              <p
                key={i}
                className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] min-w-0 max-w-full"
              >
                {renderStyledRuns(line, highlightQuery, false, 'text-slate-200/95')}
              </p>
            ))
          ) : (
            <p className="text-xs italic text-indigo-300/75">
              Đang tải ngoại truyện...
            </p>
          )}
        </div>
      )}
    </div>
  );
});

const TitleEffectProseCard = memo(function TitleEffectProseCard({
  meta,
  title,
  subtitle,
  highlightQuery,
}: {
  meta?: string;
  title: string;
  subtitle?: string;
  highlightQuery?: string;
}) {
  if (!meta && !title && !subtitle) return null;
  return (
    <div className="lkp-title-card ark-ui-island my-4 overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#1b1612]/95 via-[#151828]/95 to-[#101524]/95 px-4 py-3.5 text-center shadow-md">
      {meta && (
        <div className="mb-1.5 flex items-center justify-center gap-2 text-[11.5px] font-medium tracking-wide text-amber-200/85">
          <span className="h-px w-6 bg-gradient-to-r from-transparent to-amber-400/50" />
          <span className="italic">
            {renderStyledRuns(meta, highlightQuery, false, 'text-amber-200/90')}
          </span>
          <span className="h-px w-6 bg-gradient-to-l from-transparent to-amber-400/50" />
        </div>
      )}
      {title && (
        <div className="text-[17px] font-bold tracking-tight text-amber-50 sm:text-[18.5px] break-words">
          {renderStyledRuns(title, highlightQuery, false, 'text-amber-50')}
        </div>
      )}
      {subtitle && (
        <div className="mt-1 text-xs text-slate-300/85 break-words">
          {renderStyledRuns(subtitle, highlightQuery, false, 'text-slate-300/85')}
        </div>
      )}
    </div>
  );
});

export const ProseRenderer = memo(function ProseRenderer({
  text,
  highlightQuery,
  isStreaming = false,
  showRawTags = false,
  emptyPlaceholder = '(Chưa có nội dung)',
  knownCharacterKeys,
  mcNameKey,
  prevFootballOvr,
  knownFootballOvr,
  useArkDefaultUI = true,
  onCharacterClick,
  openingSlot,
  middleSlot,
  endingSlot,
}: ProseRendererProps) {
  const stRegexVersion = useSyncExternalStore(
    subscribeSillyTavernRegexRules,
    getSillyTavernRegexVersion,
    getSillyTavernRegexVersion,
  );
  const isKinhGioiPresetActive = useMemo(
    () => hasActiveLkpDisplayRegexRules(),
    [stRegexVersion],
  );
  const activeBookSkin = useMemo<KinhGioiSkinId>(
    () => getEffectiveKinhGioiBookSkin(),
    [stRegexVersion],
  );

  // When Kính Giới V2.1 preset is active and "Thẻ thô" is off, ALWAYS prioritize Kính Giới Regex/CSS output
  // instead of falling back to Ark's legacy React cards
  const kinhGioiCompiled = useMemo(() => {
    if (showRawTags || !isKinhGioiPresetActive || !text) return null;
    const extracted = extractFateUiPlaceholdersForLkp(text, 0);
    const applied = applySillyTavernRegexRules(
      extracted.textWithTokens,
      'display',
    );
    const hasKinhGioiStyle =
      /<style\b[^>]*>[\s\S]*?(?:\blkp-|\.mes_text\b)[\s\S]*?<\/style\s*>/i.test(
        applied,
      );
    let candidate = '';
    let preFateBlocks = extracted.fateBlocks;
    if (hasLkpHtmlMarkup(applied) || hasKinhGioiStyle) {
      candidate = applied;
    } else if (extracted.fateBlocks.length > 0) {
      const directApplied = applySillyTavernRegexRules(text, 'display');
      if (
        hasLkpHtmlMarkup(directApplied) ||
        /<style\b[^>]*>[\s\S]*?(?:\blkp-|\.mes_text\b)[\s\S]*?<\/style\s*>/i.test(
          directApplied,
        )
      ) {
        candidate = directApplied;
        preFateBlocks = [];
      }
    }
    if (!candidate) return null;
    return compileLkpDisplayHtml(
      candidate,
      highlightQuery || '',
      !isStreaming,
      preFateBlocks,
      undefined,
      false,
      activeBookSkin,
      false,
    );
  }, [
    showRawTags,
    isKinhGioiPresetActive,
    text,
    highlightQuery,
    isStreaming,
    activeBookSkin,
    stRegexVersion,
  ]);

  const lkpRootRef = useRef<HTMLDivElement | null>(null);
  const [lkpFatePortals, setLkpFatePortals] = useState<{
    html: string;
    slots: Array<{ index: number; el: HTMLElement }>;
  }>({ html: '', slots: [] });

  useLayoutEffect(() => {
    if (
      !kinhGioiCompiled ||
      kinhGioiCompiled.fateBlocks.length === 0 ||
      !lkpRootRef.current
    ) {
      setLkpFatePortals((prev) =>
        prev.slots.length === 0 && prev.html === ''
          ? prev
          : { html: '', slots: [] },
      );
      return;
    }
    const slotEls = Array.from(
      lkpRootRef.current.querySelectorAll<HTMLElement>('[data-ark-fate-slot]'),
    );
    const slots: Array<{ index: number; el: HTMLElement }> = [];
    for (const el of slotEls) {
      const idx = Number(el.getAttribute('data-ark-fate-slot'));
      if (
        Number.isInteger(idx) &&
        idx >= 0 &&
        idx < kinhGioiCompiled.fateBlocks.length
      ) {
        slots.push({ index: idx, el });
      }
    }
    setLkpFatePortals({ html: kinhGioiCompiled.html, slots });
  }, [kinhGioiCompiled]);

  const blocks = useMemo<ProseBlock[]>(
    () =>
      kinhGioiCompiled
        ? []
        : parseProseBlocks(
            text,
            isStreaming,
            prevFootballOvr,
            knownFootballOvr,
            showRawTags,
            useArkDefaultUI,
          ),
    [
      kinhGioiCompiled,
      text,
      isStreaming,
      prevFootballOvr,
      knownFootballOvr,
      showRawTags,
      useArkDefaultUI,
    ],
  );

  // Compute paragraph boundary closest to 50% of main prose paragraphs (excluding collapsible mind/parallel cards)
  const middleInsertAfterIdx = useMemo(() => {
    const proseIndices: number[] = [];
    blocks.forEach((b, i) => {
      if (b.kind === 'paragraph') proseIndices.push(i);
    });
    if (proseIndices.length === 0) return 0;
    if (proseIndices.length <= 2) return proseIndices[0];
    const totalLen = proseIndices.reduce((sum, idx) => {
      const blk = blocks[idx];
      return sum + (blk.kind === 'paragraph' ? blk.text.length : 0);
    }, 0);
    const halfLen = totalLen / 2;
    let acc = 0;
    let bestIdx = proseIndices[Math.max(0, Math.floor(proseIndices.length / 2) - 1)];
    let bestDiff = Number.POSITIVE_INFINITY;
    for (let k = 0; k < proseIndices.length - 1; k += 1) {
      const idx = proseIndices[k];
      const blk = blocks[idx];
      acc += blk.kind === 'paragraph' ? blk.text.length : 0;
      const diff = Math.abs(acc - halfLen);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }, [blocks]);

  if (kinhGioiCompiled) {
    return (
      <div className="min-w-0 max-w-full space-y-3.5">
        {openingSlot}
        {lkpFatePortals.html === kinhGioiCompiled.html &&
          lkpFatePortals.slots.map(({ index, el }) => {
            const fateBlks = kinhGioiCompiled.fateBlocks[index];
            if (!fateBlks || !el || !el.isConnected) return null;
            return createPortal(
              <FateUiRenderer blocks={fateBlks} />,
              el,
              `prose_lkp_fate_${index}`,
            );
          })}
        <div
          ref={lkpRootRef}
          className="lkp-render-root min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-[15.5px] sm:text-[16px] leading-[1.8] selection:bg-sky-400/25"
          dangerouslySetInnerHTML={{ __html: kinhGioiCompiled.html }}
        />
        {middleSlot}
        {endingSlot}
      </div>
    );
  }

  if (!blocks.length) {
    return (
      <div className="min-w-0 max-w-full space-y-3.5">
        {openingSlot}
        <p
          className={`text-sm text-slate-400 transition-opacity duration-700 ease-out ${
            isStreaming ? 'stream-text-breathing' : 'opacity-100'
          }`}
        >
          {emptyPlaceholder}
          {isStreaming && (
            <span
              aria-hidden="true"
              className="stream-caret ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-sky-400 align-baseline"
            />
          )}
        </p>
        {middleSlot}
        {endingSlot}
      </div>
    );
  }

  return (
    <div
      className={`${
        !showRawTags && activeBookSkin !== 'kinh_uyen'
          ? 'ark-kg-prose-frame mes_text '
          : ''
      }min-w-0 max-w-full space-y-3.5 text-[15.5px] leading-[1.8] tracking-[0.006em] transition-opacity duration-700 ease-out ${
        isStreaming ? 'opacity-[0.88]' : 'opacity-100'
      }`}
      data-kg-skin={
        !showRawTags && activeBookSkin !== 'kinh_uyen'
          ? activeBookSkin
          : undefined
      }
    >
      {openingSlot}
      {blocks.map((block, idx) => (
        <React.Fragment key={`${block.kind}_${idx}`}>
          {block.kind === 'wave_mind' ? (
            <WaveMindCard
              content={block.text}
              unclosed={block.unclosed}
              highlightQuery={highlightQuery}
              isActiveStreaming={isStreaming && idx === blocks.length - 1}
            />
          ) : block.kind === 'wave_parallel' ? (
            <WaveParallelCard
              content={block.text}
              unclosed={block.unclosed}
              highlightQuery={highlightQuery}
              isActiveStreaming={isStreaming && idx === blocks.length - 1}
            />
          ) : block.kind === 'extra_story' ? (
            <ExtraStoryProseCard
              title={block.title}
              content={block.text}
              unclosed={block.unclosed}
              highlightQuery={highlightQuery}
              isActiveStreaming={isStreaming && idx === blocks.length - 1}
            />
          ) : block.kind === 'title_card' ? (
            <TitleEffectProseCard
              meta={block.meta}
              title={block.title}
              subtitle={block.subtitle}
              highlightQuery={highlightQuery}
            />
          ) : block.kind === 'fate_ui' ? (
            (() => {
              const normalizedFate = preprocessFateUiAndTripleColons(block.text);
              const wrapped = /<fate_ui\b/i.test(normalizedFate)
                ? normalizedFate
                : `<fate_ui>\n${normalizedFate}\n</fate_ui>`;
              const parsedSegs = splitStoryIntoFateUiSegments(wrapped);
              const parsedBlocks = parsedSegs.flatMap((s) =>
                s.kind === 'fate_ui' ? s.blocks : [],
              );
              if (parsedBlocks.length > 0) {
                return (
                  <div className="ark-ui-island">
                    <FateUiRenderer blocks={parsedBlocks} />
                  </div>
                );
              }
              return (
                <FateUiBlock
                  content={normalizedFate}
                  unclosed={block.unclosed}
                />
              );
            })()
          ) : block.kind === 'hud_card' ? (
            <HudStatusCard
              content={block.text}
              highlightQuery={highlightQuery}
            />
          ) : block.kind === 'lk_stamp' ? (
            <LkStampCard
              content={block.text}
              attrs={block.attrs}
              highlightQuery={highlightQuery}
            />
          ) : block.kind === 'lk_card' ? (
            <LkFramedCard
              tagName={block.tagName}
              content={block.text}
              attrs={block.attrs}
              highlightQuery={highlightQuery}
            />
          ) : (
            <MemoParagraph
              part={block.text}
              initialMetaDepth={block.initialMetaDepth}
              idx={idx}
              highlightQuery={highlightQuery}
              isActiveStreaming={isStreaming && idx === blocks.length - 1}
              knownCharacterKeys={knownCharacterKeys}
              mcNameKey={mcNameKey}
              onCharacterClick={onCharacterClick}
            />
          )}
          {middleSlot && idx === middleInsertAfterIdx && middleSlot}
        </React.Fragment>
      ))}
      {endingSlot}
    </div>
  );
});
