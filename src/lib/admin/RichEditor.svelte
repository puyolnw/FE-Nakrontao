<script lang="ts">
	import { onMount } from 'svelte';
	import type { Editor } from '@tiptap/core';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Redo2 from '@lucide/svelte/icons/redo-2';
	import Bold from '@lucide/svelte/icons/bold';
	import Italic from '@lucide/svelte/icons/italic';
	import Underline from '@lucide/svelte/icons/underline';
	import Highlighter from '@lucide/svelte/icons/highlighter';
	import Link2 from '@lucide/svelte/icons/link-2';
	import Eraser from '@lucide/svelte/icons/eraser';
	import AlignLeft from '@lucide/svelte/icons/align-left';
	import AlignCenter from '@lucide/svelte/icons/align-center';
	import AlignRight from '@lucide/svelte/icons/align-right';
	import List from '@lucide/svelte/icons/list';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Minus from '@lucide/svelte/icons/minus';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { COLORS, fromDoc, SIZES, toDoc, type Align, type ImgPos } from '#lib/rich.ts';
	import { createEditor, currentBlock, deleteBlock, insertPhotos, moveBlock } from './editor.ts';
	import { uploadImages } from './upload.ts';
	import '#lib/styles/rich.css';

	let { value, label, pool = [], compact = false, onchange }: { value: string; label: string; pool?: string[]; compact?: boolean; onchange: (text: string) => void } = $props();

	let host: HTMLDivElement;
	let capInput = $state<HTMLInputElement>();
	let ed: Editor | null = null;
	let sent = ''; // the text this editor last loaded or reported, to tell outside changes from its own
	let tick = $state(0);
	let ready = $state(false);
	let panel = $state<'' | 'photo' | 'link'>('');
	let linkUrl = $state('');
	let busy = $state(false);
	let err = $state('');

	onMount(() => {
		sent = value;
		ed = createEditor({
			element: host,
			text: value,
			label,
			onChange: (doc) => {
				sent = fromDoc(doc);
				onchange(sent);
			},
			// Deferred: removing a focused editor fires a blur transaction while Svelte is still updating the page.
			onState: () => queueMicrotask(() => (tick += 1)),
			onFiles: addFiles,
			onCaption: () => capInput?.focus()
		});
		ready = true;
		return () => ed?.destroy();
	});

	// Auto-translate and the preview window write the same field from outside.
	$effect(() => {
		const next = value;
		if (!ready || !ed || next === sent) return;
		sent = next;
		ed.commands.setContent(toDoc(next), { emitUpdate: false });
	});

	const colorNames: Record<string, string> = { red: 'แดง', orange: 'ส้ม', gold: 'ทอง', green: 'เขียว', blue: 'น้ำเงิน', purple: 'ม่วง', gray: 'เทา' };
	const kinds = [
		{ v: 'p', label: 'ข้อความปกติ' },
		{ v: 'h2', label: 'หัวข้อใหญ่' },
		{ v: 'h3', label: 'หัวข้อย่อย' },
		{ v: 'quote', label: 'คำพูด / คำบอกเล่า' },
		{ v: 'tip', label: 'กล่องเกร็ดความรู้' }
	];
	const places: { pos: ImgPos; label: string }[] = [
		{ pos: 'left', label: 'ชิดซ้าย (ข้อความอยู่ข้างขวา)' },
		{ pos: 'center', label: 'กลาง' },
		{ pos: 'right', label: 'ชิดขวา (ข้อความอยู่ข้างซ้าย)' },
		{ pos: 'full', label: 'เต็มความกว้าง' }
	];
	const widths = [
		{ w: 30, label: 'เล็ก' },
		{ w: 50, label: 'ปานกลาง' },
		{ w: 75, label: 'ใหญ่' }
	];

	const st = $derived.by(() => {
		void tick;
		if (!ready || !ed) return null;
		const fmt = ed.getAttributes('fmt') as { size?: number; color?: string; font?: string };
		const inText = ed.isActive('paragraph') || ed.isActive('heading');
		const b = currentBlock(ed);
		return {
			kind: ed.isActive('heading', { level: 2 }) ? 'h2' : ed.isActive('heading', { level: 3 }) ? 'h3' : ed.isActive('blockquote') ? 'quote' : ed.isActive('tip') ? 'tip' : 'p',
			size: fmt.size ?? 16,
			color: fmt.color ?? '',
			font: fmt.font ?? '',
			bold: ed.isActive('bold'),
			italic: ed.isActive('italic'),
			underline: ed.isActive('underline'),
			hl: ed.isActive('hl'),
			link: ed.isActive('link'),
			ul: ed.isActive('bulletList'),
			ol: ed.isActive('orderedList'),
			align: String(ed.getAttributes(ed.isActive('heading') ? 'heading' : 'paragraph').align ?? ''),
			canAlign: inText && !['blockquote', 'tip', 'bulletList', 'orderedList'].some((n) => ed!.isActive(n)),
			photo: ed.isActive('photo') ? (ed.getAttributes('photo') as { caption: string; pos: ImgPos; width: number }) : null,
			undo: ed.can().undo(),
			redo: ed.can().redo(),
			first: b.index === 0,
			last: b.index === b.count - 1,
			empty: ed.isEmpty
		};
	});

	function setKind(v: string) {
		if (!ed) return;
		// Back to a plain paragraph first, so any kind can turn into any other.
		const c = ed.chain().focus();
		if (ed.isActive('listItem')) c.liftListItem('listItem');
		c.command(({ commands }) => (ed!.isActive('blockquote') ? commands.lift('blockquote') : ed!.isActive('tip') ? commands.lift('tip') : true)).setParagraph();
		if (v === 'h2' || v === 'h3') c.setHeading({ level: v === 'h2' ? 2 : 3 });
		else if (v === 'quote') c.wrapIn('blockquote');
		else if (v === 'tip') c.wrapIn('tip');
		c.run();
	}
	function setList(kind: 'ul' | 'ol') {
		if (!ed) return;
		if (ed.isActive('blockquote') || ed.isActive('tip') || ed.isActive('heading')) setKind('p');
		const c = ed.chain().focus();
		(kind === 'ul' ? c.toggleBulletList() : c.toggleOrderedList()).run();
	}
	function setFmt(patch: Record<string, unknown>) {
		if (!ed) return;
		const next = { size: null, color: null, font: null, ...ed.getAttributes('fmt'), ...patch };
		if (next.size || next.color || next.font) ed.chain().focus().setMark('fmt', patch).run();
		else ed.chain().focus().unsetMark('fmt').run();
	}
	const setAlign = (align: Align) => ed?.chain().focus().updateAttributes(ed.isActive('heading') ? 'heading' : 'paragraph', { align }).run();
	const setPhoto = (attrs: Record<string, unknown>) => ed?.commands.updateAttributes('photo', attrs);
	const setPos = (pos: ImgPos) => {
		const w = st?.photo?.width ?? 50;
		setPhoto({ pos, width: pos === 'full' ? 100 : pos === 'center' ? (w >= 100 ? 75 : w) : Math.min(w, 50) });
	};

	async function addFiles(files: File[]) {
		if (!ed || !files.length) return;
		busy = true;
		err = '';
		const urls: string[] = [];
		const r = await uploadImages(files, () => {});
		busy = false;
		urls.push(...r.urls);
		if (r.failed.length) err = r.failed.join(' · ');
		if (urls.length) placePhotos(urls);
	}
	function placePhotos(urls: string[]) {
		if (!ed) return;
		insertPhotos(ed, urls);
		panel = '';
	}

	function openLink() {
		linkUrl = String(ed?.getAttributes('link').href ?? '');
		err = '';
		panel = panel === 'link' ? '' : 'link';
	}
	function applyLink() {
		if (!ed) return;
		let url = linkUrl.trim();
		if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
		try {
			if (url && !new URL(url).hostname.includes('.')) throw new Error();
		} catch {
			err = 'ลิงก์ไม่ถูกต้อง ตัวอย่าง https://www.example.com';
			return;
		}
		const c = ed.chain().focus();
		if (!url) c.extendMarkRange('link').unsetLink().run();
		else if (ed.state.selection.empty && !ed.isActive('link')) c.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
		else c.extendMarkRange('link').setLink({ href: url }).run();
		err = '';
		panel = '';
	}
	const onEnter = (fn: () => void) => (e: KeyboardEvent) => {
		if (e.key !== 'Enter' || e.isComposing) return;
		e.preventDefault(); // Enter would otherwise submit the whole form
		fn();
	};
	// Clicking a button must not take the text selection away.
	const hold = (e: MouseEvent) => e.target instanceof Element && e.target.closest('button') && e.preventDefault();
</script>

{#snippet tool(name: string, Icon: typeof Bold, on: boolean | undefined, run: () => void, disabled = false)}
	<button type="button" class="t" class:on title={name} aria-label={name} aria-pressed={on} {disabled} onclick={run}><Icon size={18} /></button>
{/snippet}

<div class="re" class:compact>
	<div class="bar-top" class:has-photo={!!st?.photo}>
		<!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
		<div class="tools" role="toolbar" aria-label="เครื่องมือจัดรูปแบบ" onmousedown={hold}>
			<div class="g">
				{@render tool('เลิกทำ', Undo2, undefined, () => ed?.chain().focus().undo().run(), !st?.undo)}
				{@render tool('ทำซ้ำ', Redo2, undefined, () => ed?.chain().focus().redo().run(), !st?.redo)}
			</div>
			<div class="g">
				<select class="kind" aria-label="ชนิดข้อความ" value={st?.kind ?? 'p'} disabled={!!st?.photo} onchange={(e) => setKind(e.currentTarget.value)}>
					{#each kinds as k (k.v)}<option value={k.v}>{k.label}</option>{/each}
				</select>
				<select class="font" aria-label="แบบตัวอักษร" value={st?.font ?? ''} disabled={!!st?.photo} onchange={(e) => setFmt({ font: e.currentTarget.value || null })}>
					<option value="">ตัวอักษรของเว็บ</option>
					<option value="sarabun">สารบรรณ</option>
					<option value="charm">ลายมือไทย</option>
				</select>
				<select class="size" aria-label="ขนาดตัวอักษร" value={String(st?.size ?? 16)} disabled={!!st?.photo} onchange={(e) => setFmt({ size: e.currentTarget.value === '16' ? null : Number(e.currentTarget.value) })}>
					{#each SIZES as s (s)}<option value={String(s)}>{s}{s === 16 ? ' (ปกติ)' : ''}</option>{/each}
				</select>
			</div>
			<div class="g">
				{@render tool('ตัวหนา', Bold, st?.bold, () => ed?.chain().focus().toggleBold().run())}
				{@render tool('ตัวเอียง', Italic, st?.italic, () => ed?.chain().focus().toggleItalic().run())}
				{@render tool('ขีดเส้นใต้', Underline, st?.underline, () => ed?.chain().focus().toggleUnderline().run())}
				{@render tool('ไฮไลต์', Highlighter, st?.hl, () => ed?.chain().focus().toggleMark('hl').run())}
				{@render tool('ใส่ลิงก์', Link2, st?.link, openLink)}
				{@render tool('ล้างรูปแบบตัวอักษร', Eraser, undefined, () => ed?.chain().focus().unsetAllMarks().run())}
			</div>
			<div class="g colors" role="group" aria-label="สีตัวอักษร">
				<button type="button" class="sw none" class:on={!st?.color} title="สีปกติ" aria-label="สีปกติ" onclick={() => setFmt({ color: null })}>ก</button>
				{#each COLORS as c (c)}
					<button type="button" class="sw" class:on={st?.color === c} title="สี{colorNames[c]}" aria-label="สี{colorNames[c]}" onclick={() => setFmt({ color: c })}><span class="fmt-c-{c}">ก</span></button>
				{/each}
			</div>
			<div class="g">
				{@render tool('ชิดซ้าย', AlignLeft, st?.canAlign && !st.align, () => setAlign(''), !st?.canAlign)}
				{@render tool('จัดกลาง', AlignCenter, st?.canAlign && st.align === 'center', () => setAlign('center'), !st?.canAlign)}
				{@render tool('ชิดขวา', AlignRight, st?.canAlign && st.align === 'right', () => setAlign('right'), !st?.canAlign)}
				{@render tool('รายการแบบจุด', List, st?.ul, () => setList('ul'), !!st?.photo)}
				{@render tool('รายการแบบตัวเลข', ListOrdered, st?.ol, () => setList('ol'), !!st?.photo)}
				{@render tool('เส้นคั่น', Minus, undefined, () => ed?.chain().focus().setHorizontalRule().run())}
			</div>
			<div class="g insert">
				<button type="button" class="t wide" class:on={panel === 'photo'} onclick={() => ((panel = panel === 'photo' ? '' : 'photo'), (err = ''))}><ImagePlus size={18} /> แทรกรูป</button>
			</div>
			<div class="g">
				{@render tool('เลื่อนบล็อกนี้ขึ้น', ArrowUp, undefined, () => ed && moveBlock(ed, -1), st?.first ?? true)}
				{@render tool('เลื่อนบล็อกนี้ลง', ArrowDown, undefined, () => ed && moveBlock(ed, 1), st?.last ?? true)}
				{@render tool('ลบบล็อกนี้', Trash2, undefined, () => ed && deleteBlock(ed), st?.empty ?? true)}
			</div>
		</div>

		{#if st?.photo}
			<div class="ctx photo-ctx" role="group" aria-label="ตั้งค่ารูปที่เลือก">
				<strong>รูปที่เลือก</strong>
				<div class="g seg" role="group" aria-label="ตำแหน่งรูป">
					{#each places as p (p.pos)}
						<button type="button" class:on={st.photo.pos === p.pos} title={p.label} aria-pressed={st.photo.pos === p.pos} onclick={() => setPos(p.pos)}>
							<i class="ic {p.pos}" aria-hidden="true"><b></b></i>{p.label.split(' (')[0]}
						</button>
					{/each}
				</div>
				{#if st.photo.pos !== 'full'}
					<div class="g seg" role="group" aria-label="ขนาดรูป">
						{#each widths as w (w.w)}
							<button type="button" class:on={st.photo.width === w.w} aria-pressed={st.photo.width === w.w} onclick={() => setPhoto({ width: w.w })}>{w.label}</button>
						{/each}
					</div>
				{/if}
				<input class="cap" bind:this={capInput} aria-label="คำบรรยายใต้ภาพ" placeholder="คำบรรยายใต้ภาพ (ไม่ใส่ก็ได้)" value={st.photo.caption} oninput={(e) => setPhoto({ caption: e.currentTarget.value })} onkeydown={onEnter(() => ed?.commands.focus())} />
				<div class="g seg phone-only">
					<button type="button" disabled={st.first} onclick={() => ed && moveBlock(ed, -1)}>↑ เลื่อนขึ้น</button>
					<button type="button" disabled={st.last} onclick={() => ed && moveBlock(ed, 1)}>↓ เลื่อนลง</button>
				</div>
				<button type="button" class="del" onclick={() => ed?.chain().focus().deleteSelection().run()}>ลบรูป</button>
			</div>
		{/if}

		{#if panel === 'photo'}
			<div class="ctx">
				<label class="up" class:busy>
					{busy ? 'กำลังอัปโหลด…' : '+ เลือกรูปจากเครื่อง'}
					<input
						type="file"
						accept="image/jpeg,image/png,image/webp"
						multiple
						disabled={busy}
						onchange={async (e) => {
							const input = e.currentTarget;
							await addFiles(Array.from(input.files ?? []));
							input.value = '';
						}}
					/>
				</label>
				<span class="hint">หรือลากรูปมาวางในเนื้อหาได้เลย (JPG, PNG, WebP ไม่เกิน 8 MB)</span>
				{#if pool.length}
					<div class="pool">
						<span class="hint">รูปที่อัปโหลดไว้ในหน้านี้ กดเพื่อแทรก:</span>
						{#each pool as src, i (src)}
							<button type="button" aria-label="แทรกรูปที่ {i + 1}" onclick={() => placePhotos([src])}><img {src} alt="" /></button>
						{/each}
					</div>
				{/if}
			</div>
		{:else if panel === 'link'}
			<div class="ctx">
				<input class="cap" aria-label="ที่อยู่ลิงก์" placeholder="วางลิงก์ที่นี่ เช่น https://www.example.com" bind:value={linkUrl} onkeydown={onEnter(applyLink)} />
				<button type="button" class="btn small" onclick={applyLink}>{linkUrl.trim() || !st?.link ? 'ใส่ลิงก์' : 'เอาลิงก์ออก'}</button>
				<button type="button" class="btn quiet small" onclick={() => (panel = '')}>ยกเลิก</button>
			</div>
		{/if}
		{#if err}<p class="error small" role="alert">{err}</p>{/if}
	</div>

	<div class="page" class:blank={st?.empty} bind:this={host}></div>
	{#if !compact}<p class="hint foot">ข้อความ รูป และการจัดวางจะขึ้นเว็บตามนี้ ส่วนสีพื้นและลายหัวข้อเป็นไปตามธีมของเว็บ</p>{/if}
</div>

<style>
	.re {
		border: 1px solid #d1d5db;
		border-radius: 10px;
		background: #ffffff;
		min-width: 0;
	}
	.re:focus-within {
		border-color: #9b1c1c;
	}
	/* The tools stay in view while a long article scrolls. */
	.bar-top {
		position: sticky;
		top: 0;
		z-index: 15;
		border-bottom: 1px solid #e5e7eb;
		border-radius: 10px 10px 0 0;
		background: #f9fafb;
	}
	.bar-top > .error {
		margin: 0;
		padding: 6px 12px;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 10px;
		padding: 8px;
	}
	.g {
		display: flex;
		align-items: center;
		gap: 3px;
	}
	.t,
	.sw {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-width: 34px;
		height: 34px;
		padding: 0 6px;
		border: 1px solid transparent;
		border-radius: 7px;
		background: transparent;
		color: #1f2937;
		cursor: pointer;
	}
	.t:hover:not(:disabled),
	.sw:hover {
		background: #e5e7eb;
	}
	.t.on {
		background: #fee2e2;
		border-color: #f0a5a5;
		color: #7f1d1d;
	}
	.t:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.t.wide {
		padding: 0 12px;
		background: #9b1c1c;
		color: #ffffff;
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
	}
	.t.wide:hover:not(:disabled) {
		background: #7f1d1d;
	}
	.sw {
		min-width: 28px;
		padding: 0;
		font-size: 17px;
		font-weight: 700;
		--fg: #111827;
	}
	.sw span {
		border-bottom: 3px solid currentColor;
		line-height: 1.25;
	}
	.sw.on {
		background: #e5e7eb;
		outline: 2px solid #6b7280;
	}
	.tools select {
		height: 34px;
		width: auto;
		padding: 0 30px 0 10px;
		font-size: 14px;
		background-position: right 8px center;
	}
	.ctx {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 8px 10px;
		border-top: 1px solid #e5e7eb;
		background: #fffbeb;
		font-size: 14px;
	}
	.phone-only {
		display: none;
	}
	.seg button:disabled {
		opacity: 0.4;
	}
	.seg button,
	.del {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 34px;
		padding: 0 10px;
		border: 1px solid #d1d5db;
		border-radius: 7px;
		background: #ffffff;
		color: #1f2937;
		font-size: 14px;
		cursor: pointer;
		white-space: nowrap;
	}
	.seg button.on {
		border-color: #9b1c1c;
		background: #fee2e2;
		color: #7f1d1d;
		font-weight: 600;
	}
	.del {
		border-color: #fca5a5;
		color: #b91c1c;
	}
	/* A small drawing of where the picture goes. */
	.ic {
		display: flex;
		flex: none;
		box-sizing: border-box;
		width: 22px;
		height: 16px;
		padding: 1px;
		border: 1px solid currentColor;
		border-radius: 2px;
	}
	.ic b {
		width: 9px;
		background: currentColor;
		border-radius: 1px;
	}
	.ic.center {
		justify-content: center;
	}
	.ic.right {
		justify-content: flex-end;
	}
	.ic.full b {
		width: 100%;
	}
	.cap {
		flex: 1 1 200px;
		min-width: 0;
		height: 36px;
	}
	.up {
		display: inline-flex;
		align-items: center;
		height: 36px;
		padding: 0 14px;
		border-radius: 8px;
		background: #9b1c1c;
		color: #ffffff;
		font-weight: 600;
		cursor: pointer;
	}
	.up.busy {
		opacity: 0.6;
		cursor: wait;
	}
	.up input {
		display: none;
	}
	.hint {
		font-size: 13px;
		color: #4b5563;
	}
	.foot {
		margin: 0;
		padding: 8px 14px;
		border-top: 1px solid #e5e7eb;
	}
	.pool {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		width: 100%;
	}
	.pool .hint {
		width: 100%;
	}
	.pool button {
		padding: 0;
		border: 1px solid #d1d5db;
		border-radius: 6px;
		overflow: hidden;
		cursor: pointer;
		line-height: 0;
	}
	.pool button:hover {
		outline: 2px solid #9b1c1c;
	}
	.pool img {
		width: 84px;
		height: 62px;
		object-fit: cover;
	}

	/* The page itself: same shapes as the public article (RichProse). */
	.page {
		position: relative;
		max-width: 820px;
		margin: 0 auto;
	}
	.page :global(.re-body) {
		min-height: 300px;
		padding: 20px 24px 40px;
		outline: none;
		font-size: 1.09rem;
		line-height: 1.85;
		color: #111827;
		overflow-wrap: anywhere;
		display: flow-root;
	}
	.compact .page :global(.re-body) {
		min-height: 160px;
		padding: 14px 16px 24px;
		font-size: 1rem;
	}
	.page.blank::before {
		content: 'เริ่มพิมพ์เนื้อหาที่นี่ หรือวางข้อความจาก Word ได้เลย';
		position: absolute;
		top: 20px;
		left: 24px;
		color: #6b7280;
		pointer-events: none;
	}
	.compact .page.blank::before {
		top: 14px;
		left: 16px;
	}
	.page :global(.re-body > *) {
		margin-block: 16px;
	}
	.page :global(.re-body > :first-child) {
		margin-top: 0;
	}
	.page :global(.re-body h2) {
		clear: both;
		margin-top: 32px;
		padding-bottom: 8px;
		border-bottom: 1.5px solid #d1d5db;
		font-size: 1.6rem;
		line-height: 1.4;
	}
	.page :global(.re-body h3) {
		margin-top: 24px;
		font-size: 1.2rem;
		line-height: 1.5;
	}
	.page :global(.re-body :is(blockquote, .re-tip)) {
		display: flow-root;
		margin-inline: 0;
		padding: 14px 20px;
		border-radius: 0 12px 12px 0;
		border-left: 4px solid #9b1c1c;
		background: #fef2f2;
	}
	.page :global(.re-body blockquote) {
		font-style: italic;
	}
	.page :global(.re-body .re-tip) {
		border: 1px solid #e5c76b;
		border-radius: 12px;
		background: #fffbeb;
	}
	.page :global(.re-body .re-tip::before) {
		content: '✦';
		float: left;
		margin-right: 12px;
		color: #92400e;
	}
	.page :global(.re-body :is(blockquote, .re-tip, li) p) {
		margin: 0;
	}
	.page :global(.re-body :is(ul, ol)) {
		display: flow-root;
		padding-left: 28px;
	}
	/* Lists and boxes are always left-aligned on the site. */
	.page :global(.re-body :is(ul, ol, blockquote, .re-tip) p) {
		text-align: left;
	}
	.page :global(.re-body li) {
		margin-block: 6px;
	}
	.page :global(.re-body a) {
		text-decoration: underline;
	}
	.page :global(.re-body .inline-fig) {
		border: 1px solid #d1d5db;
		border-radius: 12px;
		overflow: hidden;
		background: #f9fafb;
		cursor: pointer;
	}
	.page :global(.re-body .inline-fig img) {
		display: block;
		width: 100%;
		max-height: 480px;
		object-fit: cover;
	}
	.page :global(.re-body .inline-fig:is(.fig-left, .fig-right, .fig-center) img) {
		max-height: none;
	}
	.page :global(.re-body .inline-fig figcaption) {
		padding: 8px 12px;
		font-size: 0.9rem;
		line-height: 1.5;
		text-align: center;
		color: #4b5563;
	}
	.page :global(.re-body .inline-fig figcaption:empty) {
		display: none;
	}
	.page :global(.re-body .ProseMirror-selectednode) {
		outline: 3px solid #9b1c1c;
		outline-offset: 2px;
	}
	@media (max-width: 959px) {
		.bar-top {
			top: 58px; /* below the phone's top bar */
		}
		/* One sideways-scrolling row; the faded edge shows there is more. */
		.tools {
			flex-wrap: nowrap;
			overflow-x: auto;
			scrollbar-width: thin;
			padding-right: 48px;
			mask-image: linear-gradient(90deg, #000 calc(100% - 48px), rgb(0 0 0 / 0.15));
		}
		.tools .g {
			flex: none;
		}
		.tools select {
			min-height: 0;
		}
		/* With a picture selected its own settings take the place of the text tools. */
		.has-photo .tools {
			display: none;
		}
		.photo-ctx {
			gap: 6px;
		}
		.photo-ctx .seg {
			flex-wrap: wrap;
		}
		.photo-ctx .seg button {
			padding: 0 7px;
			font-size: 13px;
		}
		.phone-only {
			display: flex;
		}
		.tools .insert {
			order: -1; /* the tools scroll sideways here: keep the picture button in view */
		}
		.t,
		.tools select,
		.sw {
			height: 44px;
			min-width: 42px;
		}
		.page :global(.re-body) {
			padding: 14px 14px 32px;
		}
		.page.blank::before {
			top: 14px;
			left: 14px;
		}
	}
	.compact .bar-top {
		top: 0;
	}
</style>
