// Schema and helpers of the visual article editor. Only what the stored text format (rich.ts) can hold is allowed.
import { Editor, Extension, Mark, Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { ListItem } from '@tiptap/extension-list';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { COLORS, FONTS, IMG_POS, SIZES, toDoc, type DocNode } from '#lib/rich.ts';

const Hl = Mark.create({
	name: 'hl',
	parseHTML: () => [{ tag: 'mark' }, { tag: 'span.fmt-hl' }],
	renderHTML: () => ['span', { class: 'fmt-hl' }, 0]
});

const Fmt = Mark.create({
	name: 'fmt',
	addAttributes() {
		const pick = (prefix: string, allowed: readonly (string | number)[]) => ({
			default: null,
			parseHTML: (el: HTMLElement) => allowed.find((v) => el.classList.contains(`fmt-${prefix}${v}`)) ?? null,
			renderHTML: () => ({})
		});
		return { size: pick('s', SIZES), color: pick('c-', COLORS), font: pick('f-', FONTS) };
	},
	parseHTML: () => [{ tag: 'span[class*="fmt-s"]' }, { tag: 'span[class*="fmt-c-"]' }, { tag: 'span[class*="fmt-f-"]' }],
	renderHTML({ mark }) {
		const { size, color, font } = mark.attrs;
		return ['span', { class: [size && `fmt-s${size}`, color && `fmt-c-${color}`, font && `fmt-f-${font}`].filter(Boolean).join(' ') }, 0];
	}
});

const Align = Extension.create({
	name: 'align',
	addGlobalAttributes: () => [
		{
			types: ['paragraph', 'heading'],
			attributes: {
				align: {
					default: '',
					keepOnSplit: false, // a centred heading should not centre the text typed after it
					parseHTML: (el: HTMLElement) => (['center', 'right'].includes(el.style.textAlign) ? el.style.textAlign : el.className.match(/al-(center|right)/)?.[1] ?? ''),
					renderHTML: (a: Record<string, unknown>) => (a.align ? { class: `al-${a.align}` } : {})
				}
			}
		}
	]
});

const Tip = Node.create({
	name: 'tip',
	group: 'block',
	content: 'paragraph+',
	defining: true,
	parseHTML: () => [{ tag: 'aside' }],
	renderHTML: () => ['aside', { class: 're-tip' }, 0]
});

const Photo = Node.create({
	name: 'photo',
	group: 'block',
	atom: true,
	draggable: true,
	addAttributes: () => ({
		url: { default: '' },
		caption: { default: '' },
		pos: { default: 'full' },
		width: { default: 100 }
	}),
	parseHTML: () => [
		{
			tag: 'figure',
			getAttrs: (el: HTMLElement) => {
				const url = el.querySelector('img')?.getAttribute('src') ?? '';
				// Pictures pasted from other sites are left out: their links expire. Staff upload the file instead.
				if (!url.startsWith('/uploads/')) return false;
				const pos = IMG_POS.find((p) => el.classList.contains(`fig-${p}`)) ?? 'full';
				return { url, caption: el.querySelector('figcaption')?.textContent ?? '', pos, width: parseInt(el.style.getPropertyValue('--w')) || 100 };
			}
		}
	],
	renderHTML: ({ node }) => [
		'figure',
		{ class: `inline-fig fig-${node.attrs.pos}`, style: `--w:${node.attrs.width}%` },
		['img', { src: node.attrs.url, alt: node.attrs.caption, draggable: 'false' }],
		['figcaption', {}, node.attrs.caption]
	]
});

/** The stored format has no tables: each row becomes one line, so no cell is lost. */
function flattenTables(html: string): string {
	if (!/<table/i.test(html)) return html;
	const doc = new DOMParser().parseFromString(html, 'text/html');
	for (const table of [...doc.querySelectorAll('table')].reverse()) {
		const lines = [...table.rows].map((row) => {
			const p = doc.createElement('p');
			p.textContent = [...row.cells].map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ');
			return p;
		});
		table.replaceWith(...lines.filter((p) => p.textContent));
	}
	return doc.body.innerHTML;
}

export function createEditor(opts: { element: HTMLElement; text: string; label: string; onChange: (doc: DocNode) => void; onState: () => void; onFiles: (files: File[]) => void; onCaption: () => void }): Editor {
	const images = (list?: FileList | null) => Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));
	return new Editor({
		element: opts.element,
		extensions: [
			StarterKit.configure({
				heading: { levels: [2, 3] },
				blockquote: false,
				listItem: false,
				code: false,
				codeBlock: false,
				strike: false,
				link: { openOnClick: false, defaultProtocol: 'https', protocols: ['http', 'https'] }
			}),
			// Quotes hold paragraphs and list items hold one paragraph: the stored format has no nesting.
			Node.create({
				name: 'blockquote',
				group: 'block',
				content: 'paragraph+',
				defining: true,
				parseHTML: () => [{ tag: 'blockquote' }],
				renderHTML: ({ HTMLAttributes }) => ['blockquote', mergeAttributes(HTMLAttributes), 0]
			}),
			ListItem.extend({ content: 'paragraph' }),
			Hl,
			Fmt,
			Align,
			Tip,
			Photo
		],
		content: toDoc(opts.text),
		editorProps: {
			attributes: { 'aria-label': opts.label, role: 'textbox', 'aria-multiline': 'true', class: 're-body', spellcheck: 'false' },
			// Keep the caret clear of the sticky tools above and the sticky save bar below.
			scrollThreshold: { top: 140, bottom: 130, left: 0, right: 0 },
			scrollMargin: { top: 150, bottom: 150, left: 0, right: 0 },
			// Typing while a picture is selected would replace it; people expect the text below the picture.
			handleKeyDown: (view, e) => {
				const { selection, tr, schema } = view.state;
				const types = e.key.length === 1 || e.key === 'Process' || e.key === 'Unidentified'; // the last two: phone and Chinese keyboards
				if (!types || e.ctrlKey || e.metaKey || !(selection instanceof NodeSelection) || selection.node.type.name !== 'photo') return false;
				if (tr.doc.nodeAt(selection.to)?.type.name !== 'paragraph') tr.insert(selection.to, schema.nodes.paragraph.create());
				view.dispatch(tr.setSelection(TextSelection.create(tr.doc, selection.to + 1)).scrollIntoView());
				return false; // the key itself is then typed at the new place
			},
			handleClickOn: (_v, _pos, node, _at, e) => {
				if (node.type.name === 'photo' && (e.target as Element).closest('figcaption')) setTimeout(opts.onCaption);
				return false;
			},
			// The article title is the page's h1, so pasted headings map onto the two levels available here.
			transformPastedHTML: (html) => flattenTables(html).replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<(\/?)h[4-6]\b/gi, '<$1h3'),
			handlePaste: (_v, e) => {
				const files = images(e.clipboardData?.files);
				// Word puts a picture of the copied text next to the text itself: the text wins.
				if (!files.length || e.clipboardData?.getData('text/plain').trim()) return false;
				opts.onFiles(files);
				return true;
			},
			handleDrop: (view, e, _slice, moved) => {
				const files = images(e.dataTransfer?.files);
				if (moved || !files.length) return false;
				e.preventDefault();
				const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
				if (at) view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at.pos))));
				opts.onFiles(files);
				return true;
			}
		},
		onUpdate: ({ editor }) => opts.onChange(editor.getJSON() as DocNode),
		onTransaction: opts.onState
	});
}

/** Position and index of the top-level block that holds the selection. */
export function currentBlock(ed: Editor): { index: number; pos: number; size: number; count: number } {
	const { doc, selection } = ed.state;
	const index = Math.min(selection.$from.index(0), doc.childCount - 1);
	let pos = 0;
	for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize;
	return { index, pos, size: doc.child(index).nodeSize, count: doc.childCount };
}

export function moveBlock(ed: Editor, dir: -1 | 1) {
	const { doc, selection, tr } = ed.state;
	const { index, pos, size, count } = currentBlock(ed);
	if (index + dir < 0 || index + dir >= count) return;
	const node = doc.child(index);
	const to = dir < 0 ? pos - doc.child(index - 1).nodeSize : pos + doc.child(index + 1).nodeSize;
	tr.delete(pos, pos + size).insert(to, node);
	tr.setSelection(selection instanceof NodeSelection ? NodeSelection.create(tr.doc, to) : TextSelection.near(tr.doc.resolve(to + (selection.from - pos))));
	ed.view.dispatch(tr.scrollIntoView());
	ed.view.focus();
}

export function deleteBlock(ed: Editor) {
	const { pos, size } = currentBlock(ed);
	ed.chain().focus().deleteRange({ from: pos, to: pos + size }).run();
}

export function insertPhotos(ed: Editor, urls: string[]) {
	const nodes = urls.map((url) => ({ type: 'photo', attrs: { url, caption: '', pos: 'center', width: 75 } }));
	const { selection, doc } = ed.state;
	const { pos, size, index } = currentBlock(ed);
	// After the current block; an empty paragraph is replaced. A trailing paragraph keeps typing possible below.
	const empty = !(selection instanceof NodeSelection) && doc.child(index).type.name === 'paragraph' && !doc.child(index).content.size;
	const last = index === doc.childCount - 1;
	const at = empty ? { from: pos, to: pos + size } : pos + size;
	ed.chain()
		.insertContentAt(at, last ? [...nodes, { type: 'paragraph' }] : nodes)
		.command(({ tr }) => {
			tr.setSelection(NodeSelection.create(tr.doc, (empty ? pos : pos + size) + urls.length - 1));
			return true;
		})
		.focus()
		.run();
}
