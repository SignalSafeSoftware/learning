/**
 * Linear-time parsers for lesson markdown (no backtracking-prone regex).
 * Shared by lessonContentValidation and MarkdownPreview (Sonar S5852).
 */

function isWordChar(ch: string): boolean {
    return (
        (ch >= 'a' && ch <= 'z') ||
        (ch >= 'A' && ch <= 'Z') ||
        (ch >= '0' && ch <= '9') ||
        ch === '_'
    );
}

function isAttrNameChar(ch: string): boolean {
    return isWordChar(ch);
}

/** Strip HTML tags in O(n) without `<[^>]*>`-style regex. */
export function stripHtmlTags(text: string): string {
    let out = '';
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '<') {
            i++;
            while (i < text.length && text[i] !== '>') {
                i++;
            }
            continue;
        }
        out += ch;
    }
    return out;
}

function skipAttrSpaces(raw: string, i: number): number {
    while (i < raw.length && raw[i] === ' ') {
        i++;
    }
    return i;
}

function readAttrKey(raw: string, i: number): { key: string; i: number } | null {
    const keyStart = i;
    while (i < raw.length && isAttrNameChar(raw[i] ?? '')) {
        i++;
    }
    if (i === keyStart) {
        return null;
    }
    return { key: raw.slice(keyStart, i), i };
}

function readQuotedAttrValue(raw: string, i: number): { value: string; i: number } | null {
    if (raw[i] !== '"') {
        return null;
    }
    i++;
    const valStart = i;
    while (i < raw.length && raw[i] !== '"') {
        i++;
    }
    const value = raw.slice(valStart, i).trim();
    if (i < raw.length && raw[i] === '"') {
        i++;
    }
    return { value, i };
}

/** Parse `key="value"` tokens; only keys in `allowed` are returned. */
export function parseQuotedAttributes(raw: string, allowed: Set<string>): Record<string, string> {
    const out: Record<string, string> = {};
    let i = 0;
    while (i < raw.length) {
        i = skipAttrSpaces(raw, i);
        if (i >= raw.length) {
            break;
        }
        const keyResult = readAttrKey(raw, i);
        if (!keyResult) {
            break;
        }
        const { key, i: afterKey } = keyResult;
        i = afterKey;
        if (raw[i] !== '=') {
            i++;
            continue;
        }
        i++;
        const valueResult = readQuotedAttrValue(raw, i);
        if (!valueResult) {
            continue;
        }
        i = valueResult.i;
        if (allowed.has(key)) {
            out[key] = valueResult.value;
        }
    }
    return out;
}

export function isSafeLessonId(id: string): boolean {
    if (!id) {
        return false;
    }
    for (const ch of id) {
        if (!isWordChar(ch) && ch !== '-') {
            return false;
        }
    }
    return true;
}

/** True when line opens a dynamic block (`:::word`) but may be unclosed. */
export function startsDynamicBlockLine(trimmed: string): boolean {
    if (!trimmed.startsWith(':::')) {
        return false;
    }
    let i = 3;
    while (i < trimmed.length && trimmed[i] === ' ') {
        i++;
    }
    return i < trimmed.length && isWordChar(trimmed[i] ?? '');
}

/**
 * Parse a single-line `:::type attr="..." :::` block.
 * Returns null when the line is not a well-formed closed block.
 */
export function parseClosedDynamicBlock(
    trimmed: string,
): { type: string; attrsRaw: string } | null {
    const line = trimmed;
    if (!line.startsWith(':::')) {
        return null;
    }
    const closeAt = line.lastIndexOf(':::');
    if (closeAt < 3) {
        return null;
    }
    const inner = line.slice(3, closeAt).trim();
    let i = 0;
    while (i < inner.length && inner[i] === ' ') {
        i++;
    }
    const typeStart = i;
    while (i < inner.length && isWordChar(inner[i] ?? '')) {
        i++;
    }
    if (i === typeStart) {
        return null;
    }
    const type = inner.slice(typeStart, i).toLowerCase();
    while (i < inner.length && inner[i] === ' ') {
        i++;
    }
    return { type, attrsRaw: inner.slice(i).trim() };
}

export function isNumericRunId(value: string): boolean {
    if (!value) {
        return false;
    }
    for (const ch of value) {
        if (ch < '0' || ch > '9') {
            return false;
        }
    }
    return true;
}

/** Heading level 1–3 with required space after hashes; `text` excludes leading # run. */
export function parseMarkdownHeading(line: string): { level: 1 | 2 | 3; text: string } | null {
    if (line.startsWith('### ')) {
        return { level: 3, text: line.slice(4).trimEnd() };
    }
    if (line.startsWith('## ')) {
        return { level: 2, text: line.slice(3).trimEnd() };
    }
    if (line.startsWith('# ')) {
        return { level: 1, text: line.slice(2).trimEnd() };
    }
    return null;
}

export function isEmptyMarkdownHeading(line: string): boolean {
    return line === '# ' || line === '## ' || line === '### ';
}

export function isH1MarkdownLine(line: string): boolean {
    return line.startsWith('# ') && line.length > 2 && line[2] !== '#';
}

export function isMarkdownHeadingWithTrailingSpace(line: string): boolean {
    if (!line.startsWith('#')) {
        return false;
    }
    let i = 0;
    while (i < line.length && line[i] === '#') {
        i++;
    }
    return i > 0 && i <= 6 && (line[i] ?? '') === ' ' && line.endsWith(' ');
}

export function parseBulletListItem(line: string): string | null {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('- ')) {
        return trimmed.slice(2).trim();
    }
    if (trimmed.startsWith('* ')) {
        return trimmed.slice(2).trim();
    }
    return null;
}

export function parseOrderedListItem(line: string): { num: number; text: string } | null {
    let i = 0;
    while (i < line.length && line[i] === ' ') {
        i++;
    }
    const numStart = i;
    while (i < line.length) {
        const ch = line[i];
        if (ch === undefined || ch < '0' || ch > '9') {
            break;
        }
        i++;
    }
    if (i === numStart || (line[i] ?? '') !== '.' || (line[i + 1] ?? '') !== ' ') {
        return null;
    }
    const num = Number.parseInt(line.slice(numStart, i), 10);
    return { num, text: line.slice(i + 2).trim() };
}

export function isCodeFenceLine(line: string): boolean {
    const t = line.trim();
    return t === '```' || (t.startsWith('```') && t.slice(3).trim() === '');
}

export function lineHasTrailingWhitespace(line: string): boolean {
    return line.length > 0 && (line.endsWith(' ') || line.endsWith('\t'));
}

export type InlineSegment =
    | { type: 'text'; value: string }
    | { type: 'code'; value: string }
    | { type: 'link'; text: string; url: string };

function isAllowedLinkUrl(url: string): boolean {
    const lower = url.trim().toLowerCase();
    return lower.startsWith('https://') || lower.startsWith('http://');
}

function tryParseInlineLink(rest: string): { segment: InlineSegment; consumed: number } | null {
    if (!rest.startsWith('[')) {
        return null;
    }
    const closeBracket = rest.indexOf(']');
    if (closeBracket < 1 || rest[closeBracket + 1] !== '(') {
        return null;
    }
    const closeParen = rest.indexOf(')', closeBracket + 2);
    if (closeParen < 0) {
        return null;
    }
    const text = rest.slice(1, closeBracket);
    const url = rest.slice(closeBracket + 2, closeParen).trim();
    return {
        segment: {
            type: 'link',
            text,
            url: isAllowedLinkUrl(url) ? url : '',
        },
        consumed: closeParen + 1,
    };
}

function tryParseInlineCode(rest: string): { segment: InlineSegment; consumed: number } | null {
    if (!rest.startsWith('`')) {
        return null;
    }
    let run = 1;
    while (run < rest.length && rest[run] === '`') {
        run++;
    }
    const close = rest.indexOf('`'.repeat(run), run);
    if (close < 0) {
        return null;
    }
    return {
        segment: { type: 'code', value: rest.slice(run, close) },
        consumed: close + run,
    };
}

function nextInlineSpecialIndex(rest: string): number {
    const code = rest.indexOf('`');
    const link = rest.indexOf('[');
    if (code >= 0 && (link < 0 || code < link)) {
        return code;
    }
    if (link >= 0) {
        return link;
    }
    return rest.length;
}

/** Parse inline `code`, [text](url), and plain text segments. */
export function parseInlineMarkdown(line: string): InlineSegment[] {
    const segments: InlineSegment[] = [];
    let rest = line;
    while (rest.length > 0) {
        const code = tryParseInlineCode(rest);
        if (code) {
            segments.push(code.segment);
            rest = rest.slice(code.consumed);
            continue;
        }
        const link = tryParseInlineLink(rest);
        if (link) {
            segments.push(link.segment);
            rest = rest.slice(link.consumed);
            continue;
        }
        const cut = nextInlineSpecialIndex(rest);
        if (cut > 0) {
            segments.push({ type: 'text', value: rest.slice(0, cut) });
            rest = rest.slice(cut);
            continue;
        }
        segments.push({ type: 'text', value: rest });
        break;
    }
    return segments;
}
