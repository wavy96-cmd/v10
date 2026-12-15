import JSZip from 'jszip';
import type { WorldLorebookEntry } from '../types/ark';
import { extractCharacterCardLorebookEntries } from './lorebook';
import {
  activateCardDisplayRegexRules,
  applySillyTavernRegexRules,
  extractEmbeddedSillyTavernRegexRules,
  extractTavernHelperScriptsFromParsed,
  type SillyTavernRegexRule,
  type TavernHelperScriptItem,
} from './sillyTavernPreset';

export type CardSourceFormat = 'png_ccv3' | 'png_chara' | 'charx' | 'json';

export interface CardCompatibilityReport {
  specVersion: 'V1' | 'V2' | 'V3';
  sourceFormat: CardSourceFormat;
  sourceLabel: string;
  v2FallbackApplied: boolean;
  utf8Verified: boolean;
  jsonAutoRepaired: boolean;
  htmlAutoRepairedCount: number;
  htmlRepairNotes: string[];
  base64PromptStrippedCount: number;
  charxAssetCount: number;
  displayRegexCount: number;
  promptRegexCount: number;
  embeddedScriptCount: number;
  initialVarKeyCount: number;
  lorebookCount: number;
  greetingCount: number;
  hasInteractiveSetupUi: boolean;
  warnings: string[];
}

export interface ParsedSillyTavernCharacterCard {
  name: string;
  nickname: string;
  description: string;
  personality: string;
  scenario: string;
  firstMes: string;
  mesExample: string;
  creatorNotes: string;
  alternateGreetings: string[];
  groupOnlyGreetings: string[];
  systemPrompt: string;
  postHistoryInstructions: string;
  tags: string[];
  creator: string;
  characterVersion: string;
  lorebookEntries: WorldLorebookEntry[];
  regexRules: SillyTavernRegexRule[];
  embeddedScripts: TavernHelperScriptItem[];
  initialVariables?: Record<string, unknown>;
  charxAssets?: Record<string, string>;
  avatarDataUrl?: string;
  specVersion: 'V1' | 'V2' | 'V3';
  sourceFormat: CardSourceFormat;
  sourceFileName: string;
  hasInteractiveHtml: boolean;
  compatibilityReport: CardCompatibilityReport;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ZIP_SIGNATURES = [
  [0x50, 0x4b, 0x03, 0x04],
  [0x50, 0x4b, 0x05, 0x06],
  [0x50, 0x4b, 0x07, 0x08],
];

const CHARX_MAX_FILES = 240;
const CHARX_MAX_SINGLE_ASSET_BYTES = 4 * 1024 * 1024;
const CHARX_MAX_TOTAL_ASSET_BYTES = 18 * 1024 * 1024;
const CHARX_MAX_MAPPED_ASSETS = 36;

const SAFE_CHARX_IMAGE_MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function hasZipSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return ZIP_SIGNATURES.some(
    (sig) =>
      bytes[0] === sig[0] &&
      bytes[1] === sig[1] &&
      bytes[2] === sig[2] &&
      bytes[3] === sig[3],
  );
}

function isSafeZipEntryPath(rawPath: string): boolean {
  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (!normalized || normalized.startsWith('/')) return false;
  if (normalized.includes('\0')) return false;
  const parts = normalized.split('/');
  return !parts.some((seg) => seg === '..');
}

export function detectInteractiveCardHtmlMarkup(text: string): boolean {
  if (!text || !text.includes('<')) return false;
  // Unwrap fenced ```html ... ``` blocks (standard SillyTavern TavernHelper / JS-Slash-Runner output)
  const unwrappedHtmlFences = text.replace(
    /```(?:html?|htm|xml)?[ \t]*(?:\r?\n)?([\s\S]*?)```/gi,
    (full, inner: string) =>
      /<(?:!DOCTYPE|html|body|style|script|div|section|form|button|input|select|table|iframe)\b/i.test(
        inner,
      )
        ? `\n${inner}\n`
        : full,
  );
  const withoutCodeFences = unwrappedHtmlFences.replace(/```[\s\S]*?```/g, '');
  if (
    /<(?:style|script|button|form|input|select|textarea|fieldset|dialog)\b[^>]*>/i.test(
      withoutCodeFences,
    ) ||
    /<iframe\b[^>]*\bsrcdoc\s*=/i.test(withoutCodeFences) ||
    /<!DOCTYPE\b|<html[\s>]/i.test(withoutCodeFences)
  ) {
    return true;
  }
  return /<(?:div|section|article|table|details|main|aside|nav|header|footer)\b[^>]*\b(?:class|id|style|onclick|onchange|onsubmit|data-[a-z0-9_-]+)\s*=/i.test(
    withoutCodeFences,
  );
}

/**
 * Strip oversized inline Base64 data URIs (or giant raw base64 blobs) from prompt-bound
 * Card fields so AI requests never blow up token limits while preserving all narrative & rules.
 */
export function stripLargeBase64FromPromptText(text: string): {
  text: string;
  strippedCount: number;
} {
  if (!text) return { text: '', strippedCount: 0 };
  let strippedCount = 0;
  let out = text.replace(
    /data:(image|audio|video|font|application)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{384,}/gi,
    (_m, mediaType: string) => {
      strippedCount += 1;
      const label =
        String(mediaType || '').toLowerCase() === 'image'
          ? '[Ảnh Base64 đính kèm đã lược để tiết kiệm token]'
          : '[Dữ liệu Base64 đính kèm đã lược]';
      return label;
    },
  );
  // Also catch raw standalone base64 blobs >= 2400 contiguous base64 chars inside prompt fields
  out = out.replace(
    /(?<![A-Za-z0-9+/=])[A-Za-z0-9+/]{2400,}={0,2}(?![A-Za-z0-9+/=])/g,
    () => {
      strippedCount += 1;
      return '[Dữ liệu mã hóa dài đã lược]';
    },
  );
  return { text: out, strippedCount };
}

/**
 * Attempt to repair common JSON issues in SillyTavern cards (UTF-8 BOM, stray NUL/control bytes,
 * trailing commas before } or ], or truncated closing braces/brackets).
 */
export function repairMalformedCardJsonText(rawText: string): {
  parsed: Record<string, unknown>;
  repaired: boolean;
} {
  const cleanedBase = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\u0000+$/g, '')
    .trim();

  if (!cleanedBase) {
    throw new Error('Nội dung JSON thẻ nhân vật bị rỗng.');
  }

  try {
    const direct = JSON.parse(cleanedBase);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return { parsed: direct as Record<string, unknown>, repaired: false };
    }
  } catch {
    // Continue to repair passes
  }

  let candidate = cleanedBase;

  // Unwrap accidental outer markdown code fence
  const fenceMatch = candidate.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    candidate = fenceMatch[1].trim();
  }

  // Extract outermost JSON object if surrounded by stray text
  const firstBrace = candidate.indexOf('{');
  if (firstBrace > 0) {
    candidate = candidate.slice(firstBrace);
  }

  // Remove illegal NUL / unescaped control chars (except \t, \n, \r)
  candidate = candidate.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  // Strip trailing commas before closing } or ] outside strings
  const stripTrailingCommas = (src: string): string => {
    let out = '';
    let inStr = false;
    let escaped = false;
    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      if (inStr) {
        out += ch;
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inStr = false;
        }
        continue;
      }
      if (ch === '"') {
        inStr = true;
        out += ch;
        continue;
      }
      if (ch === ',') {
        let j = i + 1;
        while (j < src.length && /\s/.test(src[j])) j += 1;
        if (src[j] === '}' || src[j] === ']') {
          continue;
        }
      }
      out += ch;
    }
    return out;
  };

  candidate = stripTrailingCommas(candidate);

  try {
    const parsedAfterCommaFix = JSON.parse(candidate);
    if (
      parsedAfterCommaFix &&
      typeof parsedAfterCommaFix === 'object' &&
      !Array.isArray(parsedAfterCommaFix)
    ) {
      return {
        parsed: parsedAfterCommaFix as Record<string, unknown>,
        repaired: true,
      };
    }
  } catch {
    // Try balancing unclosed string / braces / brackets on truncated JSON
  }

  const stack: string[] = [];
  let inStr = false;
  let escaped = false;
  for (let i = 0; i < candidate.length; i += 1) {
    const ch = candidate[i];
    if (inStr) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
    } else if (ch === '{') {
      stack.push('}');
    } else if (ch === '[') {
      stack.push(']');
    } else if ((ch === '}' || ch === ']') && stack.length > 0) {
      if (stack[stack.length - 1] === ch) {
        stack.pop();
      }
    }
  }

  let balanced = candidate;
  if (inStr) {
    if (escaped) balanced += '\\';
    balanced += '"';
  }
  balanced = stripTrailingCommas(balanced.replace(/,\s*$/, ''));
  while (stack.length > 0) {
    balanced += stack.pop();
  }

  const parsedFinal = JSON.parse(balanced);
  if (!parsedFinal || typeof parsedFinal !== 'object' || Array.isArray(parsedFinal)) {
    throw new Error('Dữ liệu JSON thẻ nhân vật không hợp lệ.');
  }
  return {
    parsed: parsedFinal as Record<string, unknown>,
    repaired: true,
  };
}

const AUTO_REPAIR_BALANCED_TAGS = new Set([
  'html',
  'head',
  'body',
  'div',
  'section',
  'article',
  'main',
  'aside',
  'header',
  'footer',
  'nav',
  'form',
  'fieldset',
  'details',
  'summary',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'ul',
  'ol',
  'li',
  'dialog',
  'button',
  'select',
  'textarea',
  'label',
  'figure',
  'figcaption',
  'blockquote',
  'pre',
]);

const AUTO_REPAIR_VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

/**
 * Automatically repair missing closing tags (</style>, </script>, </div>, </section>, </form>, etc.)
 * inside interactive SillyTavern Card greetings so broken HTML never collapses Setup UIs.
 */
export function repairCardInteractiveHtml(rawHtml: string): {
  html: string;
  repaired: boolean;
  fixes: string[];
} {
  if (!rawHtml || !rawHtml.includes('<')) {
    return { html: rawHtml || '', repaired: false, fixes: [] };
  }

  let working = rawHtml;
  const fixes: string[] = [];

  // 1. Repair unclosed <style> tags before any following structural HTML element so Setup UI DOM isn't swallowed
  {
    const styleTokenRe = /<style\b[^>]*>|<\/style\s*>/gi;
    const styleTokens: Array<{ isClose: boolean; index: number; end: number }> = [];
    let sm: RegExpExecArray | null;
    while ((sm = styleTokenRe.exec(working)) !== null) {
      styleTokens.push({
        isClose: sm[0].startsWith('</'),
        index: sm.index,
        end: sm.index + sm[0].length,
      });
    }
    const unclosedStyleEnds: number[] = [];
    let styleDepth = 0;
    let lastOpenEnd = -1;
    for (const tok of styleTokens) {
      if (!tok.isClose) {
        if (styleDepth > 0 && lastOpenEnd !== -1) {
          unclosedStyleEnds.push(tok.index);
          styleDepth = 0;
        }
        styleDepth += 1;
        lastOpenEnd = tok.end;
      } else if (styleDepth > 0) {
        styleDepth -= 1;
        lastOpenEnd = -1;
      }
    }
    if (styleDepth > 0 && lastOpenEnd !== -1) {
      const afterOpen = working.slice(lastOpenEnd);
      const nextHtmlMatch = afterOpen.match(
        /<(?:!doctype|html|head|\/head|body|div|section|main|article|header|footer|nav|aside|form|table|h[1-6]|script|iframe|template)\b/i,
      );
      const insertAt =
        nextHtmlMatch && typeof nextHtmlMatch.index === 'number'
          ? lastOpenEnd + nextHtmlMatch.index
          : working.length;
      unclosedStyleEnds.push(insertAt);
    }
    if (unclosedStyleEnds.length > 0) {
      for (let i = unclosedStyleEnds.length - 1; i >= 0; i -= 1) {
        const pos = unclosedStyleEnds[i];
        working = `${working.slice(0, pos)}</style>${working.slice(pos)}`;
      }
      fixes.push(`Đã tự động đóng ${unclosedStyleEnds.length} thẻ </style> bị thiếu`);
    }
  }

  // 1b. Repair unclosed <script> tags cleanly before </body>, </html>, or end of fragment
  {
    const openCount = working.match(/<script\b[^>]*>/gi)?.length || 0;
    const closeCount = working.match(/<\/script\s*>/gi)?.length || 0;
    if (openCount > closeCount) {
      const missing = openCount - closeCount;
      const suffix = '</script>'.repeat(missing);
      const bodyCloseIdx = working.search(/<\/body\s*>/i);
      const htmlCloseIdx = working.search(/<\/html\s*>/i);
      const insertAt =
        bodyCloseIdx !== -1
          ? bodyCloseIdx
          : htmlCloseIdx !== -1
            ? htmlCloseIdx
            : working.length;
      working = `${working.slice(0, insertAt)}\n${suffix}${working.slice(insertAt)}`;
      fixes.push(`Đã tự động đóng ${missing} thẻ </script> bị thiếu`);
    }
  }

  // 2. Mask <script>, <style>, and HTML comments so JS/CSS text is never inspected as HTML tags
  const protectedChunks: string[] = [];
  const maskChunk = (full: string): string => {
    const idx = protectedChunks.length;
    protectedChunks.push(full);
    return `\uE009ARKFIX_${idx}\uE00A`;
  };
  let masked = working
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, maskChunk)
    .replace(/<!--[\s\S]*?-->/g, maskChunk);

  // 3. Scan remaining tags outside quotes and build open-tag stack
  const openStack: string[] = [];
  const tagTokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?:\s+(?:"[^"]*"|'[^']*'|[^>"'])*)?\s*(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = tagTokenRe.exec(masked)) !== null) {
    const isClose = m[1] === '/';
    const tagName = m[2].toLowerCase();
    const isSelfClosing = m[3] === '/' || AUTO_REPAIR_VOID_TAGS.has(tagName);
    if (!AUTO_REPAIR_BALANCED_TAGS.has(tagName)) continue;

    if (!isClose) {
      if (!isSelfClosing) {
        openStack.push(tagName);
      }
    } else {
      const matchIdx = openStack.lastIndexOf(tagName);
      if (matchIdx !== -1) {
        openStack.splice(matchIdx);
      }
    }
  }

  if (openStack.length > 0) {
    // Separate structural </body>/</html> from inner container tags
    const innerUnclosed = openStack.filter((t) => t !== 'body' && t !== 'html' && t !== 'head');
    const outerUnclosed = openStack.filter((t) => t === 'head' || t === 'body' || t === 'html');

    if (innerUnclosed.length > 0) {
      const closingInner = [...innerUnclosed]
        .reverse()
        .map((t) => `</${t}>`)
        .join('');
      const bodyCloseIdx = masked.search(/<\/body\s*>/i);
      const htmlCloseIdx = masked.search(/<\/html\s*>/i);
      const insertAt =
        bodyCloseIdx !== -1
          ? bodyCloseIdx
          : htmlCloseIdx !== -1
            ? htmlCloseIdx
            : masked.length;
      masked = `${masked.slice(0, insertAt)}${closingInner}${masked.slice(insertAt)}`;
      const uniqueClosed = Array.from(new Set(innerUnclosed))
        .slice(0, 4)
        .map((t) => `</${t}>`)
        .join(', ');
      fixes.push(
        `Đã tự động bổ sung ${innerUnclosed.length} thẻ đóng bị thiếu (${uniqueClosed})`,
      );
    }

    if (outerUnclosed.length > 0) {
      const closingOuter = [...outerUnclosed]
        .reverse()
        .map((t) => `</${t}>`)
        .join('');
      masked = `${masked}\n${closingOuter}`;
      fixes.push(
        `Đã tự động đóng khung tài liệu (${outerUnclosed.map((t) => `</${t}>`).join(', ')})`,
      );
    }
  }

  const restored =
    protectedChunks.length > 0
      ? masked.replace(
          /\uE009ARKFIX_(\d+)\uE00A/g,
          (_full, idxStr: string) => protectedChunks[Number(idxStr)] ?? '',
        )
      : masked;

  return {
    html: restored,
    repaired: fixes.length > 0,
    fixes,
  };
}

/**
 * Rewrite CHARX asset references (embeded://assets/..., ccdefault:, assets/..., {{asset::name}})
 * in display HTML/greetings to their extracted safe data URLs.
 */
export function resolveCharxAssetReferences(
  text: string,
  charxAssets?: Record<string, string> | null,
): string {
  if (!text || !charxAssets || Object.keys(charxAssets).length === 0) {
    return text || '';
  }

  const lookup = new Map<string, string>();
  for (const [k, v] of Object.entries(charxAssets)) {
    if (!k || !v) continue;
    const norm = k.trim().replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
    lookup.set(norm, v);
    const noLeadingSlash = norm.replace(/^\/+/, '');
    lookup.set(noLeadingSlash, v);
    const baseName = noLeadingSlash.split('/').pop() || '';
    if (baseName && !lookup.has(baseName)) {
      lookup.set(baseName, v);
    }
    const baseNoExt = baseName.replace(/\.[^.]+$/, '');
    if (baseNoExt && !lookup.has(baseNoExt)) {
      lookup.set(baseNoExt, v);
    }
  }

  const findAsset = (rawRef: string): string | undefined => {
    const cleaned = rawRef
      .trim()
      .replace(/^embeded:\/\//i, '')
      .replace(/^embedded:\/\//i, '')
      .replace(/^ccdefault:/i, '')
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
      .replace(/^\/+/, '')
      .toLowerCase();
    if (!cleaned) return undefined;
    return (
      lookup.get(cleaned) ||
      lookup.get(`assets/${cleaned}`) ||
      lookup.get(cleaned.split('/').pop() || '') ||
      lookup.get((cleaned.split('/').pop() || '').replace(/\.[^.]+$/, ''))
    );
  };

  let out = text;

  // Replace embeded://assets/... and embedded://assets/...
  out = out.replace(
    /embedd?ed:\/\/([A-Za-z0-9_./-]+)/gi,
    (full, relPath: string) => findAsset(relPath) || full,
  );

  // Replace {{asset::name}} / {{img::name}}
  out = out.replace(
    /\{\{\s*(?:asset|img)\s*::\s*([^}]+?)\s*\}\}/gi,
    (full, assetKey: string) => findAsset(assetKey) || full,
  );

  // Replace src="assets/..." or url(assets/...) or src="ccdefault:..."
  out = out.replace(
    /(src|href|poster)\s*=\s*(["'])(ccdefault:[^"']+|(?:\.\/)?assets\/[^"']+)\2/gi,
    (full, attr: string, quote: string, ref: string) => {
      const resolved = findAsset(ref);
      return resolved ? `${attr}=${quote}${resolved}${quote}` : full;
    },
  );
  out = out.replace(
    /url\(\s*(["']?)(ccdefault:[^)"']+|(?:\.\/)?assets\/[^)"']+)\1\s*\)/gi,
    (full, quote: string, ref: string) => {
      const resolved = findAsset(ref);
      return resolved ? `url(${quote || '"'}${resolved}${quote || '"'})` : full;
    },
  );

  return out;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function decodeLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    out += String.fromCharCode(...slice);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function decompressZlibBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ giải nén chunk nén trong file PNG.');
  }
  const formats: Array<'deflate' | 'deflate-raw'> = ['deflate', 'deflate-raw'];
  let lastError: unknown = null;
  for (const format of formats) {
    try {
      const ds = new DecompressionStream(format);
      const copyBuffer = new Uint8Array(bytes).buffer;
      const stream = new Blob([copyBuffer])
        .stream()
        .pipeThrough(ds as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
      const ab = await new Response(stream).arrayBuffer();
      return new Uint8Array(ab);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Không giải nén được dữ liệu PNG iTXt/zTXt.');
}

function decodeBase64Utf8Json(rawPayload: string): {
  parsed: Record<string, unknown>;
  repaired: boolean;
} {
  let trimmed = rawPayload.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('Payload thẻ nhân vật trong ảnh PNG bị rỗng.');
  }

  // Handle accidental surrounding quotes or data-URI prefix
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  const dataUriBase64Match = trimmed.match(/^data:[^;]+;base64,([\s\S]+)$/i);
  if (dataUriBase64Match && dataUriBase64Match[1]) {
    trimmed = dataUriBase64Match[1].trim();
  }

  // Some exporters store raw UTF-8 JSON directly in tEXt/iTXt instead of base64
  if (trimmed.startsWith('{')) {
    return repairMalformedCardJsonText(trimmed);
  }

  let normalized = trimmed
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  const mod = normalized.length % 4;
  if (mod > 0) {
    normalized += '='.repeat(4 - mod);
  }

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const jsonText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  return repairMalformedCardJsonText(jsonText);
}

async function extractPngCardPayload(buffer: ArrayBuffer): Promise<{
  raw: Record<string, unknown>;
  sourceFormat: 'png_ccv3' | 'png_chara';
  jsonAutoRepaired: boolean;
  fallbackWarning?: string;
}> {
  const bytes = new Uint8Array(buffer);
  if (!hasPngSignature(bytes)) {
    throw new Error('File không đúng định dạng ảnh PNG hợp lệ.');
  }

  const payloads = new Map<string, string>();
  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  let offset = 8;

  while (offset + 12 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) break;

    if (type === 'tEXt') {
      const chunk = bytes.subarray(dataStart, dataEnd);
      const nullIdx = chunk.indexOf(0);
      if (nullIdx > 0) {
        const keyword = decodeLatin1(chunk.subarray(0, nullIdx)).trim().toLowerCase();
        if (keyword === 'ccv3' || keyword === 'chara') {
          const valBytes = chunk.subarray(nullIdx + 1);
          // Decode as UTF-8 when raw JSON is placed in tEXt so Vietnamese/Chinese stay intact
          const asUtf8 = utf8Decoder.decode(valBytes);
          const text = asUtf8.trim().startsWith('{')
            ? asUtf8
            : decodeLatin1(valBytes);
          if (text.trim()) payloads.set(keyword, text);
        }
      }
    } else if (type === 'zTXt') {
      const chunk = bytes.subarray(dataStart, dataEnd);
      const nullIdx = chunk.indexOf(0);
      if (nullIdx > 0 && nullIdx + 2 <= chunk.length) {
        const keyword = decodeLatin1(chunk.subarray(0, nullIdx)).trim().toLowerCase();
        if (keyword === 'ccv3' || keyword === 'chara') {
          try {
            const decompressed = await decompressZlibBytes(
              chunk.subarray(nullIdx + 2),
            );
            const text = utf8Decoder.decode(decompressed);
            if (text.trim()) payloads.set(keyword, text);
          } catch {
            // Skip malformed compressed chunk
          }
        }
      }
    } else if (type === 'iTXt') {
      const chunk = bytes.subarray(dataStart, dataEnd);
      const kwEnd = chunk.indexOf(0);
      if (kwEnd > 0 && kwEnd + 3 < chunk.length) {
        const keyword = decodeLatin1(chunk.subarray(0, kwEnd)).trim().toLowerCase();
        if (keyword === 'ccv3' || keyword === 'chara') {
          const compressionFlag = chunk[kwEnd + 1];
          let cursor = kwEnd + 3;
          const langEnd = chunk.indexOf(0, cursor);
          if (langEnd !== -1) {
            cursor = langEnd + 1;
            const transEnd = chunk.indexOf(0, cursor);
            if (transEnd !== -1) {
              cursor = transEnd + 1;
              let textBytes: Uint8Array = chunk.subarray(cursor);
              if (compressionFlag === 1) {
                textBytes = await decompressZlibBytes(textBytes);
              }
              const text = utf8Decoder.decode(textBytes);
              if (text.trim()) payloads.set(keyword, text);
            }
          }
        }
      }
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  // Prioritize V3 (ccv3) over V2 (chara), falling back cleanly to chara if ccv3 is corrupted
  const ccv3Payload = payloads.get('ccv3');
  const charaPayload = payloads.get('chara');
  if (!ccv3Payload && !charaPayload) {
    throw new Error(
      'Không tìm thấy dữ liệu Character Card (ccv3 / chara) trong ảnh PNG này.',
    );
  }

  let fallbackWarning: string | undefined;
  if (ccv3Payload) {
    try {
      const decoded = decodeBase64Utf8Json(ccv3Payload);
      return {
        raw: decoded.parsed,
        sourceFormat: 'png_ccv3',
        jsonAutoRepaired: decoded.repaired,
      };
    } catch (ccv3Err) {
      if (!charaPayload) {
        throw ccv3Err;
      }
      fallbackWarning =
        'Chunk ccv3 bị lỗi cấu trúc, đã tự động chuyển sang đọc chunk chara dự phòng.';
    }
  }

  const decodedChara = decodeBase64Utf8Json(charaPayload!);
  return {
    raw: decodedChara.parsed,
    sourceFormat: 'png_chara',
    jsonAutoRepaired: decodedChara.repaired,
    ...(fallbackWarning ? { fallbackWarning } : {}),
  };
}

async function createAvatarThumbnailFromBlob(
  blob: Blob,
): Promise<string | undefined> {
  if (typeof document === 'undefined') {
    return undefined;
  }
  let objectUrl = '';
  try {
    objectUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không tải được ảnh đại diện Card.'));
      el.src = objectUrl;
    });
    const maxEdge = 240;
    const w = img.naturalWidth || img.width || maxEdge;
    const h = img.naturalHeight || img.height || maxEdge;
    const scale = Math.min(1, maxEdge / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const webp = canvas.toDataURL('image/webp', 0.84);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    return undefined;
  } finally {
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }
  }
}

async function extractCharxCardPackage(buffer: ArrayBuffer): Promise<{
  raw: Record<string, unknown>;
  avatarDataUrl?: string;
  charxAssets: Record<string, string>;
  jsonAutoRepaired: boolean;
  warnings: string[];
}> {
  const zip = await JSZip.loadAsync(buffer);
  const warnings: string[] = [];

  const allEntries = Object.values(zip.files).filter((f) => !f.dir);
  if (allEntries.length > CHARX_MAX_FILES) {
    warnings.push(
      `Gói .charx chứa ${allEntries.length} tệp; chỉ nạp tối đa ${CHARX_MAX_FILES} tệp đầu tiên để đảm bảo tốc độ.`,
    );
  }
  const safeEntries = allEntries
    .slice(0, CHARX_MAX_FILES)
    .filter((entry) => isSafeZipEntryPath(entry.name));

  // Locate card.json (prefer root card.json, otherwise shallowest card.json)
  const cardJsonEntry = safeEntries
    .filter((entry) => /(?:^|\/)card\.json$/i.test(entry.name.replace(/\\/g, '/')))
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length)[0];

  if (!cardJsonEntry) {
    throw new Error('Không tìm thấy tệp card.json bên trong gói .charx này.');
  }

  const cardJsonBytes = await cardJsonEntry.async('uint8array');
  const cardJsonText = new TextDecoder('utf-8', { fatal: false }).decode(cardJsonBytes);
  const { parsed: raw, repaired: jsonAutoRepaired } =
    repairMalformedCardJsonText(cardJsonText);

  const nestedData =
    raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? (raw.data as Record<string, unknown>)
      : raw;

  // Map V3 data.assets[] declarations (name -> uri) to locate main icon & named assets
  const assetUriToNames = new Map<string, string[]>();
  let declaredMainIconUri = '';
  if (Array.isArray(nestedData.assets)) {
    for (const item of nestedData.assets) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const uri = asString(rec.uri)
        .trim()
        .replace(/^embedd?ed:\/\//i, '')
        .replace(/\\/g, '/')
        .replace(/^\/+/, '');
      const assetName = asString(rec.name).trim();
      const assetType = asString(rec.type).trim().toLowerCase();
      if (uri) {
        const keyLower = uri.toLowerCase();
        const prev = assetUriToNames.get(keyLower) || [];
        if (assetName) prev.push(assetName);
        assetUriToNames.set(keyLower, prev);
        if (
          !declaredMainIconUri &&
          assetType === 'icon' &&
          (!assetName || assetName.toLowerCase() === 'main')
        ) {
          declaredMainIconUri = keyLower;
        }
      }
    }
  }

  const charxAssets: Record<string, string> = {};
  let totalAssetBytes = 0;
  let mappedCount = 0;
  let primaryIconBytes: Uint8Array | null = null;
  let primaryIconMime = 'image/png';

  const assetEntries = safeEntries.filter((entry) => {
    const norm = entry.name.replace(/\\/g, '/').replace(/^\.\//, '');
    if (/(?:^|\/)card\.json$/i.test(norm)) return false;
    return /(?:^|\/)assets\//i.test(norm) || /\.(?:png|jpe?g|webp|gif|avif)$/i.test(norm);
  });

  // Sort icon entries first so avatar is always resolved even when total asset size cap is reached
  assetEntries.sort((a, b) => {
    const aNorm = a.name.replace(/\\/g, '/').toLowerCase();
    const bNorm = b.name.replace(/\\/g, '/').toLowerCase();
    const aScore =
      (declaredMainIconUri && aNorm.endsWith(declaredMainIconUri) ? 0 : 1) +
      (aNorm.includes('/icon/') || aNorm.startsWith('assets/icon/') ? 0 : 2);
    const bScore =
      (declaredMainIconUri && bNorm.endsWith(declaredMainIconUri) ? 0 : 1) +
      (bNorm.includes('/icon/') || bNorm.startsWith('assets/icon/') ? 0 : 2);
    return aScore - bScore;
  });

  for (const entry of assetEntries) {
    const normPath = entry.name
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
      .replace(/^\/+/, '');
    const ext = (normPath.split('.').pop() || '').toLowerCase();
    const mime = SAFE_CHARX_IMAGE_MIME_BY_EXT[ext];
    if (!mime) continue; // Only allow safe raster image formats (never inline SVG scripts)

    const bytes = await entry.async('uint8array');
    if (!bytes.byteLength || bytes.byteLength > CHARX_MAX_SINGLE_ASSET_BYTES) {
      continue;
    }

    const lowerPath = normPath.toLowerCase();
    const isIconCandidate =
      (declaredMainIconUri && lowerPath.endsWith(declaredMainIconUri)) ||
      /(?:^|\/)assets\/icon\/(?:images\/)?main\./i.test(lowerPath) ||
      /(?:^|\/)assets\/icon\//i.test(lowerPath);

    if (!primaryIconBytes && isIconCandidate) {
      primaryIconBytes = bytes;
      primaryIconMime = mime;
    }

    if (
      mappedCount < CHARX_MAX_MAPPED_ASSETS &&
      totalAssetBytes + bytes.byteLength <= CHARX_MAX_TOTAL_ASSET_BYTES
    ) {
      const dataUrl = `data:${mime};base64,${bytesToBase64(bytes)}`;
      charxAssets[normPath] = dataUrl;
      const aliases = assetUriToNames.get(lowerPath) || [];
      for (const alias of aliases) {
        if (alias && !charxAssets[alias]) {
          charxAssets[alias] = dataUrl;
        }
      }
      totalAssetBytes += bytes.byteLength;
      mappedCount += 1;
    }
  }

  // Fallback icon: first safe image found in archive
  if (!primaryIconBytes && assetEntries.length > 0) {
    for (const entry of assetEntries) {
      const ext = (entry.name.split('.').pop() || '').toLowerCase();
      const mime = SAFE_CHARX_IMAGE_MIME_BY_EXT[ext];
      if (!mime) continue;
      const bytes = await entry.async('uint8array');
      if (bytes.byteLength > 0 && bytes.byteLength <= CHARX_MAX_SINGLE_ASSET_BYTES) {
        primaryIconBytes = bytes;
        primaryIconMime = mime;
        break;
      }
    }
  }

  let avatarDataUrl: string | undefined;
  if (primaryIconBytes) {
    const iconBuffer = new Uint8Array(primaryIconBytes).buffer;
    const iconBlob = new Blob([iconBuffer], { type: primaryIconMime });
    avatarDataUrl =
      (await createAvatarThumbnailFromBlob(iconBlob)) ||
      (primaryIconBytes.byteLength <= 350 * 1024
        ? `data:${primaryIconMime};base64,${bytesToBase64(primaryIconBytes)}`
        : undefined);
  }

  return {
    raw,
    avatarDataUrl,
    charxAssets,
    jsonAutoRepaired,
    warnings,
  };
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function pickCardString(
  data: Record<string, unknown>,
  raw: Record<string, unknown>,
  key: string,
  trackFallback?: () => void,
): string {
  const fromData = asString(data[key]);
  const fromRaw = asString(raw[key]);
  if (fromData && !fromRaw && data !== raw && trackFallback) {
    trackFallback();
  }
  return fromData || fromRaw;
}

function pickCardStringArray(
  data: Record<string, unknown>,
  raw: Record<string, unknown>,
  key: string,
  trackFallback?: () => void,
): string[] {
  const fromData = Array.isArray(data[key]) ? data[key] : null;
  const fromRaw = Array.isArray(raw[key]) ? raw[key] : null;
  if (fromData && !fromRaw && data !== raw && trackFallback) {
    trackFallback();
  }
  const chosen = fromData || fromRaw || [];
  return chosen.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  );
}

/**
 * Extract default MVU / TavernHelper variables bundled inside [InitVar] lorebook entries
 * (a widespread SillyTavern V3 MVU card convention).
 */
function extractInitVarsFromLorebookEntries(
  entries: WorldLorebookEntry[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const entry of entries) {
    const label = `${entry.name || ''} ${(entry.keywords || []).join(' ')}`.toLowerCase();
    const isInitVarEntry =
      /\[?\s*init\s*var\s*\]?|init_var|mvu_init|变量初始化|初始变量|khởi tạo biến|khoi tao bien/i.test(
        label,
      );
    if (!isInitVarEntry) continue;
    const content = String(entry.content || '').trim();
    if (!content) continue;

    // Try fenced JSON block or raw JSON object
    const fenceMatch = content.match(/```(?:json|jsonc)?\s*([\s\S]*?)```/i);
    const jsonCandidate = (fenceMatch?.[1] || content).trim();
    if (jsonCandidate.includes('{')) {
      try {
        const { parsed } = repairMalformedCardJsonText(jsonCandidate);
        if (
          parsed.stat_data &&
          typeof parsed.stat_data === 'object' &&
          !Array.isArray(parsed.stat_data)
        ) {
          Object.assign(out, parsed);
        } else {
          out.stat_data = {
            ...((out.stat_data &&
            typeof out.stat_data === 'object' &&
            !Array.isArray(out.stat_data)
              ? (out.stat_data as Record<string, unknown>)
              : {})),
            ...parsed,
          };
        }
      } catch {
        // Ignore non-JSON InitVar notes (e.g. YAML handled by runtime)
      }
    }
  }
  return out;
}

function normalizeParsedCardObject(
  raw: Record<string, unknown>,
  sourceFileName: string,
  options?: {
    avatarDataUrl?: string;
    sourceFormat?: CardSourceFormat;
    charxAssets?: Record<string, string>;
    jsonAutoRepaired?: boolean;
    extraWarnings?: string[];
  },
): ParsedSillyTavernCharacterCard {
  const nestedData =
    raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? (raw.data as Record<string, unknown>)
      : null;

  const data = nestedData || raw;
  const specRaw = asString(raw.spec).trim().toLowerCase();
  const specVersionRaw = asString(raw.spec_version).trim();
  const specVersion: 'V1' | 'V2' | 'V3' =
    specRaw === 'chara_card_v3' || /^3(?:\.|$)/.test(specVersionRaw)
      ? 'V3'
      : specRaw === 'chara_card_v2' || nestedData
        ? 'V2'
        : 'V1';

  let v2FallbackApplied = false;
  const markV2Fallback = () => {
    v2FallbackApplied = true;
  };

  const fallbackName =
    sourceFileName.replace(/\.(png|json|charx|zip)$/i, '').trim() || 'Thế Giới Mới';
  const name =
    pickCardString(data, raw, 'name', markV2Fallback).trim() || fallbackName;
  const nickname = pickCardString(data, raw, 'nickname', markV2Fallback).trim();

  // Strip oversized base64 image blobs ONLY from prompt-bound fields to protect AI token budget
  let base64PromptStrippedCount = 0;
  const cleanPromptField = (val: string): string => {
    const res = stripLargeBase64FromPromptText(val);
    base64PromptStrippedCount += res.strippedCount;
    return res.text;
  };

  const description = cleanPromptField(
    pickCardString(data, raw, 'description', markV2Fallback),
  );
  const personality = cleanPromptField(
    pickCardString(data, raw, 'personality', markV2Fallback),
  );
  const scenario = cleanPromptField(
    pickCardString(data, raw, 'scenario', markV2Fallback),
  );
  const mesExample = cleanPromptField(
    pickCardString(data, raw, 'mes_example', markV2Fallback),
  );
  const creatorNotes = cleanPromptField(
    pickCardString(data, raw, 'creator_notes', markV2Fallback),
  );
  const systemPrompt = cleanPromptField(
    pickCardString(data, raw, 'system_prompt', markV2Fallback),
  );
  const postHistoryInstructions = cleanPromptField(
    pickCardString(data, raw, 'post_history_instructions', markV2Fallback),
  );
  const creator = pickCardString(data, raw, 'creator', markV2Fallback).trim();
  const characterVersion = pickCardString(
    data,
    raw,
    'character_version',
    markV2Fallback,
  ).trim();
  const tags = pickCardStringArray(data, raw, 'tags', markV2Fallback);

  const charxAssets = options?.charxAssets;

  // Greetings: preserve verbatim HTML/<style>/<script>, resolve CHARX assets, and auto-repair missing closing tags
  const htmlRepairNotes: string[] = [];
  let htmlAutoRepairedCount = 0;

  const prepareGreeting = (rawGreeting: string, label: string): string => {
    if (!rawGreeting) return '';
    const withAssets = resolveCharxAssetReferences(rawGreeting, charxAssets);
    if (!detectInteractiveCardHtmlMarkup(withAssets)) {
      return withAssets;
    }
    const repaired = repairCardInteractiveHtml(withAssets);
    if (repaired.repaired) {
      htmlAutoRepairedCount += 1;
      for (const note of repaired.fixes) {
        htmlRepairNotes.push(`${label}: ${note}`);
      }
    }
    return repaired.html;
  };

  const rawFirstMes = pickCardString(data, raw, 'first_mes', markV2Fallback);
  const firstMes = prepareGreeting(rawFirstMes, 'Lời mở đầu gốc (#0)');

  const rawAlternateGreetings = pickCardStringArray(
    data,
    raw,
    'alternate_greetings',
    markV2Fallback,
  );
  const alternateGreetings = rawAlternateGreetings.map((g, idx) =>
    prepareGreeting(g, `Greeting #${idx + 1}`),
  );

  const groupOnlyGreetings = pickCardStringArray(
    data,
    raw,
    'group_only_greetings',
    markV2Fallback,
  ).map((g, idx) => prepareGreeting(g, `Group Greeting #${idx + 1}`));

  // Extract 100% of character_book.entries + extended card lorebook fields -> WorldLorebookEntry[]
  const lorebookEntries = extractCharacterCardLorebookEntries(raw, data);

  // Extract extensions.regex_scripts & TavernHelper embedded scripts/variables from BOTH data.extensions and raw.extensions
  // (including stringified JSON extensions, TavernHelper, character_book, and world_info locations)
  const parseExtRecord = (val: unknown): Record<string, unknown> | undefined => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return val as Record<string, unknown>;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
          }
        } catch {
          // Ignore malformed stringified extensions
        }
      }
    }
    return undefined;
  };

  const dataExt = parseExtRecord(data.extensions);
  const rawExt = parseExtRecord(raw.extensions);

  const extractExtensionSources = [
    dataExt,
    rawExt,
    data.regex_scripts ? { regex_scripts: data.regex_scripts } : undefined,
    raw.regex_scripts ? { regex_scripts: raw.regex_scripts } : undefined,
    data.regexScripts ? { regexScripts: data.regexScripts } : undefined,
    raw.regexScripts ? { regexScripts: raw.regexScripts } : undefined,
    data.regexRules ? { regexRules: data.regexRules } : undefined,
    raw.regexRules ? { regexRules: raw.regexRules } : undefined,
    data.scripts ? { scripts: data.scripts } : undefined,
    raw.scripts ? { scripts: raw.scripts } : undefined,
    data.TavernHelper ? { TavernHelper: data.TavernHelper } : undefined,
    raw.TavernHelper ? { TavernHelper: raw.TavernHelper } : undefined,
    data.tavern_helper ? { tavern_helper: data.tavern_helper } : undefined,
    raw.tavern_helper ? { tavern_helper: raw.tavern_helper } : undefined,
    data.tavernHelper ? { tavernHelper: data.tavernHelper } : undefined,
    raw.tavernHelper ? { tavernHelper: raw.tavernHelper } : undefined,
    data.character_book ? { character_book: data.character_book } : undefined,
    raw.character_book ? { character_book: raw.character_book } : undefined,
    data.world_info ? { world_info: data.world_info } : undefined,
    raw.world_info ? { world_info: raw.world_info } : undefined,
    data.worldInfo ? { worldInfo: data.worldInfo } : undefined,
    raw.worldInfo ? { worldInfo: raw.worldInfo } : undefined,
  ].filter(Boolean);

  const regexRules = activateCardDisplayRegexRules(
    extractEmbeddedSillyTavernRegexRules(extractExtensionSources),
  );
  const embeddedScripts = extractTavernHelperScriptsFromParsed(
    extractExtensionSources,
    sourceFileName,
  );

  // Extract initial variables bundled in extensions (variables, MVU, TavernHelper, JS-Slash-Runner) + [InitVar] lorebook
  const initialVariables: Record<string, unknown> = {
    ...extractInitVarsFromLorebookEntries(lorebookEntries),
  };

  const mergeVarObject = (obj: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(obj)) {
      if (
        k === 'stat_data' &&
        v &&
        typeof v === 'object' &&
        !Array.isArray(v) &&
        initialVariables.stat_data &&
        typeof initialVariables.stat_data === 'object' &&
        !Array.isArray(initialVariables.stat_data)
      ) {
        initialVariables.stat_data = {
          ...(initialVariables.stat_data as Record<string, unknown>),
          ...(v as Record<string, unknown>),
        };
      } else {
        initialVariables[k] = v;
      }
    }
  };

  const extractHelperVars = (node: unknown, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 6) return;
    if (Array.isArray(node)) {
      if (
        node.length === 2 &&
        typeof node[0] === 'string' &&
        /^(?:variables|global_variables|preset_variables|stat_data|mvu)$/i.test(
          node[0].trim(),
        ) &&
        node[1] &&
        typeof node[1] === 'object' &&
        !Array.isArray(node[1])
      ) {
        if (node[0].trim().toLowerCase() === 'stat_data') {
          mergeVarObject({ stat_data: node[1] });
        } else {
          mergeVarObject(node[1] as Record<string, unknown>);
        }
        return;
      }
      for (const item of node) {
        extractHelperVars(item, depth + 1);
      }
      return;
    }
    const rec = node as Record<string, unknown>;
    for (const varKey of ['variables', 'global_variables', 'preset_variables']) {
      if (
        rec[varKey] &&
        typeof rec[varKey] === 'object' &&
        !Array.isArray(rec[varKey])
      ) {
        mergeVarObject(rec[varKey] as Record<string, unknown>);
      }
    }
    if (
      rec.stat_data &&
      typeof rec.stat_data === 'object' &&
      !Array.isArray(rec.stat_data)
    ) {
      mergeVarObject({ stat_data: rec.stat_data });
    }
    for (const k of [
      'TavernHelper',
      'tavern_helper',
      'tavernHelper',
      'JS-Slash-Runner',
      'js_slash_runner',
      'mvu',
      'MVU',
    ]) {
      if (rec[k] && typeof rec[k] === 'object') {
        extractHelperVars(rec[k], depth + 1);
      }
    }
  };
  extractHelperVars(dataExt);
  extractHelperVars(rawExt);

  const checkGreetingInteractive = (greeting: string): boolean => {
    if (!greeting) return false;
    if (detectInteractiveCardHtmlMarkup(greeting)) return true;
    if (regexRules.length > 0) {
      const rendered = applySillyTavernRegexRules(greeting, 'display', regexRules);
      if (rendered !== greeting && detectInteractiveCardHtmlMarkup(rendered)) {
        return true;
      }
    }
    return false;
  };

  const hasInteractiveHtml =
    checkGreetingInteractive(firstMes) ||
    alternateGreetings.some((g) => checkGreetingInteractive(g));

  const sourceFormat: CardSourceFormat = options?.sourceFormat || 'json';
  const sourceLabel =
    sourceFormat === 'png_ccv3'
      ? 'PNG · Chunk ccv3 (V3)'
      : sourceFormat === 'png_chara'
        ? 'PNG · Chunk chara'
        : sourceFormat === 'charx'
          ? 'Gói CHARX (.charx)'
          : 'Tệp JSON (.json)';

  const displayRegexCount = regexRules.filter(
    (r) => r.enabled && (r.scope === 'display' || r.scope === 'both'),
  ).length;
  const promptRegexCount = regexRules.filter(
    (r) => r.enabled && (r.scope === 'prompt' || r.scope === 'both'),
  ).length;

  const warnings: string[] = [...(options?.extraWarnings || [])];
  if (!firstMes.trim() && alternateGreetings.length === 0) {
    warnings.push('Card chưa có lời mở đầu (first_mes); hệ thống sẽ tạo lời dẫn khởi đầu mặc định.');
  }
  if (base64PromptStrippedCount > 0) {
    warnings.push(
      `Đã tự động lược bỏ ${base64PromptStrippedCount} chuỗi Base64 ảnh quá lớn khỏi prompt gửi AI để tránh tràn token.`,
    );
  }
  if (options?.jsonAutoRepaired) {
    warnings.push('Đã tự động sửa lỗi cấu trúc JSON bị thiếu ngoặc/dấu phẩy thừa khi giải mã Card.');
  }
  if (htmlAutoRepairedCount > 0) {
    warnings.push(
      `Đã tự động vá thẻ đóng HTML bị thiếu trong ${htmlAutoRepairedCount} lời chào để khung khởi tạo hiển thị ổn định.`,
    );
  }

  const charxAssetCount = charxAssets ? Object.keys(charxAssets).length : 0;

  const compatibilityReport: CardCompatibilityReport = {
    specVersion,
    sourceFormat,
    sourceLabel,
    v2FallbackApplied,
    utf8Verified: true,
    jsonAutoRepaired: Boolean(options?.jsonAutoRepaired),
    htmlAutoRepairedCount,
    htmlRepairNotes,
    base64PromptStrippedCount,
    charxAssetCount,
    displayRegexCount,
    promptRegexCount,
    embeddedScriptCount: embeddedScripts.length,
    initialVarKeyCount: Object.keys(initialVariables).length,
    lorebookCount: lorebookEntries.length,
    greetingCount: (firstMes ? 1 : 0) + alternateGreetings.length,
    hasInteractiveSetupUi: hasInteractiveHtml,
    warnings,
  };

  return {
    name,
    nickname,
    description,
    personality,
    scenario,
    firstMes,
    mesExample,
    creatorNotes,
    alternateGreetings,
    groupOnlyGreetings,
    systemPrompt,
    postHistoryInstructions,
    tags,
    creator,
    characterVersion,
    lorebookEntries,
    regexRules,
    embeddedScripts,
    ...(Object.keys(initialVariables).length > 0 ? { initialVariables } : {}),
    ...(charxAssetCount > 0 ? { charxAssets } : {}),
    ...(options?.avatarDataUrl ? { avatarDataUrl: options.avatarDataUrl } : {}),
    specVersion,
    sourceFormat,
    sourceFileName,
    hasInteractiveHtml,
    compatibilityReport,
  };
}

export async function parseSillyTavernCharacterCardBuffer(
  buffer: ArrayBuffer,
  sourceFileName: string,
  mimeType = '',
): Promise<ParsedSillyTavernCharacterCard> {
  const bytes = new Uint8Array(buffer);
  const lowerName = sourceFileName.toLowerCase();
  const lowerMime = mimeType.toLowerCase();

  // 1. CHARX (.charx / ZIP archive)
  const isCharxOrZip =
    hasZipSignature(bytes) ||
    lowerName.endsWith('.charx') ||
    lowerName.endsWith('.zip') ||
    lowerMime === 'application/zip' ||
    lowerMime === 'application/x-zip-compressed';

  if (isCharxOrZip) {
    const pkg = await extractCharxCardPackage(buffer);
    return normalizeParsedCardObject(pkg.raw, sourceFileName, {
      avatarDataUrl: pkg.avatarDataUrl,
      sourceFormat: 'charx',
      charxAssets: pkg.charxAssets,
      jsonAutoRepaired: pkg.jsonAutoRepaired,
      extraWarnings: pkg.warnings,
    });
  }

  // 2. PNG Card (ccv3 prioritized over chara, UTF-8 Base64)
  const isPng =
    hasPngSignature(bytes) ||
    lowerMime === 'image/png' ||
    lowerName.endsWith('.png');

  if (isPng) {
    const pngBlob = new Blob([buffer], { type: 'image/png' });
    const [extracted, avatarDataUrl] = await Promise.all([
      extractPngCardPayload(buffer),
      createAvatarThumbnailFromBlob(pngBlob),
    ]);
    return normalizeParsedCardObject(extracted.raw, sourceFileName, {
      avatarDataUrl,
      sourceFormat: extracted.sourceFormat,
      jsonAutoRepaired: extracted.jsonAutoRepaired,
      extraWarnings: extracted.fallbackWarning ? [extracted.fallbackWarning] : [],
    });
  }

  // 3. JSON Card (V1 / V2 / V3 with UTF-8 + auto-repair)
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim();
  if (/^(?:<!doctype|<html)/i.test(text)) {
    throw new Error(
      'Link trả về trang HTML thay vì tệp .png, .charx hoặc .json trực tiếp. Hãy sao chép đúng link trực tiếp hoặc tải tệp về máy.',
    );
  }
  let parsed: Record<string, unknown>;
  let jsonAutoRepaired = false;
  try {
    const res = repairMalformedCardJsonText(text);
    parsed = res.parsed;
    jsonAutoRepaired = res.repaired;
  } catch {
    throw new Error('Dữ liệu không phải ảnh PNG có gắn Card, tệp .charx hay tệp JSON hợp lệ.');
  }
  return normalizeParsedCardObject(parsed, sourceFileName, {
    sourceFormat: 'json',
    jsonAutoRepaired,
  });
}

export async function parseSillyTavernCharacterCardFile(
  file: File,
): Promise<ParsedSillyTavernCharacterCard> {
  const buffer = await file.arrayBuffer();
  return parseSillyTavernCharacterCardBuffer(buffer, file.name, file.type);
}

async function fetchUrlArrayBufferWithTimeout(
  targetUrl: string,
  timeoutMs = 15000,
): Promise<{ buffer: ArrayBuffer; contentType: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || '';
    const buffer = await res.arrayBuffer();
    if (!buffer.byteLength) {
      throw new Error('Tệp tải về bị rỗng.');
    }
    return { buffer, contentType };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function parseSillyTavernCharacterCardFromUrl(
  rawUrl: string,
): Promise<ParsedSillyTavernCharacterCard> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Vui lòng dán URL ảnh Card (.png), gói .charx hoặc file .json.');
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw new Error('URL không hợp lệ. Vui lòng nhập đường dẫn bắt đầu bằng https:// hoặc http://.');
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Chỉ hỗ trợ đường dẫn http:// hoặc https://.');
  }

  const rawPathName = decodeURIComponent(
    parsedUrl.pathname.split('/').pop() || '',
  ).trim();
  const sourceFileName = rawPathName || 'remote_card.png';

  const candidates = [
    trimmed,
    `https://corsproxy.io/?url=${encodeURIComponent(trimmed)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(trimmed)}`,
  ];

  let lastCardFormatError: Error | null = null;
  let lastNetworkOrCorsError: unknown = null;

  for (const candidateUrl of candidates) {
    try {
      const { buffer, contentType } = await fetchUrlArrayBufferWithTimeout(
        candidateUrl,
        15000,
      );
      try {
        return await parseSillyTavernCharacterCardBuffer(
          buffer,
          sourceFileName,
          contentType,
        );
      } catch (parseErr) {
        const bytes = new Uint8Array(buffer);
        if (hasPngSignature(bytes) || hasZipSignature(bytes)) {
          lastCardFormatError =
            parseErr instanceof Error ? parseErr : new Error(String(parseErr));
          break;
        }
        lastCardFormatError =
          parseErr instanceof Error ? parseErr : new Error(String(parseErr));
      }
    } catch (netErr) {
      lastNetworkOrCorsError = netErr;
    }
  }

  if (lastCardFormatError) {
    throw lastCardFormatError;
  }

  const errMsg =
    lastNetworkOrCorsError instanceof Error
      ? lastNetworkOrCorsError.message
      : '';
  if (/abort/i.test(errMsg)) {
    throw new Error(
      'Hết thời gian tải Card từ URL. Vui lòng tải tệp (.png / .charx / .json) về máy rồi chọn từ thiết bị.',
    );
  }
  throw new Error(
    'Trang chứa tệp chặn tải trực tiếp từ trình duyệt (CORS). Vui lòng tải tệp (.png / .charx / .json) về máy rồi chọn từ thiết bị.',
  );
}

/**
 * Replace {{char}} (using CCv3 nickname if provided, else charName) always,
 * and replace {{user}} ONLY when userName is provided.
 * If userName is blank, preserve {{user}} so any character creator embedded in first_mes works natively.
 */
export function applyCharacterCardTemplateMacros(
  text: string,
  options: { userName?: string; charName?: string; nickname?: string },
): string {
  if (!text) return '';
  let out = text;
  const trimmedChar = (options.nickname || options.charName || '').trim();
  const trimmedUser = (options.userName || '').trim();

  if (trimmedChar) {
    out = out.replace(/\{\{\s*char\s*\}\}|<BOT>/gi, trimmedChar);
  }
  if (trimmedUser) {
    out = out.replace(/\{\{\s*user\s*\}\}|<USER>/gi, trimmedUser);
  }
  return out;
}

export function buildGreetingPreviewText(
  rawText: string,
  maxLength = 150,
  regexRules?: SillyTavernRegexRule[],
): string {
  if (!rawText) return '(Lời mở đầu trống)';
  const effectiveText =
    Array.isArray(regexRules) && regexRules.length > 0
      ? applySillyTavernRegexRules(rawText, 'display', regexRules)
      : rawText;
  const stripped = effectiveText
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '(Giao diện HTML/Trình khởi tạo nhân vật tương tác)';
  if (stripped.length <= maxLength) return stripped;
  return `${stripped.slice(0, maxLength).trimEnd()}…`;
}
