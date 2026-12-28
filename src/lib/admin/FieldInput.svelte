<script lang="ts">
	import { formLang } from './form-lang.svelte.ts';
	import { safeUrl, youtubeId } from '#lib/util.ts';
	import GeoFinder from './GeoFinder.svelte';
	import RichEditor from './RichEditor.svelte';
	import DateTimePick from './DateTimePick.svelte';
	import { uploadImages, uploadVideoFile } from './upload.ts';
	import type { Field } from './schemas';
	import type { I18n, Place } from '#lib/types.ts';

	let {
		field,
		value = $bindable(),
		places = [],
		galleryPools = [],
		categories = [],
		invalid = ''
	}: { field: Field; value: unknown; places?: Place[]; galleryPools?: string[]; categories?: string[]; invalid?: string } = $props();

	let comboOpen = $state(false);
	const comboVal = $derived(typeof value === 'string' ? value : '');
	const comboMatches = $derived.by(() => {
		const q = comboVal.trim().toLowerCase();
		const uniq = [...new Set(categories.map((c) => c.trim()).filter(Boolean))];
		if (!q) return uniq;
		return uniq.filter((c) => c.toLowerCase().includes(q));
	});
	const comboCanCreate = $derived(
		Boolean(comboVal.trim()) &&
			!categories.some((c) => c.trim().toLowerCase() === comboVal.trim().toLowerCase())
	);

	const langs = [
		{ code: 'th', label: 'ไทย' },
		{ code: 'zh', label: '中文' },
		{ code: 'en', label: 'EN' }
	] as const;

	let uploadErr = $state('');
	let uploading = $state(false);
	let progress = $state('');
	let uploadingVid = $state(false);
	let vidPct = $state(0);
	let vidErr = $state('');

	async function uploadVideo(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		vidErr = '';
		// The server cuts an oversized upload off mid-way, so the browser never sees its reason.
		if (file.size > 500 * 1024 * 1024) {
			vidErr = `วิดีโอนี้ใหญ่ ${(file.size / 1024 / 1024).toFixed(1)} MB อัปโหลดได้ไม่เกิน 500 MB กรุณาย่อไฟล์ หรือใช้ลิงก์ YouTube แทน`;
			input.value = '';
			return;
		}
		uploadingVid = true;
		try {
			vidPct = 0;
			value = await uploadVideoFile(file, (p) => (vidPct = p));
		} catch (err) {
			vidErr = err instanceof Error ? err.message : 'อัปโหลดวิดีโอไม่สำเร็จ';
		} finally {
			uploadingVid = false;
			input.value = '';
		}
	}
	async function pickImages(e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		const files = Array.from(input.files ?? []);
		if (!files.length) return;
		uploadErr = '';
		uploading = true;
		const { urls, failed } = await uploadImages(files, (n, all) => (progress = all > 1 ? ` ${n}/${all}` : ''));
		uploading = false;
		progress = '';
		input.value = '';
		if (urls.length) value = field.type === 'image' ? urls[0] : [...list(), ...urls];
		if (failed.length) uploadErr = `${files.length > 1 ? `อัปโหลดสำเร็จ ${urls.length} จาก ${files.length} รูป ไม่สำเร็จ:\n` : ''}${failed.join('\n')}`;
	}

	const addTag = () => {
		const v = tagDraft.trim().toLowerCase().replace(/\s+/g, '_');
		if (v && !list().includes(v)) value = [...list(), v];
		tagDraft = '';
	};

	let tagDraft = $state('');
	const hiddenPlace = (p?: Place) => Boolean(p) && (p as unknown as { published?: boolean }).published === false;
	const placeName = (p?: Place) => (p ? `${p.name.th}${hiddenPlace(p) ? ' (ยังไม่เผยแพร่)' : ''}` : undefined);

	// One seller row; keys must match the Go Seller struct exactly (strict decoder).
	type SellerRow = { name: string; village: string; phone: string; line: string; wechat: string; hours: I18n | null; lat: number | null; lon: number | null; note: I18n | null };
	const blankSeller = (): SellerRow => ({ name: '', village: '', phone: '', line: '', wechat: '', hours: null, lat: null, lon: null, note: null });
	const sellers = () => list() as SellerRow[];
	let shuffles = $state(0); // a new place in the list gets an empty coordinate search
	const setSeller = (i: number, patch: Partial<SellerRow>) => (value = sellers().map((s, j) => (j === i ? { ...s, ...patch } : s)));
	const num = (v: string) => (v.trim() === '' ? null : Number(v));
	const list = () => (Array.isArray(value) ? (value as unknown[]) : []);
	const i18n = () => (value ?? {}) as I18n;

	let richLang = $state<'th' | 'zh' | 'en'>('th');
	$effect(() => {
		richLang = formLang.code;
	});
	const poolImgs = $derived([...new Set(galleryPools.map((u) => safeUrl(u)).filter((u): u is string => Boolean(u)))]);
</script>

<div class="f" class:invalid={Boolean(invalid)} data-field={field.key}>
	<span class="label">{field.label}{'required' in field && field.required ? ' *' : ''}{#if invalid}<em class="need">{invalid}</em>{/if}</span>

	{#if field.type === 'i18n' && field.rich}
		<div class="rich-tabs" role="tablist" aria-label="ภาษาของ{field.label}">
			{#each langs as l (l.code)}
				<button type="button" role="tab" aria-selected={richLang === l.code} class:on={richLang === l.code} onclick={() => (richLang = l.code)}>
					{l.label}{#if !String(i18n()[l.code] ?? '').trim()}<small>ยังว่าง</small>{/if}
				</button>
			{/each}
		</div>
		{#key richLang}
			<RichEditor
				label="{field.label} {langs.find((l) => l.code === richLang)?.label}"
				value={i18n()[richLang] ?? ''}
				pool={poolImgs}
				onchange={(text) => (value = { ...i18n(), [richLang]: text })}
			/>
		{/key}
	{:else if field.type === 'i18n' && field.long}
		<div class="rich-tabs" role="tablist" aria-label="ภาษาของ{field.label}">
			{#each langs as l (l.code)}
				<button type="button" role="tab" aria-selected={richLang === l.code} class:on={richLang === l.code} onclick={() => (richLang = l.code)}>
					{l.label}{#if !String(i18n()[l.code] ?? '').trim()}<small>ยังว่าง</small>{/if}
				</button>
			{/each}
		</div>
		<textarea
			aria-label="{field.label} {langs.find((l) => l.code === richLang)?.label}"
			rows={4}
			value={i18n()[richLang] ?? ''}
			oninput={(e) => (value = { ...i18n(), [richLang]: e.currentTarget.value })}
		></textarea>
	{:else if field.type === 'i18n'}
		<div class="i18n">
			{#each langs as l (l.code)}
				<!-- A div, not a label: clicking a label would press its first toolbar button. -->
				<div class="lrow" class:off={formLang.code !== l.code}>
					<span class="lang">{l.label}</span>
						<input aria-label="{field.label} {l.label}" value={i18n()[l.code] ?? ''} oninput={(e) => (value = { ...i18n(), [l.code]: e.currentTarget.value })} />
				</div>
			{/each}
		</div>
	{:else if field.type === 'combo'}
		<div class="combo">
			<input
				type="text"
				value={comboVal}
				placeholder="พิมพ์ค้นหาหรือเลือกหมวดหมู่…"
				onfocus={() => (comboOpen = true)}
				onblur={() => setTimeout(() => (comboOpen = false), 160)}
				oninput={(e) => {
					value = (e.currentTarget as HTMLInputElement).value;
					comboOpen = true;
				}}
			/>
			{#if comboOpen}
				<div class="combo-menu" role="listbox">
					{#each comboMatches as opt (opt)}
						<button
							type="button"
							class="combo-item"
							class:selected={opt === comboVal.trim()}
							onmousedown={(e) => {
								e.preventDefault();
								value = opt;
								comboOpen = false;
							}}
						>
							{opt}
						</button>
					{/each}
					{#if comboCanCreate}
						<button
							type="button"
							class="combo-item create"
							onmousedown={(e) => {
								e.preventDefault();
								value = comboVal.trim();
								comboOpen = false;
							}}
						>
							+ สร้างหมวดใหม่: "{comboVal.trim()}"
						</button>
					{/if}
					{#if comboMatches.length === 0 && !comboCanCreate}
						<div class="combo-empty">ยังไม่มีหมวด — พิมพ์ชื่อหมวดเพื่อสร้างใหม่ได้ทันที</div>
					{/if}
				</div>
			{/if}
		</div>
		{#if field.help}<span class="help">{field.help}</span>{/if}
	{:else if field.type === 'text' || field.type === 'url'}
		<input type={field.type === 'url' ? 'url' : 'text'} bind:value />
		{#if field.help}<span class="help">{field.help}</span>{/if}
	{:else if field.type === 'video'}
		{@const vUrl = typeof value === 'string' ? value.trim() : ''}
		{@const vYt = youtubeId(vUrl)}
		{@const vLocal = !vYt && vUrl.startsWith('/uploads/') ? safeUrl(vUrl) : null}
		<div class="inline">
			<input type="text" bind:value placeholder="https://youtu.be/... หรือกดอัปโหลดไฟล์วิดีโอด้านขวา" />
			<label class="btn quiet small" style="cursor:pointer; white-space:nowrap;">
				{uploadingVid ? (vidPct < 100 ? `กำลังอัปโหลด ${vidPct}%` : 'กำลังบันทึก…') : 'อัปโหลดวิดีโอ'}
				<input type="file" accept="video/mp4,video/webm,video/quicktime" style="display:none;" disabled={uploadingVid} onchange={uploadVideo} />
			</label>
			{#if vUrl}
				<button type="button" class="btn danger small" onclick={() => (value = '')}>ล้าง</button>
			{/if}
		</div>
		{#if field.help}<span class="help">{field.help}</span>{/if}
		{#if vidErr}<span class="error small">{vidErr}</span>{/if}
		{#if vYt}
			<div style="aspect-ratio:16/9; max-width:460px; border-radius:10px; overflow:hidden; margin-top:8px; border:1px solid var(--line);">
				<iframe src="https://www.youtube-nocookie.com/embed/{vYt}" title="Video preview" style="width:100%; height:100%; border:0;" allowfullscreen></iframe>
			</div>
		{:else if vLocal}
			<div style="aspect-ratio:16/9; max-width:460px; border-radius:10px; overflow:hidden; margin-top:8px; border:1px solid var(--line); background:#000;">
				<!-- svelte-ignore a11y_media_has_caption -->
				<video src={vLocal} controls preload="metadata" style="width:100%; height:100%; display:block;"></video>
			</div>
		{/if}
	{:else if field.type === 'number'}
		<input
			type="number"
			min={field.min}
			max={field.max}
			step={field.step ?? 1}
			value={value ?? ''}
			oninput={(e) => (value = e.currentTarget.value === '' ? null : Number(e.currentTarget.value))}
		/>
		{#if field.help}<span class="help">{field.help}</span>{/if}
	{:else if field.type === 'select'}
		<select bind:value>
			{#each field.options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
		</select>
	{:else if field.type === 'bool'}
		<label class="check"><input type="checkbox" checked={!!value} onchange={(e) => (value = e.currentTarget.checked)} /> ใช่</label>
	{:else if field.type === 'datetime'}
		<DateTimePick value={typeof value === 'string' && value ? value : null} label={field.label} past={field.key === 'published_at'} onchange={(iso) => (value = iso)} />
	{:else if field.type === 'tags'}
		<div class="chips">
			{#each list() as tag, i (i)}
				<span class="tag">{tag} <button type="button" aria-label="ลบแท็ก {tag}" onclick={() => (value = list().filter((_, j) => j !== i))}>×</button></span>
			{/each}
		</div>
		<div class="inline">
			<input
				bind:value={tagDraft}
				placeholder="พิมพ์แล้วกด Enter เช่น ศาลเจ้า ผ้าไหม"
				onkeydown={(e) => {
					if (e.key !== 'Enter' || e.isComposing) return;
					e.preventDefault();
					addTag();
				}}
				onblur={addTag}
			/>
			<button
				type="button"
				class="btn quiet small"
				disabled={!tagDraft.trim()}
				onclick={addTag}>เพิ่ม</button
			>
		</div>
	{:else if field.type === 'image' || field.type === 'images'}
		{@const imgs = field.type === 'image' ? (value ? [value as string] : []) : (list() as string[])}
		{#if field.help}<span class="help">{field.help}</span>{/if}
		{#if imgs.length}
			<div class="imgs" class:single={field.type === 'image'}>
				{#each imgs as src, i (src + i)}
					<figure class="img-card">
						<div class="img-frame">
							{#if safeUrl(src)}<img src={safeUrl(src)} alt="" loading="lazy" />{/if}
							{#if field.type === 'images'}
								<span class="img-idx">{i === 0 ? 'ภาพแรก' : `#${i + 1}`}</span>
							{/if}
						</div>
						<div class="img-acts">
							{#if field.type === 'images'}
								<button
									type="button"
									class="img-btn"
									disabled={i === 0}
									title="เลื่อนซ้าย"
									aria-label="เลื่อนซ้าย"
									onclick={() => {
										const a = [...imgs];
										[a[i - 1], a[i]] = [a[i], a[i - 1]];
										value = a;
									}}>←</button>
								<button
									type="button"
									class="img-btn"
									disabled={i === imgs.length - 1}
									title="เลื่อนขวา"
									aria-label="เลื่อนขวา"
									onclick={() => {
										const a = [...imgs];
										[a[i + 1], a[i]] = [a[i], a[i + 1]];
										value = a;
									}}>→</button>
							{/if}
							<button
								type="button"
								class="img-btn del"
								aria-label="ลบรูป"
								onclick={() => (value = field.type === 'image' ? '' : list().filter((_, j) => j !== i))}
							>ลบ</button>
						</div>
					</figure>
				{/each}
			</div>
		{/if}
		<label class="drop-upload" class:busy={uploading}>
			<span class="drop-ic" aria-hidden="true">+</span>
			<span class="drop-txt">
				<strong>{uploading ? `กำลังอัปโหลดรูปภาพ${progress}…` : field.type === 'images' ? 'คลิกเพื่อเพิ่มรูปภาพ (เลือกได้หลายไฟล์พร้อมกัน)' : 'คลิกเพื่ออัปโหลดรูปภาพ'}</strong>
				<small>รองรับไฟล์ JPG, PNG, WebP ขนาดไม่เกิน 8 MB</small>
			</span>
			<input
				type="file"
				accept="image/jpeg,image/png,image/webp"
				multiple={field.type === 'images'}
				disabled={uploading}
				onchange={pickImages}
			/>
		</label>
		{#if uploadErr}<span class="error small lines" role="alert">{uploadErr}</span>{/if}
	{:else if field.type === 'place'}
		<select value={value ?? ''} onchange={(e) => (value = e.currentTarget.value ? Number(e.currentTarget.value) : null)}>
			<option value="">—</option>
			{#each places as p (p.id)}<option value={p.id}>{p.name.th}</option>{/each}
		</select>
	{:else if field.type === 'sellers'}
		{#if field.help}<span class="help">{field.help}</span>{/if}
		<ol class="sellers">
			{#each sellers() as sl, i (i)}
				<li>
					<div class="sgrid">
						<label>ชื่อร้าน / ครัวเรือน *<input value={sl.name} oninput={(e) => setSeller(i, { name: e.currentTarget.value })} /></label>
						<label>หมู่ที่<input value={sl.village} oninput={(e) => setSeller(i, { village: e.currentTarget.value })} /></label>
						<label>โทร<input type="tel" value={sl.phone} oninput={(e) => setSeller(i, { phone: e.currentTarget.value })} /></label>
						<label>LINE ID<input value={sl.line} oninput={(e) => setSeller(i, { line: e.currentTarget.value })} /></label>
						<label>WeChat ID<input value={sl.wechat} oninput={(e) => setSeller(i, { wechat: e.currentTarget.value })} /></label>
						<label>เวลาขาย / เปิด (ไทย)<input value={sl.hours?.th ?? ''} placeholder="เช่น ทุกวัน 08:00–17:00" oninput={(e) => setSeller(i, { hours: { ...(sl.hours ?? {}), th: e.currentTarget.value } })} /></label>
						<label>เวลาขาย / เปิด (EN)<input value={sl.hours?.en ?? ''} oninput={(e) => setSeller(i, { hours: { ...(sl.hours ?? { th: '' }), en: e.currentTarget.value } })} /></label>
						<label>เวลาขาย / เปิด (中文)<input value={sl.hours?.zh ?? ''} oninput={(e) => setSeller(i, { hours: { ...(sl.hours ?? { th: '' }), zh: e.currentTarget.value } })} /></label>
						<div class="wide">{#key shuffles}<GeoFinder lat={sl.lat} lon={sl.lon} onpick={(lat, lon) => setSeller(i, { lat, lon })} />{/key}</div>
						<label>ละติจูด<input type="number" step="0.000001" min="-90" max="90" value={sl.lat ?? ''} oninput={(e) => setSeller(i, { lat: num(e.currentTarget.value) })} /></label>
						<label>ลองจิจูด<input type="number" step="0.000001" min="-180" max="180" value={sl.lon ?? ''} oninput={(e) => setSeller(i, { lon: num(e.currentTarget.value) })} /></label>
						<label class="wide">หมายเหตุ (ไทย)<input value={sl.note?.th ?? ''} oninput={(e) => setSeller(i, { note: { ...(sl.note ?? {}), th: e.currentTarget.value } })} /></label>
						<label class="wide">หมายเหตุ (EN)<input value={sl.note?.en ?? ''} oninput={(e) => setSeller(i, { note: { ...(sl.note ?? { th: '' }), en: e.currentTarget.value } })} /></label>
						<label class="wide">หมายเหตุ (中文)<input value={sl.note?.zh ?? ''} oninput={(e) => setSeller(i, { note: { ...(sl.note ?? { th: '' }), zh: e.currentTarget.value } })} /></label>
					</div>
					<div class="inline">
						<button type="button" class="btn quiet small" disabled={i === 0} onclick={() => { const a = [...sellers()]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; value = a; shuffles++; }}>↑ เลื่อนขึ้น</button>
						<button type="button" class="btn danger small" onclick={() => (!sl.name || confirm(`ลบ “${sl.name}” ออกจากรายชื่อผู้ขาย?`)) && ((value = sellers().filter((_, j) => j !== i)), shuffles++)}>ลบผู้ขาย</button>
					</div>
				</li>
			{/each}
		</ol>
		<button type="button" class="btn quiet small" onclick={() => (value = [...sellers(), blankSeller()])}>+ เพิ่มผู้ขาย</button>
	{:else if field.type === 'places'}
		<ol class="order">
			{#each list() as id, i (i)}
				<li>
					{placeName(places.find((p) => p.id === id)) ?? `สถานที่ถูกลบแล้ว (#${id}) กด × เพื่อเอาออก`}
					<button type="button" class="btn quiet small" disabled={i === 0} onclick={() => { const a = [...list()]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; value = a; shuffles++; }}>↑</button>
					<button type="button" class="btn quiet small" aria-label="เลื่อนลง" disabled={i === list().length - 1} onclick={() => { const a = [...list()]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; value = a; }}>↓</button>
					<button type="button" class="btn quiet small" aria-label="เอาออก" onclick={() => (value = list().filter((_, j) => j !== i))}>×</button>
				</li>
			{/each}
		</ol>
		<select onchange={(e) => { const v = Number(e.currentTarget.value); if (v) value = [...list(), v]; e.currentTarget.value = ''; }}>
			<option value="">+ เพิ่มจุดแวะ</option>
			{#each places as p (p.id)}<option value={p.id} disabled={list().includes(p.id)}>{p.name.th}{list().includes(p.id) ? ' (เลือกแล้ว)' : hiddenPlace(p) ? ' (ยังไม่เผยแพร่)' : ''}</option>{/each}
		</select>
		{#if list().some((id) => hiddenPlace(places.find((p) => p.id === id)))}<span class="warn-note" role="status">จุดแวะที่ยังไม่เผยแพร่จะไม่แสดงในเส้นทางบนหน้าเว็บ</span>{/if}
	{/if}
</div>

<style>
	.lines {
		white-space: pre-line;
	}
	.warn-note {
		color: #92400e;
		font-size: 14px;
	}
	@media (max-width: 720px) {
		.f .img-btn {
			height: 44px;
			min-width: 44px;
		}
		.f .chips .tag button {
			width: 44px;
			height: 44px;
		}
	}
	.f.invalid {
		padding: 10px 12px;
		border: 2px solid #b91c1c;
		border-radius: 10px;
	}
	.need {
		margin-left: 8px;
		color: #b91c1c;
		font-style: normal;
	}
	.f {
		display: grid;
		gap: var(--space-1);
	}
	.label {
		font-size: var(--text-small);
		font-weight: 600;
	}
	.help {
		font-size: var(--text-caption);
		color: var(--fg-muted);
	}
	.i18n {
		display: grid;
		gap: var(--space-2);
	}
	.i18n .lrow {
		display: grid;
		grid-template-columns: 48px 1fr;
		gap: var(--space-2);
		align-items: start;
	}
	.lang {
		font-size: var(--text-caption);
		color: var(--fg-muted);
		padding-top: var(--space-3);
	}
	.check {
		display: flex;
		gap: var(--space-2);
		align-items: center;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 6px;
	}
	.chips .tag {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px 5px 12px;
		border-radius: 999px;
		background: #fef2f2;
		color: #7f1d1d;
		border: 1px solid #fca5a5;
		font-size: 13px;
		font-weight: 600;
		line-height: 1.2;
	}
	.chips .tag button {
		display: inline-grid;
		place-items: center;
		width: 18px;
		height: 18px;
		padding: 0;
		border-radius: 50%;
		background: transparent;
		border: 0;
		color: #b91c1c;
		font-size: 14px;
		font-weight: 700;
		line-height: 1;
		cursor: pointer;
	}
	.chips .tag button:hover {
		background: #fecaca;
		color: #7f1d1d;
	}
	.inline {
		display: flex;
		gap: var(--space-2);
	}
	.imgs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(172px, 1fr));
		gap: 12px;
		margin: 6px 0 10px;
	}
	.imgs.single {
		grid-template-columns: minmax(180px, 260px);
	}
	.img-card {
		margin: 0;
		display: flex;
		flex-direction: column;
		background: #ffffff;
		border: 1px solid #e5e7eb;
		border-radius: 10px;
		overflow: hidden;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.img-frame {
		position: relative;
		aspect-ratio: 4 / 3;
		background: #f3f4f6;
		overflow: hidden;
	}
	.img-frame img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.img-idx {
		position: absolute;
		top: 6px;
		left: 6px;
		padding: 2px 8px;
		border-radius: 999px;
		background: rgb(17 24 39 / 0.72);
		color: #ffffff;
		font-size: 11px;
		font-weight: 600;
	}
	.img-acts {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 4px;
		padding: 6px;
		background: #f9fafb;
		border-top: 1px solid #e5e7eb;
	}
	.imgs.single .img-acts {
		grid-template-columns: 1fr;
	}
	.img-btn {
		height: 30px;
		padding: 0 6px;
		border-radius: 6px;
		border: 1px solid #d1d5db;
		background: #ffffff;
		color: #1f2937;
		font-size: 12.5px;
		font-weight: 600;
		cursor: pointer;
		display: inline-grid;
		place-items: center;
		white-space: nowrap;
	}
	.img-btn:hover:not(:disabled) {
		background: #f3f4f6;
		border-color: #9ca3af;
	}
	.img-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.img-btn.del {
		color: #b91c1c;
		border-color: #fca5a5;
		background: #ffffff;
	}
	.img-btn.del:hover:not(:disabled) {
		background: #fef2f2;
		border-color: #f87171;
	}
	.drop-upload {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 16px;
		border: 1.5px dashed #d1d5db;
		border-radius: 10px;
		background: #f9fafb;
		cursor: pointer;
		transition: border-color 150ms ease, background 150ms ease;
	}
	.drop-upload:hover {
		border-color: #9b1c1c;
		background: #fef2f2;
	}
	.drop-upload.busy {
		opacity: 0.65;
		cursor: wait;
	}
	.drop-upload input[type='file'] {
		display: none;
	}
	.drop-ic {
		width: 34px;
		height: 34px;
		border-radius: 8px;
		background: #fef2f2;
		border: 1px solid #fca5a5;
		color: #9b1c1c;
		font-size: 20px;
		font-weight: 700;
		display: grid;
		place-items: center;
		flex: none;
	}
	.drop-txt {
		display: grid;
		gap: 2px;
	}
	.drop-txt strong {
		font-size: 13.5px;
		color: #111827;
	}
	.drop-txt small {
		font-size: 12px;
		color: #6b7280;
	}
	.order {
		margin: 0;
		padding-left: var(--space-5);
	}
	.order li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-1) 0;
	}
	.sellers {
		list-style: none;
		margin: 0 0 8px;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.sellers > li {
		border: 1px solid var(--line-strong);
		border-radius: 10px;
		padding: 12px;
		display: grid;
		gap: 8px;
	}
	.sgrid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 8px 12px;
	}
	.sgrid label {
		display: grid;
		gap: 4px;
		font-size: 0.9rem;
	}
	.sgrid .wide {
		grid-column: 1 / -1;
	}
	.rich-tabs {
		display: flex;
		gap: 4px;
	}
	.rich-tabs button {
		padding: 7px 16px;
		border: 1px solid #d1d5db;
		border-radius: 8px;
		background: #ffffff;
		color: #1f2937;
		font-size: 14px;
		cursor: pointer;
	}
	.rich-tabs button.on {
		border-color: #9b1c1c;
		background: #fef2f2;
		color: #7f1d1d;
		font-weight: 700;
	}
	.rich-tabs small {
		margin-left: 6px;
		color: #92400e;
		font-weight: 400;
	}
	.combo {
		position: relative;
	}
	.combo-menu {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		z-index: 30;
		max-height: 240px;
		overflow-y: auto;
		background: #ffffff;
		border: 1px solid #d1d5db;
		border-radius: 10px;
		box-shadow: 0 10px 28px rgb(0 0 0 / 0.12);
		padding: 4px;
		display: grid;
		gap: 2px;
	}
	.combo-item {
		width: 100%;
		text-align: left;
		padding: 8px 10px;
		border: 0;
		border-radius: 7px;
		background: transparent;
		color: #111827;
		font-size: 14px;
		cursor: pointer;
	}
	.combo-item:hover,
	.combo-item.selected {
		background: #f3f4f6;
		font-weight: 600;
	}
	.combo-item.create {
		color: #9b1c1c;
		font-weight: 700;
		background: #fef2f2;
		border: 1px dashed #fca5a5;
	}
	.combo-item.create:hover {
		background: #fee2e2;
	}
	.combo-empty {
		padding: 8px 10px;
		font-size: 13px;
		color: #6b7280;
	}
	/* Phones: the switch in the top bar picks the language, so each text takes one box. */
	@media (max-width: 720px) {
		.rich-tabs,
		.lrow.off,
		.lrow .lang {
			display: none;
		}
		.i18n .lrow {
			grid-template-columns: minmax(0, 1fr);
		}
		.label {
			font-size: 16px;
		}
		.imgs {
			grid-template-columns: 1fr 1fr;
			gap: 10px;
		}
		.imgs.single {
			grid-template-columns: minmax(0, 1fr);
		}
		.img-btn {
			height: 42px;
			font-size: 14px;
		}
		.chips .tag button {
			width: 32px;
			height: 32px;
			margin-block: -6px;
			font-size: 18px;
		}
		.inline :global(.btn),
		.order :global(.btn) {
			min-width: 44px;
			min-height: 44px;
			justify-content: center;
		}
	}
</style>
