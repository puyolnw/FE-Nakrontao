<script lang="ts">
	import PagePreview from './PagePreview.svelte';
	import RichProse from '#lib/components/RichProse.svelte';
	import RichEditor from './RichEditor.svelte';
	import type { Schema } from './schemas';
	import type { I18n } from '#lib/types.ts';

	let {
		open = $bindable(false),
		itemId = null,
		schema,
		form = $bindable(),
		translating = false,
		translateMsg = '',
		translateErr = '',
		onTranslate,
		onPublish,
		onDraft,
		busy = false
	}: {
		open: boolean;
		itemId?: number | null;
		schema: Schema;
		form: Record<string, unknown>;
		translating?: boolean;
		translateMsg?: string;
		translateErr?: string;
		onTranslate: (overwrite: boolean) => void;
		onPublish: () => void;
		onDraft: () => void;
		busy?: boolean;
	} = $props();

	const langs = [
		{ code: 'th', label: 'ไทย (TH)' },
		{ code: 'zh', label: '中文 (ZH)' },
		{ code: 'en', label: 'English (EN)' }
	] as const;

	type Lang = (typeof langs)[number]['code'];
	let lang = $state<Lang>('th');

	const thaiRe = /[\u0e00-\u0e7f]/;
	// Letters of a script that belongs in neither translation, and braces that are not formatting.
	const strayRe = { th: /(?!)/, zh: /[^\P{L}\p{Script=Han}\p{Script=Latin}\p{Script=Thai}]/u, en: /[^\P{L}\p{Script=Latin}\p{Script=Thai}]/u };
	const braceRe = /\{\{(?!\/\}|br\}|(?:b|i|u|hl|s\d+|c-|f-|link=)[^{}]*\})[^{}]*\}\}/;

	const i18nVal = (key: string, l: Lang): string => {
		const v = form[key];
		if (!v || typeof v !== 'object') return '';
		return String((v as I18n)[l] ?? '').trim();
	};

	const setI18nVal = (key: string, l: Lang, text: string) => {
		const cur = (form[key] && typeof form[key] === 'object' ? (form[key] as I18n) : {}) as I18n;
		form[key] = { ...cur, [l]: text };
	};

	// Check language completeness & accidental untranslated Thai inside zh/en
	const warningsFor = (l: Lang): string[] => {
		const out: string[] = [];
		for (const f of schema.fields) {
			if (f.type !== 'i18n') continue;
			const val = i18nVal(f.key, l);
			const th = i18nVal(f.key, 'th');
			if (!val && (f.required || th)) {
				out.push(`ยังไม่ได้แปลช่อง "${f.label}"`);
			} else if (l !== 'th' && val && thaiRe.test(val)) {
				out.push(`ช่อง "${f.label}" ยังมีอักษรไทยปนอยู่`);
			}
			if (strayRe[l].test(val)) out.push(`ช่อง "${f.label}" มีอักษรภาษาอื่นปนอยู่`);
			if (braceRe.test(val)) out.push(`ช่อง "${f.label}" มีเครื่องหมาย {{ }} ที่ทำให้คำหายไป`);
		}
		if (schema.path === 'shops' && Array.isArray(form.sellers)) {
			const sellers = form.sellers as { name?: string; note?: I18n | null; hours?: I18n | null }[];
			sellers.forEach((s, idx) => {
				if (String(s?.hours?.th ?? '').trim() && !String(s?.hours?.[l] ?? '').trim()) out.push(`ผู้ขาย #${idx + 1} ยังไม่มีเวลาขายภาษา ${l.toUpperCase()}`);
				const note = s?.note;
				const th = String(note?.th ?? '').trim();
				const cur = String(note?.[l] ?? '').trim();
				if (th && !cur) out.push(`ผู้ขาย #${idx + 1} (${s.name || ''}) ยังไม่มีหมายเหตุภาษา ${l.toUpperCase()}`);
				else if (l !== 'th' && cur && thaiRe.test(cur)) out.push(`ผู้ขาย #${idx + 1} ยังมีอักษรไทยปนอยู่ในหมายเหตุ`);
			});
		}
		return out;
	};

	const allWarnings = $derived({
		th: warningsFor('th'),
		zh: warningsFor('zh'),
		en: warningsFor('en')
	});

	const previewTitle = $derived(i18nVal('question', lang) || '— ยังไม่มีคำถาม —');
	const previewBody = $derived(i18nVal('answer', lang));
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && (open = false)} />

{#if open}
	<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && (open = false)}>
		<div class="modal" role="dialog" aria-modal="true" aria-label="ตัวอย่างและตรวจทาน 3 ภาษาก่อนเผยแพร่">
			<header class="m-head">
				<div>
					<h2>ตัวอย่างแสดงผลและแก้ไขคำแปล 3 ภาษา</h2>
					<p class="small muted">ตรวจเช็กคำสะกด การแบ่งย่อหน้า และคำแปล ไทย / 中文 / English แบบเรียลไทม์ก่อนกดเผยแพร่</p>
				</div>
				<button type="button" class="btn quiet small" onclick={() => (open = false)}>✕ ปิด</button>
			</header>

			<div class="m-toolbar">
				<div class="lang-tabs" role="tablist">
					{#each langs as l (l.code)}
						{@const wc = allWarnings[l.code].length}
						<button
							type="button"
							role="tab"
							aria-selected={lang === l.code}
							class="tab"
							class:active={lang === l.code}
							onclick={() => (lang = l.code)}
						>
							{l.label}
							<span class="dot" class:ok={wc === 0} class:warn={wc > 0}>{wc === 0 ? '✓' : wc}</span>
						</button>
					{/each}
				</div>
				<div class="tr-actions">
					<button type="button" class="btn quiet small" disabled={translating} onclick={() => onTranslate(false)}>
						{translating ? 'กำลังแปลภาษา…' : '✨ แปลช่องที่ว่างอัตโนมัติ (TH→จีน/อังกฤษ)'}
					</button>
					<button type="button" class="btn quiet small" disabled={translating} onclick={() => onTranslate(true)}>
						แปลใหม่ทั้งหมด
					</button>
				</div>
			</div>

			{#if translateMsg}<div class="banner ok">{translateMsg}</div>{/if}
			{#if translateErr}<div class="banner err">{translateErr}</div>{/if}

			{#if allWarnings[lang].length > 0}
				<div class="banner warn">
					<strong>พบจุดควรตรวจสอบในภาษา {lang.toUpperCase()}:</strong>
					<ul>
						{#each allWarnings[lang] as w, i (i)}<li>{w}</li>{/each}
					</ul>
				</div>
			{:else if lang !== 'th' && !translateErr}
				<div class="banner ok">✓ ข้อความภาษา {lang.toUpperCase()} ครบทุกช่อง ไม่มีอักษรภาษาอื่นปน อ่านตรวจความหมายและชื่อก่อนเผยแพร่</div>
			{:else if lang === 'th'}
				<div class="banner ok">✓ ข้อความภาษาไทยครบถ้วนพร้อมเผยแพร่</div>
			{/if}

			<div class="split">
				<section class="preview-pane">
					{#if schema.path === 'faq'}
						<div class="pane-label">คำตอบที่ผู้ช่วย AI ใช้ (คำถามที่พบบ่อยไม่มีหน้าเว็บของตัวเอง)</div>
						<article class="card-preview">
							<div class="card-body">
								<h3>{previewTitle}</h3>
								<div class="prose"><RichProse text={previewBody} /></div>
							</div>
						</article>
					{:else}
						<PagePreview path={schema.path} {itemId} {form} {lang} />
					{/if}
				</section>

				<section class="edit-pane">
					<div class="pane-label">แก้ไขข้อความภาษา {lang.toUpperCase()} ทันที (ตัวอย่างเปลี่ยนตามทันที)</div>
					{#each schema.fields.filter((f) => f.type === 'i18n') as f (f.key)}
						<svelte:element this={f.rich ? 'div' : 'label'} class="ef">
							<span>{f.label} ({lang.toUpperCase()})</span>
							{#if f.rich}
								{#key lang}<RichEditor compact label="{f.label} ({lang.toUpperCase()})" value={i18nVal(f.key, lang)} onchange={(text) => setI18nVal(f.key, lang, text)} />{/key}
							{:else if f.long}
								<textarea
									rows="5"
									value={i18nVal(f.key, lang)}
									oninput={(e) => setI18nVal(f.key, lang, e.currentTarget.value)}
								></textarea>
							{:else}
								<input
									value={i18nVal(f.key, lang)}
									oninput={(e) => setI18nVal(f.key, lang, e.currentTarget.value)}
								/>
							{/if}
						</svelte:element>
					{/each}
					{#if schema.path === 'shops' && Array.isArray(form.sellers) && form.sellers.length}
						<div class="seller-edits">
							<div class="pane-label">หมายเหตุผู้จำหน่าย ({lang.toUpperCase()})</div>
							{#each form.sellers as s, idx (idx)}
								{@const sel = s as { name?: string; note?: I18n | null }}
								<label class="ef">
									<span>{sel.name || `ผู้ขาย #${idx + 1}`}</span>
									<input
										value={sel.note?.[lang] ?? ''}
										oninput={(e) => {
											const list = [...(form.sellers as Record<string, unknown>[])];
											const note = { ...(sel.note ?? {}), [lang]: e.currentTarget.value };
											list[idx] = { ...list[idx], note };
											form.sellers = list;
										}}
									/>
								</label>
							{/each}
						</div>
					{/if}
				</section>
			</div>

			<footer class="m-foot">
				<button type="button" class="btn accent" disabled={busy} onclick={() => { open = false; onPublish(); }}>
					ยืนยันบันทึกและเผยแพร่
				</button>
				<button type="button" class="btn quiet" disabled={busy} onclick={() => { open = false; onDraft(); }}>
					บันทึกเป็นฉบับร่าง
				</button>
				<button type="button" class="btn quiet" onclick={() => (open = false)}>กลับไปแก้ไขฟอร์มเต็ม</button>
			</footer>
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgb(0 0 0 / 0.72);
		display: grid;
		place-items: center;
		padding: var(--space-4);
		z-index: 60;
	}
	.modal {
		background: var(--bg);
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-card);
		width: min(1500px, 100%);
		max-height: 92vh;
		display: grid;
		grid-template-rows: auto auto auto auto 1fr auto;
		overflow: hidden;
		box-shadow: 0 24px 60px rgb(0 0 0 / 0.45);
	}
	.m-head,
	.m-toolbar,
	.m-foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-bottom: var(--hair) solid var(--line);
		background: var(--bg-raised);
	}
	.m-head h2 {
		margin: 0;
		font-size: var(--text-lead);
	}
	.m-head p {
		margin: 2px 0 0;
	}
	.lang-tabs,
	.tr-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.tab {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		border-radius: var(--radius-pill);
		border: 1px solid var(--line-strong);
		background: var(--bg);
		color: var(--fg);
		font-size: var(--text-small);
		font-weight: 600;
		cursor: pointer;
	}
	.tab.active {
		background: #9b1c1c;
		color: #ffffff;
		border-color: #9b1c1c;
	}
	.dot {
		font-size: 11px;
		padding: 1px 6px;
		border-radius: 99px;
		font-weight: 700;
	}
	.dot.ok {
		background: #dcfce7;
		color: #166534;
	}
	.dot.warn {
		background: #fef3c7;
		color: #92400e;
	}
	.tab.active .dot.ok,
	.tab.active .dot.warn {
		background: rgb(255 255 255 / 0.2);
		color: #ffffff;
	}
	.banner {
		margin: var(--space-2) var(--space-4) 0;
		padding: 8px 12px;
		border-radius: 8px;
		font-size: var(--text-small);
		font-weight: 500;
	}
	.banner.ok {
		background: #f0fdf4;
		color: #166534;
		border: 1px solid #86efac;
	}
	.banner.warn {
		background: #fffbeb;
		color: #92400e;
		border: 1px solid #fcd34d;
	}
	.banner.err {
		background: #fef2f2;
		color: #991b1b;
		border: 1px solid #fca5a5;
	}
	.banner ul {
		margin: 4px 0 0 18px;
		padding: 0;
	}
	.split {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-4);
		padding: var(--space-4);
		overflow: auto;
	}
	@media (min-width: 880px) {
		.split {
			grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
		}
	}
	.pane-label {
		font-size: 12px;
		font-weight: 700;
		color: var(--fg-muted);
		margin-bottom: var(--space-2);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.card-preview {
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-card);
		overflow: hidden;
		background: var(--bg-raised);
	}
	.card-body {
		padding: var(--space-4);
		display: grid;
		gap: var(--space-2);
	}
	.card-body h3 {
		margin: 0;
		font-size: var(--text-h3);
		line-height: 1.35;
	}
	.prose {
		margin-top: var(--space-2);
	}
	.edit-pane {
		display: grid;
		gap: var(--space-3);
		align-content: start;
	}
	.ef {
		display: grid;
		gap: 4px;
		font-size: var(--text-small);
	}
	.ef > span {
		font-weight: 600;
		color: var(--fg-muted);
	}
	.ef input,
	.ef textarea {
		width: 100%;
		padding: 8px 10px;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: var(--bg-raised);
		color: var(--fg);
		font: inherit;
	}
	.seller-edits {
		display: grid;
		gap: var(--space-2);
		border-top: 1px dashed var(--line);
		padding-top: var(--space-2);
	}
	.m-foot {
		border-top: var(--hair) solid var(--line);
		border-bottom: 0;
		justify-content: flex-start;
	}
	@media (max-width: 720px) {
		.backdrop {
			padding: 0;
		}
		.modal {
			width: 100%;
			height: 100dvh;
			max-height: none;
			border: 0;
			border-radius: 0;
			overflow-y: auto;
			grid-template-rows: none;
			grid-template-columns: minmax(0, 1fr);
			align-content: start;
		}
		.m-head {
			position: sticky;
			top: 0;
			z-index: 2;
			flex-wrap: nowrap;
		}
		.m-head p {
			display: none;
		}
		.m-foot {
			position: sticky;
			bottom: 0;
			z-index: 2;
			padding: 8px 12px;
		}
		.m-foot :global(.btn),
		.tr-actions :global(.btn) {
			flex: 1 1 auto;
			justify-content: center;
			padding: 6px 10px;
			font-size: 14.5px;
		}
		.m-foot {
			gap: 8px;
		}
		.m-foot > :last-child {
			display: none; /* the close button at the top does the same */
		}
		.m-head > div {
			min-width: 0;
		}
		.m-head :global(.btn) {
			flex: none;
		}
		.m-head h2 {
			font-size: 17px;
			overflow-wrap: anywhere;
		}
		.lang-tabs {
			width: 100%;
			gap: 6px;
		}
		.tab {
			flex: 1 0 auto;
			justify-content: center;
			padding: 6px;
			white-space: nowrap;
		}
		.modal :global(.btn) {
			min-height: 44px;
		}
		.tab {
			min-height: 44px;
		}
		.split {
			overflow: visible;
		}
	}
	/* Keyboard open, or a phone on its side: nothing stays fixed, the whole window scrolls. */
	@media (max-height: 560px) {
		.modal {
			max-height: 100dvh;
			overflow-y: auto;
			grid-template-rows: none;
			align-content: start;
		}
		.m-head,
		.m-foot {
			position: static;
		}
		.split {
			overflow: visible;
		}
	}
</style>
