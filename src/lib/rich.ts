// Article text format. Bodies are stored as plain text with a few markers, never as HTML, so nothing an
// editor types can inject markup and the same text feeds translation and the AI knowledge base.
//
// Blocks:  "## " "### " "> " "!tip " "- " "1. "  "---"  ![caption](url "left 50")
//          "{:center} " / "{:right} " after the block marker aligns a paragraph or heading.
//          A leading "\" keeps a paragraph that merely looks like a marker as a paragraph.
// Inline:  **bold**  {{br}}  {{b,i,u,hl,s24,c-red,f-charm,link=https://…}}text{{/}}  (spans never nest)

/** Only http(s) and same-site upload paths may be used as image sources or links. */
export function safeUrl(url: string | null | undefined): string | null {
	if (!url) return null;
	if (url.startsWith('/uploads/')) return url;
	try {
		const u = new URL(url);
		return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
	} catch {
		return null;
	}
}

export const SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40] as const; // px at the normal 16 px text size
export const COLORS = ['red', 'orange', 'gold', 'green', 'blue', 'purple', 'gray'] as const;
export const FONTS = ['charm', 'sarabun'] as const;
export const IMG_POS = ['full', 'left', 'center', 'right'] as const;
export const IMG_WIDTHS = [30, 50, 75, 100] as const;

export type Align = '' | 'center' | 'right';
export type ImgPos = (typeof IMG_POS)[number];
export type Fmt = { b?: boolean; i?: boolean; u?: boolean; hl?: boolean; size?: number; color?: string; font?: string; link?: string };
export type Seg = Fmt & { text: string; br?: boolean };

export type RichBlock =
	| { type: 'h2'; id: string; text: string; align: Align }
	| { type: 'h3'; text: string; align: Align }
	| { type: 'quote'; text: string }
	| { type: 'tip'; text: string }
	| { type: 'photo'; url: string; caption: string; pos: ImgPos; width: number }
	| { type: 'ul'; items: string[] }
	| { type: 'ol'; items: string[] }
	| { type: 'hr' }
	| { type: 'p'; text: string; align: Align };

const IMG_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^")]*)")?\)$/;
const ALIGN_RE = /^\{:(center|right)\}\s*/;
const MARKER_RE = /^(?:#{2,3}\s|>\s|!tip\s|\[tip\]\s|[-*•]\s|\d+[.)]\s|!\[|---+$|\\|\{:)/;

function takeAlign(s: string): { text: string; align: Align } {
	const m = s.match(ALIGN_RE);
	return m ? { text: s.slice(m[0].length), align: m[1] as Align } : { text: s, align: '' };
}

/** Parses stored article text into blocks. */
export function parseRichBlocks(text: string): RichBlock[] {
	const blocks: RichBlock[] = [];
	let listKind: 'ul' | 'ol' | null = null;
	let listItems: string[] = [];
	let pLines: string[] = [];
	let hCount = 0;

	const flush = () => {
		if (pLines.length) {
			const joined = pLines.join(' ');
			blocks.push({ type: 'p', ...takeAlign(joined.startsWith('\\') ? joined.slice(1) : joined) });
			pLines = [];
		}
		if (listKind && listItems.length) blocks.push({ type: listKind, items: listItems });
		listKind = null;
		listItems = [];
	};
	const merge = (type: 'quote' | 'tip', content: string) => {
		flush();
		const last = blocks[blocks.length - 1];
		if (last?.type === type) last.text += '\n' + content;
		else blocks.push({ type, text: content });
	};
	const item = (kind: 'ul' | 'ol', content: string) => {
		if (pLines.length || (listKind && listKind !== kind)) flush();
		listKind = kind;
		listItems.push(content);
	};

	for (const raw of (text || '').replace(/\r\n/g, '\n').split('\n')) {
		const line = raw.trim();
		const img = line.match(IMG_LINE_RE);
		const url = img && safeUrl(img[2]);
		if (!line) flush();
		else if (line.startsWith('### ')) {
			flush();
			blocks.push({ type: 'h3', ...takeAlign(line.slice(4).trim()) });
		} else if (line.startsWith('## ')) {
			flush();
			hCount += 1;
			blocks.push({ type: 'h2', id: `sec-${hCount}`, ...takeAlign(line.slice(3).trim()) });
		} else if (line.startsWith('> ')) merge('quote', line.slice(2).trim());
		else if (line.startsWith('!tip ')) merge('tip', line.slice(5).trim());
		else if (line.startsWith('[tip] ')) merge('tip', line.slice(6).trim());
		else if (/^---+$/.test(line)) {
			flush();
			blocks.push({ type: 'hr' });
		} else if (img && url) {
			flush();
			const [pos, width] = (img[3] ?? '').split(' ');
			const okPos = IMG_POS.find((p) => p === pos) ?? 'full';
			const w = Number(width);
			blocks.push({ type: 'photo', url, caption: img[1].trim(), pos: okPos, width: okPos !== 'full' && w >= 20 && w <= 100 ? w : okPos === 'full' ? 100 : 50 });
		} else if (/^[-*•]\s+/.test(line)) item('ul', line.replace(/^[-*•]\s+/, ''));
		else if (/^\d+[.)]\s+/.test(line)) item('ol', line.replace(/^\d+[.)]\s+/, ''));
		else {
			if (listKind) flush();
			pLines.push(line);
		}
	}
	flush();
	return blocks;
}

function parseFmt(tag: string): Fmt {
	const f: Fmt = {};
	const at = tag.indexOf('link=');
	if (at >= 0) f.link = safeUrl(tag.slice(at + 5).trim()) ?? undefined;
	for (const part of (at >= 0 ? tag.slice(0, at) : tag).split(',')) {
		const t = part.trim();
		if (t === 'b' || t === 'i' || t === 'u' || t === 'hl') f[t] = true;
		else if (SIZES.some((s) => `s${s}` === t)) f.size = Number(t.slice(1));
		else if (COLORS.some((c) => `c-${c}` === t)) f.color = t.slice(2);
		else if (FONTS.some((x) => `f-${x}` === t)) f.font = t.slice(2);
	}
	return f;
}

/** Splits a block's text into formatted runs. Unknown or unbalanced tags are dropped, never shown. */
export function inlineSegs(text: string): Seg[] {
	const out: Seg[] = [];
	let fmt: Fmt = {};
	const push = (s: string, bold: boolean) => {
		s.split('\n').forEach((part, i) => {
			if (i) out.push({ text: '', br: true });
			if (part) out.push({ ...fmt, ...(bold ? { b: true } : {}), text: part });
		});
	};
	const walk = (s: string, bold: boolean) => {
		const re = /\*\*([^*]+)\*\*|\{\{([^{}]*)\}\}/g;
		let last = 0;
		for (let m = re.exec(s); m; m = re.exec(s)) {
			push(s.slice(last, m.index), bold);
			last = m.index + m[0].length;
			if (m[1] !== undefined) walk(m[1], true);
			else if (m[2].trim() === 'br') out.push({ text: '', br: true });
			else fmt = m[2].trim() === '/' ? {} : parseFmt(m[2]);
		}
		push(s.slice(last), bold);
	};
	walk(text || '', false);
	return out;
}

/** Strips all formatting and images, for card excerpts, contents lists and reading time. */
export function plainExcerpt(text: string): string {
	return (text || '')
		.replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
		.replace(/\{\{br\}\}/g, ' ')
		.replace(/\{\{[^{}]*\}\}/g, '')
		.replace(/^(?:###?\s+|>\s+|!tip\s+|\[tip\]\s+|[-*•]\s+|\d+[.)]\s+|---+$|\\)/gm, '')
		.replace(/^\{:(?:center|right)\}\s*/gm, '')
		.replace(/\*\*([^*]+)\*\*/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
}

export function readingMinutes(text: string): number {
	return Math.max(1, Math.round(plainExcerpt(text).length / 550));
}

// ---- Conversion to and from the visual editor's document (ProseMirror JSON) ----

export type DocNode = { type: string; attrs?: Record<string, unknown>; content?: DocNode[]; text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] };

function segNodes(text: string): DocNode[] {
	return inlineSegs(text).map((s) => {
		if (s.br) return { type: 'hardBreak' };
		const marks: DocNode['marks'] = [];
		if (s.b) marks.push({ type: 'bold' });
		if (s.i) marks.push({ type: 'italic' });
		if (s.u) marks.push({ type: 'underline' });
		if (s.hl) marks.push({ type: 'hl' });
		if (s.link) marks.push({ type: 'link', attrs: { href: s.link } });
		if (s.size || s.color || s.font) marks.push({ type: 'fmt', attrs: { size: s.size ?? null, color: s.color ?? null, font: s.font ?? null } });
		return { type: 'text', text: s.text, marks };
	});
}
const para = (text: string, align: Align = ''): DocNode => ({ type: 'paragraph', attrs: { align }, content: text === '{{br}}' ? [] : segNodes(text) });

export function toDoc(text: string): DocNode {
	const content = parseRichBlocks(text).map((b): DocNode => {
		switch (b.type) {
			case 'h2':
			case 'h3':
				return { type: 'heading', attrs: { level: b.type === 'h2' ? 2 : 3, align: b.align }, content: segNodes(b.text) };
			case 'quote':
				return { type: 'blockquote', content: b.text.split('\n').map((t) => para(t)) };
			case 'tip':
				return { type: 'tip', content: b.text.split('\n').map((t) => para(t)) };
			case 'photo':
				return { type: 'photo', attrs: { url: b.url, caption: b.caption, pos: b.pos, width: b.width } };
			case 'ul':
				return { type: 'bulletList', content: b.items.map((t) => ({ type: 'listItem', content: [para(t)] })) };
			case 'ol':
				return { type: 'orderedList', content: b.items.map((t) => ({ type: 'listItem', content: [para(t)] })) };
			case 'hr':
				return { type: 'horizontalRule' };
			default:
				return para(b.text, b.align);
		}
	});
	return { type: 'doc', content: content.length ? content : [para('')] };
}

function inlineText(n: DocNode): string {
	let out = '';
	let bold = ''; // adjacent plain-bold runs are joined so they do not become "**a****b**"
	const endBold = () => {
		if (bold) out += `**${bold}**`;
		bold = '';
	};
	for (const c of n.content ?? []) {
		if (c.type === 'hardBreak') {
			endBold();
			out += '{{br}}';
			continue;
		}
		// U+2060 and U+200B are line-break helpers the public site adds; pasted text may carry them.
		const text = (c.text ?? '').replace(/[\u2060\u200b]/g, '').replace(/\s/g, ' ').replace(/\{(?=\{)|\}(?=\})/g, '$& ');
		if (!text) continue;
		const tags: string[] = [];
		let link = '';
		for (const m of c.marks ?? []) {
			const a = m.attrs ?? {};
			if (m.type === 'bold') tags.push('b');
			else if (m.type === 'italic') tags.push('i');
			else if (m.type === 'underline') tags.push('u');
			else if (m.type === 'hl') tags.push('hl');
			else if (m.type === 'link') link = (safeUrl(String(a.href ?? '')) ?? '').replace(/\{/g, '%7B').replace(/\}/g, '%7D');
			else if (m.type === 'fmt') {
				if (a.size) tags.push(`s${a.size}`);
				if (a.color) tags.push(`c-${a.color}`);
				if (a.font) tags.push(`f-${a.font}`);
			}
		}
		if (link) tags.push(`link=${link}`);
		if (tags.length === 1 && tags[0] === 'b' && !text.includes('*')) {
			bold += text;
			continue;
		}
		endBold();
		out += tags.length ? `{{${tags.join(',')}}}${text}{{/}}` : text;
	}
	endBold();
	return out.trim();
}

const alignTag = (n: DocNode) => (n.attrs?.align === 'center' || n.attrs?.align === 'right' ? `{:${n.attrs.align}} ` : '');

export function fromDoc(doc: DocNode): string {
	const out: string[] = [];
	const lines = (n: DocNode, prefix: string) => (n.content ?? []).map((p) => inlineText(p)).filter(Boolean).map((t) => prefix + t).join('\n');
	for (const n of doc.content ?? []) {
		if (n.type === 'paragraph') {
			const t = inlineText(n);
			const tag = alignTag(n);
			out.push(!t ? '{{br}}' : tag ? tag + t : MARKER_RE.test(t) ? '\\' + t : t);
		} else if (n.type === 'heading') {
			const t = inlineText(n);
			if (t) out.push(`${n.attrs?.level === 2 ? '##' : '###'} ${alignTag(n)}${t}`);
		} else if (n.type === 'blockquote') out.push(lines(n, '> '));
		else if (n.type === 'tip') out.push(lines(n, '!tip '));
		else if (n.type === 'bulletList' || n.type === 'orderedList') {
			const items = (n.content ?? []).map((li) => (li.content ?? []).map(inlineText).filter(Boolean).join('{{br}}')).filter(Boolean);
			out.push(items.map((t, i) => (n.type === 'bulletList' ? '- ' : `${i + 1}. `) + t).join('\n'));
		} else if (n.type === 'horizontalRule') out.push('---');
		else if (n.type === 'photo') {
			const { url, caption, pos, width } = n.attrs as { url: string; caption: string; pos: string; width: number };
			const cap = caption.replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, ' ').trim();
			const src = url.replace(/\(/g, '%28').replace(/\)/g, '%29');
			out.push(`![${cap}](${src}${pos === 'full' ? '' : ` "${pos} ${width}"`})`);
		}
	}
	const kept = out.filter(Boolean);
	// Blank lines at either end are leftovers of typing, not spacing the author wants.
	while (kept[0] === '{{br}}') kept.shift();
	while (kept[kept.length - 1] === '{{br}}') kept.pop();
	return kept.join('\n\n');
}
