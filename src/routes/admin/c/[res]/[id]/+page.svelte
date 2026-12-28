<script lang="ts">
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import qrcode from 'qrcode-generator';
	import { api, ApiError } from '#lib/api.ts';
	import { schemas } from '#lib/admin/schemas.ts';
	import FieldInput from '#lib/admin/FieldInput.svelte';
	import EventDates from '#lib/admin/EventDates.svelte';
	import Status from '#lib/components/Status.svelte';
	import ErrorView from '#lib/components/ErrorView.svelte';
	import PreviewModal from '#lib/admin/PreviewModal.svelte';
	import { formLang } from '#lib/admin/form-lang.svelte.ts';
	import MapPicker from '#lib/admin/MapPicker.svelte';
	import StatusModal from '#lib/admin/StatusModal.svelte';
	import { publicUrl, usedInRoutes } from '#lib/admin/links.ts';
	import type { I18n, Place } from '#lib/types.ts';

	const schema = $derived(schemas[page.params.res ?? '']);
	const id = $derived(page.params.id ?? 'new');
	const isNew = $derived(id === 'new');

	let form = $state<Record<string, unknown> | null>(null);
	let places = $state<Place[]>([]);
	let categoryOpts = $state<string[]>(['ประวัติศาสตร์', 'ความเชื่อ', 'พิธีกรรม', 'ข้อปฏิบัติ', 'ชุมชน', 'บทความทั่วไป']);
	let err = $state('');
	let saved = $state('');
	let busy = $state(false);
	let translating = $state(false);
	let translateMsg = $state('');
	let translateErr = $state('');
	let previewOpen = $state(false);
	let modalOpen = $state(false);
	let modalTone = $state<'pub' | 'draft' | 'err'>('pub');
	let modalTitle = $state('');
	let modalMsg = $state('');
	let modalUrl = $state('');

	let missing = $state<string[]>([]);
	let rejected = $state<Record<string, string>>({}); // field key -> its value when the server refused it
	let rev = $state(''); // updated_at of the version being edited
	let trashed = $state(false);
	let loadCode = $state<number | null>(null);
	let turn = $state(0);
	const flagged = (key: string) => (missing.includes(key) && isEmpty(form?.[key]) ? 'กรุณากรอกช่องนี้' : key in rejected && rejected[key] === JSON.stringify(form?.[key]) ? 'ตรวจช่องนี้อีกครั้ง' : '');
	let baseline = $state(''); // the form as last loaded or saved
	const dirty = () => form !== null && JSON.stringify(form) !== baseline;
	beforeNavigate((nav) => {
		if (!dirty()) return;
		// For a tab close or reload, cancel() makes the browser ask instead.
		if (nav.willUnload || !confirm('มีข้อมูลที่ยังไม่ได้บันทึก ออกจากหน้านี้แล้วข้อมูลจะหาย ต้องการออกหรือไม่')) nav.cancel();
	});

	function makeAutoDocCode(): string {
		const d = new Date();
		const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
		const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
		return `DOC-${stamp}-${rand}`;
	}

	$effect(() => {
		if (!schema) return;
		void turn;
		err = '';
		loadCode = null;
		trashed = false;
		rev = '';
		rejected = {};
		const needsPlaces = schema.fields.some((f) => f.type === 'place' || f.type === 'places');
		if (needsPlaces) api.get<Place[]>('/api/v1/admin/places').then((p) => (places = p)).catch(() => {});
		if (schema.fields.some((f) => f.type === 'combo' && f.key === 'category')) {
			api
				.get<{ items?: { category?: string }[] }>('/api/v1/admin/knowledge?page=1&limit=100')
				.then((r) => {
					const existing = (r.items ?? []).map((x) => (x.category ?? '').trim()).filter(Boolean);
					categoryOpts = [...new Set([...categoryOpts, ...existing])];
				})
				.catch(() => {});
		}
		if (isNew) {
			const next = structuredClone(schema.defaults);
			if (schema.path === 'knowledge' && !String(next.doc_code ?? '').trim()) {
				next.doc_code = makeAutoDocCode();
			}
			form = next;
			baseline = JSON.stringify(next);
			missing = [];
			return;
		}
		if (!/^\d+$/.test(id)) {
			loadCode = 404;
			return;
		}
		api
			.get<Record<string, unknown>>(`/api/v1/admin/${schema.path}/${id}`)
			.then((row) => {
				// Keep only editable fields so the strict server decoder accepts the payload.
				const out: Record<string, unknown> = {};
				for (const f of schema.fields) out[f.key] = row[f.key] ?? schema.defaults[f.key];
				form = out;
				rev = String(row.updated_at ?? '');
				trashed = Boolean(row.deleted_at);
				baseline = JSON.stringify(out);
				const st = stageOf(out);
				stagePick = st in STAGES ? (st as Stage) : 'draft';
				missing = [];
			})
			.catch((e) => {
				form = null;
				err = e.message;
				loadCode = e instanceof ApiError ? e.status : 500;
			});
	});
	$effect(() => {
		const again = () => {
			err = '';
			if (loadCode !== null) turn++;
		};
		window.addEventListener('snt:signed-in', again);
		return () => window.removeEventListener('snt:signed-in', again);
	});

	// What an item can be when it is not on the site. An event ends by its own date, so it has no "ended" here.
	type Stage = 'draft' | 'review' | 'hidden' | 'ended';
	const STAGES: Record<string, string> = { draft: 'ฉบับร่าง', review: 'รอตรวจสอบ', hidden: 'ซ่อนอยู่', ended: 'สิ้นสุดแล้ว' };
	const STAGE_NOTE: Record<Stage, string> = {
		draft: 'เก็บเป็นฉบับร่างแล้ว ยังไม่แสดงบนหน้าเว็บ',
		review: 'ส่งรอตรวจสอบแล้ว ยังไม่แสดงบนหน้าเว็บ ผู้ตรวจเปิดรายการนี้แล้วกดเผยแพร่ได้เลย',
		hidden: 'ซ่อนจากหน้าเว็บแล้ว ข้อมูลยังอยู่ครบ กดเผยแพร่เมื่อต้องการแสดงอีกครั้ง',
		ended: 'ทำเครื่องหมายว่าสิ้นสุดแล้ว ไม่แสดงบนหน้าเว็บ แต่เก็บไว้ดูย้อนหลังในหลังบ้าน'
	};
	let stagePick = $state<Stage>('draft');
	let barH = $state(0); // the save bar floats over the end of the page on a phone
	const stageOf = (d: Record<string, unknown>) => String((schema?.path === 'knowledge' ? d.status : d.stage) ?? 'draft');

	function currentStatus(path: string, data: Record<string, unknown> | null): { label: string; pub: boolean; scheduled?: boolean } {
		if (!data) return { label: 'ฉบับร่าง', pub: false };
		const rawSched = path === 'news' ? data.published_at : data.publish_at;
		const futureSched = Boolean(rawSched) && new Date(String(rawSched)).getTime() > Date.now();
		if (path === 'knowledge') {
			if (data.status === 'published') {
				return futureSched
					? { label: `ตั้งเวลาเผยแพร่ (${new Date(String(rawSched)).toLocaleString('th-TH')})`, pub: false, scheduled: true }
					: { label: 'เผยแพร่แล้ว', pub: true };
			}
			return { label: STAGES[String(data.status)] ?? 'ฉบับร่าง', pub: false };
		}
		if (data.published) {
			return futureSched
				? { label: `ตั้งเวลาเผยแพร่ (${new Date(String(rawSched)).toLocaleString('th-TH')})`, pub: false, scheduled: true }
				: { label: path === 'events' && Date.parse(String(data.ends_at)) < Date.now() ? 'สิ้นสุดแล้ว (ยังดูย้อนหลังได้)' : 'เผยแพร่แล้ว', pub: true };
		}
		return { label: STAGES[String(data.stage)] ?? 'ฉบับร่าง', pub: false };
	}

	const isEmpty = (v: unknown): boolean =>
		v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && 'th' in v && !String((v as I18n).th ?? '').trim());

	// The "not filled in" message shrinks as the fields are filled, and goes away with the last one.
	const unfilled = $derived(missing.filter((k) => isEmpty(form?.[k])));
	let unfilledBefore = 0;
	$effect(() => {
		const n = unfilled.length;
		if (n < unfilledBefore && err.startsWith('ยังไม่ได้กรอก')) err = n ? missingText(unfilled) : '';
		unfilledBefore = n;
	});
	const missingText = (keys: string[]) =>
		`ยังไม่ได้กรอก: ${(schema?.fields ?? []).filter((f) => keys.includes(f.key)).map((f) => f.label.split(' (')[0]).join(', ')}`;

	async function persist(mode?: 'publish' | Stage) {
		if (!form || !schema || busy) return;
		rejected = {};
		missing = schema.fields.filter((f) => 'required' in f && f.required && isEmpty(form?.[f.key])).map((f) => f.key);
		if (missing.length) {
			err = missingText(missing);
			formLang.code = 'th'; // required texts are the Thai ones
			await tick();
			document.querySelector(`[data-field="${missing[0]}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
			return;
		}
		if (stale.length) {
			const names = schema.fields.filter((f) => stale.includes(f.key)).map((f) => f.label.split(' (')[0]);
			if (!confirm(`แก้ภาษาไทยแล้วแต่คำแปลยังเป็นข้อความเดิม: ${names.join(', ')}\n\nกด “ยกเลิก” เพื่อกลับไปแปลใหม่ หรือ “ตกลง” เพื่อบันทึกโดยใช้คำแปลเดิม`)) return;
		}
		if (schema.path === 'knowledge' && !String(form.doc_code ?? '').trim()) {
			form.doc_code = makeAutoDocCode();
		}
		// What is sent is a copy: the form stays free to type in, and text typed meanwhile counts as unsaved.
		const sent = $state.snapshot(form) as Record<string, unknown>;
		if (mode === 'publish') {
			if (schema.path === 'knowledge') sent.status = 'published';
			else sent.published = true;
			if (schema.path === 'news') sent.published_at ||= new Date().toISOString();
		} else if (mode) {
			if (schema.path === 'knowledge') sent.status = mode;
			else {
				sent.published = false;
				sent.stage = mode;
			}
		}
		const path = schema.path;
		const settle = () => {
			if (!form) return;
			for (const k of ['status', 'published', 'stage', 'published_at']) if (k in sent) form[k] = sent[k];
			baseline = JSON.stringify(sent);
		};
		busy = true;
		err = '';
		saved = '';
		try {
			let savedId = id;
			if (isNew) {
				const r = await api.post<{ id: number }>(`/api/v1/admin/${path}`, sent);
				savedId = String(r.id);
				settle();
				await goto(`/admin/c/${schema.path}/${r.id}`, { replace: true });
			} else {
				const url = `/api/v1/admin/${path}/${id}`;
				const put = (q: string) => api.put<{ updated_at?: string }>(url + q, sent);
				const r = await put(rev ? `?rev=${encodeURIComponent(rev)}` : '').catch((e) => {
					if (!(e instanceof ApiError && e.code === 'changed')) throw e;
					if (!confirm('มีคนบันทึกรายการนี้หลังจากที่คุณเปิดหน้านี้\n\nกด “ตกลง” เพื่อบันทึกของคุณทับ หรือ “ยกเลิก” เพื่อกลับไปดูก่อน')) return null;
					return put('');
				});
				if (!r) return;
				rev = r.updated_at ?? '';
				settle();
			}
			const now = currentStatus(path, sent);
			const isPub = now.pub;
			const when = new Date(String(path === 'news' ? sent.published_at : sent.publish_at)).toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' });
			saved = now.scheduled ? `ตั้งเวลาแล้ว จะแสดงบนเว็บ ${when}` : isPub ? 'บันทึกและเผยแพร่บนหน้าเว็บแล้ว' : `บันทึกแล้ว สถานะ: ${now.label}`;
			modalTone = isPub ? 'pub' : 'draft';
			modalTitle = now.scheduled ? 'ตั้งเวลาเผยแพร่แล้ว' : isPub ? 'เผยแพร่เรียบร้อยแล้ว' : `บันทึกแล้ว: ${now.label}`;
			modalMsg = now.scheduled
				? `ยังไม่แสดงบนหน้าเว็บ จะแสดงเองวันที่ ${when} น.`
				: isPub
				? schema.path === 'faq'
					? 'บันทึกแล้ว ผู้ช่วย AI จะใช้คำตอบนี้ภายในไม่กี่วินาที'
					: 'ข้อมูลถูกบันทึกและแสดงบนหน้าเว็บไซต์สาธารณะทันทีแล้ว'
				: (STAGE_NOTE[stageOf(sent) as Stage] ?? STAGE_NOTE.draft);
			modalUrl = isPub ? publicUrl(schema.path, savedId) : '';
			modalOpen = true;
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'บันทึกไม่สำเร็จ';
			if (e instanceof ApiError && e.status === 401) return; // the sign-in window is already up
			if (e instanceof ApiError && e.code === 'in_trash') trashed = true;
			if (e instanceof ApiError) markRejected(e.raw);
			modalTone = 'err';
			modalTitle = 'บันทึกไม่สำเร็จ';
			modalMsg = err;
			modalUrl = '';
			modalOpen = true;
		} finally {
			busy = false;
		}
	}

	/** Points at the fields the server complained about, e.g. "price_to must be at least price_from". */
	function markRejected(raw: string) {
		const keys = new Set(schema?.fields.map((f) => f.key));
		const alias: Record<string, string> = { ends_at: 'starts_at', event: 'starts_at', price: 'price_from', route: 'place_ids', duplicate: keys.has('doc_code') ? 'doc_code' : 'code' };
		const out: Record<string, string> = {};
		for (const line of raw.split('\n')) {
			const word = line.match(/^\w+/)?.[0] ?? '';
			const key = keys.has(word) && !alias[word] ? word : alias[word];
			if (key && keys.has(key)) out[key] = JSON.stringify(form?.[key]);
		}
		rejected = out;
	}
	async function showRejected() {
		const first = schema?.fields.find((f) => f.key in rejected);
		if (!first) return;
		await tick();
		document.querySelector(`[data-field="${first.key}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}
	$effect(() => {
		if (!modalOpen && modalTone === 'err') showRejected();
	});

	async function restore() {
		if (!schema) return;
		busy = true;
		try {
			await api.post(`/api/v1/admin/${schema.path}/${id}/restore`, {});
			trashed = false;
			err = '';
			const row = await api.get<Record<string, unknown>>(`/api/v1/admin/${schema.path}/${id}`);
			rev = String(row.updated_at ?? '');
			saved = 'กู้คืนแล้ว';
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'กู้คืนไม่สำเร็จ';
		} finally {
			busy = false;
		}
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		await persist();
	}

	async function remove() {
		if (!schema || !confirm(`${await usedInRoutes(schema.path, Number(id))}ย้ายรายการนี้ไปไว้ในถังขยะ? (สามารถกู้คืนได้ภายหลัง)`)) return;
		try {
			await api.del(`/api/v1/admin/${schema.path}/${id}`);
			baseline = JSON.stringify(form);
			goto(`/admin/c/${schema.path}`);
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'ลบไม่สำเร็จ';
		}
	}

	const statusInfo = $derived(schema ? currentStatus(schema.path, form) : { label: '', pub: false });

	const galleryPools = $derived.by(() => {
		if (!form) return [];
		const out: string[] = [];
		if (typeof form.cover_url === 'string' && form.cover_url) out.push(form.cover_url);
		if (Array.isArray(form.images)) {
			for (const x of form.images) {
				if (typeof x === 'string' && x) out.push(x);
			}
		}
		return out;
	});

	// Fields whose Thai changed since the last save while an existing translation did not.
	const stale = $derived.by(() => {
		if (!schema || !form || isNew || !baseline) return [] as string[];
		const old = JSON.parse(baseline) as Record<string, I18n | null>;
		return schema.fields
			.filter((f) => {
				if (f.type !== 'i18n') return false;
				const now = (form?.[f.key] ?? {}) as I18n;
				const was = (old[f.key] ?? {}) as I18n;
				return (now.th ?? '') !== (was.th ?? '') && (['zh', 'en'] as const).some((l) => now[l] && now[l] === was[l]);
			})
			.map((f) => f.key);
	});

	const langStatus = $derived.by(() => {
		if (!schema || !form) return { th: false, zh: false, en: false };
		const check = (l: 'th' | 'zh' | 'en') => {
			for (const f of schema.fields) {
				if (f.type !== 'i18n') continue;
				const obj = form?.[f.key] as I18n | undefined;
				const th = String(obj?.th ?? '').trim();
				const cur = String(obj?.[l] ?? '').trim();
				if ((f.required || th) && !cur) return false;
				if (l !== 'th' && stale.includes(f.key)) return false;
			}
			return true;
		};
		return { th: check('th'), zh: check('zh'), en: check('en') };
	});

	async function autoTranslate(overwrite = false) {
		if (!schema || !form) return;
		translating = true;
		translateMsg = '';
		translateErr = '';
		try {
			const outdated = [...stale];
			const fields: Record<string, string> = {};
			for (const f of schema.fields) {
				if (f.type !== 'i18n') continue;
				const obj = (form[f.key] && typeof form[f.key] === 'object' ? (form[f.key] as I18n) : {}) as I18n;
				const th = String(obj.th ?? '').trim();
				if (!th) continue;
				if (overwrite || outdated.includes(f.key) || !String(obj.zh ?? '').trim() || !String(obj.en ?? '').trim()) {
					fields[f.key] = th;
				}
			}
			if (schema.path === 'shops' && Array.isArray(form.sellers)) {
				(form.sellers as Record<'note' | 'hours', I18n | null | undefined>[]).forEach((s, idx) => {
					for (const part of ['note', 'hours'] as const) {
						const th = String(s?.[part]?.th ?? '').trim();
						if (th && (overwrite || !String(s?.[part]?.zh ?? '').trim() || !String(s?.[part]?.en ?? '').trim())) fields[`seller_${part}_${idx}`] = th;
					}
				});
			}
			if (Object.keys(fields).length === 0) {
				translateMsg = 'ทุกช่องมีคำแปลภาษาจีนและอังกฤษครบแล้ว ถ้าต้องการเขียนทับ กดดูตัวอย่าง 3 ภาษา แล้วกด “แปลใหม่ทั้งหมด”';
				return;
			}
			// The translation being replaced goes along, so that names keep their spelling.
			const current: Record<string, Record<string, string>> = {};
			for (const key of Object.keys(fields)) {
				const v = form[key] as I18n | undefined;
				const old = Object.fromEntries((['zh', 'en'] as const).flatMap((l) => (v?.[l] ? [[l, String(v[l])]] : [])));
				if (Object.keys(old).length) current[key] = old;
			}
			const r = await api.post<{ translations: Record<string, { zh?: string; en?: string }>; doubts?: string[] }>(
				'/api/v1/admin/translate',
				{ source_lang: 'th', target_langs: ['zh', 'en'], fields, current }
			);
			const tr = r.translations ?? {};
			for (const f of schema.fields) {
				if (f.type !== 'i18n' || !tr[f.key]) continue;
				const cur = (form[f.key] && typeof form[f.key] === 'object' ? (form[f.key] as I18n) : {}) as I18n;
				form[f.key] = {
					...cur,
					zh: overwrite || outdated.includes(f.key) || !String(cur.zh ?? '').trim() ? (tr[f.key].zh ?? cur.zh ?? '') : cur.zh,
					en: overwrite || outdated.includes(f.key) || !String(cur.en ?? '').trim() ? (tr[f.key].en ?? cur.en ?? '') : cur.en
				};
			}
			if (schema.path === 'shops' && Array.isArray(form.sellers)) {
				form.sellers = (form.sellers as Record<string, unknown>[]).map((s, idx) => {
					const out = { ...s };
					for (const part of ['note', 'hours']) {
						const t = tr[`seller_${part}_${idx}`];
						if (!t) continue;
						const cur = (s[part] && typeof s[part] === 'object' ? s[part] : {}) as I18n;
						out[part] = {
							...cur,
							zh: overwrite || !String(cur.zh ?? '').trim() ? (t.zh ?? cur.zh ?? '') : cur.zh,
							en: overwrite || !String(cur.en ?? '').trim() ? (t.en ?? cur.en ?? '') : cur.en
						};
					}
					return out;
				});
			}
			const doubts = (r.doubts ?? []).map((k) => schema!.fields.find((f) => f.key === k)?.label ?? 'ข้อมูลผู้ขาย');
			if (doubts.length) translateErr = `แปลแล้ว แต่ช่อง ${[...new Set(doubts)].join(', ')} ภาษาจีนหรืออังกฤษอาจไม่ครบ มีหัวข้อเกิน หรือมีอักษรแปลกปน อ่านเทียบกับภาษาไทยก่อนเผยแพร่ หรือกดแปลใหม่`;
			else translateMsg = 'แปลภาษาอัตโนมัติแล้ว กดดูตัวอย่าง 3 ภาษาเพื่ออ่านตรวจชื่อคนและชื่อสินค้าก่อนเผยแพร่';
		} catch (e) {
			translateErr = e instanceof ApiError ? e.message : 'แปลภาษาอัตโนมัติไม่สำเร็จ';
		} finally {
			translating = false;
		}
	}

	// QR code for printed signs at each place (scope 7.4). Rendered as a data URL image, not HTML.
	const qrSrc = $derived.by(() => {
		if (!schema?.qr || isNew) return '';
		const qr = qrcode(0, 'M');
		qr.addData(`${location.origin}${schema.publicPath}/${id}`);
		qr.make();
		return qr.createDataURL(32, 4); // over 1,000 px, sharp enough for a printed sign
	});
</script>

{#if schema}
	<p class="small back"><a href="/admin/c/{schema.path}">← {schema.title}</a></p>
	<div class="title-row">
		<h1>{isNew ? 'เพิ่มใหม่' : 'แก้ไข'} · {schema.title.split(' (')[0]}</h1>
		{#if form}
			<span class="status-pill" class:pub={statusInfo.pub && !trashed}>{trashed ? 'อยู่ในถังขยะ' : statusInfo.label}</span>
			<span class="lang-strip" title="สถานะคำแปล 3 ภาษา">
				<span class:ok={langStatus.th}>ไทย {langStatus.th ? '✓' : '…'}</span> ·
				<span class:ok={langStatus.zh}>中文 {langStatus.zh ? '✓' : '…'}</span> ·
				<span class:ok={langStatus.en}>EN {langStatus.en ? '✓' : '…'}</span>
			</span>
		{/if}
	</div>
	{#if form}
		{#if trashed}
			<div class="trash-note" role="status">
				<span>รายการนี้อยู่ในถังขยะ ไม่แสดงบนเว็บและแก้ไขไม่ได้จนกว่าจะกู้คืน</span>
				<button type="button" class="btn accent small" disabled={busy} onclick={restore}>กู้คืนรายการนี้</button>
				{#if err}<span class="error small" role="alert">{err}</span>{/if}
			</div>
		{/if}
		<div class="editing" inert={trashed || (busy && isNew)}>
		<div class="assist-bar">
			<button type="button" class="btn quiet small" disabled={translating} onclick={() => autoTranslate(false)}>
				{translating ? 'กำลังแปลภาษา…' : '✨ แปลภาษาอัตโนมัติ'}<span class="wide-only">{translating ? '' : ' (TH→จีน/อังกฤษ)'}</span>
			</button>
			<button type="button" class="btn quiet small" onclick={() => (previewOpen = true)}>
				👁 ดูตัวอย่าง<span class="wide-only"> 3 ภาษาก่อนเผยแพร่</span>
			</button>
			{#if stale.length}<span class="error small" role="status">แก้ภาษาไทยแล้ว คำแปลยังเป็นข้อความเดิม กด “แปลภาษาอัตโนมัติ” เพื่อแปลช่องที่แก้</span>{/if}
			{#if translateMsg}<span class="ok small" role="status">{translateMsg}</span>{/if}
			{#if translateErr}<span class="error small" role="alert">{translateErr}</span>{/if}
		</div>
		<form onsubmit={save}>
			{#each schema.fields.filter((x) => x.type !== 'state') as f (f.key)}
				{#if f.key === 'lat'}<MapPicker bind:lat={form.lat} bind:lon={form.lon} />{/if}
				{#if f.type === 'eventdate'}
					<EventDates bind:form {id} invalid={Boolean(flagged(f.key))} />
				{:else}
				<FieldInput field={f} invalid={flagged(f.key)} bind:value={form[f.key]} {places} {galleryPools} categories={categoryOpts} />
				{/if}
			{/each}
			<div class="bar" bind:offsetHeight={barH}>
				<button type="button" class="btn accent" disabled={busy} onclick={() => persist('publish')}>
					{busy ? 'กำลังบันทึก…' : statusInfo.pub ? 'บันทึกการแก้ไข' : 'บันทึกและเผยแพร่'}{#if !busy && statusInfo.pub}<span class="wide-only"> (เผยแพร่)</span>{/if}
				</button>
				<span class="stage-save">
					<select aria-label="บันทึกเป็นสถานะอื่น" bind:value={stagePick} disabled={busy}>
						<option value="draft">ฉบับร่าง</option>
						<option value="review">รอตรวจสอบ</option>
						<option value="hidden">ซ่อน</option>
						{#if schema.path !== 'events'}<option value="ended">สิ้นสุดแล้ว</option>{/if}
					</select>
					<button type="button" class="btn quiet" disabled={busy} onclick={() => persist(stagePick)}>เปลี่ยนเป็นสถานะนี้</button>
				</span>
				<button type="button" class="btn quiet wide-only" onclick={() => (previewOpen = true)}>ดูตัวอย่าง 3 ภาษา</button>
				{#if !isNew && statusInfo.pub && publicUrl(schema.path, id)}
					<a class="btn quiet small wide-only" href={publicUrl(schema.path, id)} target="_blank" rel="noopener">ดูบนหน้าเว็บ ↗</a>
				{/if}
				<span class="bar-spacer"></span>
				{#if saved}<span class="ok small" role="status">{saved}</span>{/if}
				{#if err}<span class="error small" role="alert">{err}</span>{/if}
				{#if !isNew}<button type="button" class="btn danger small wide-only" disabled={busy} onclick={remove}>ลบ</button>{/if}
			</div>
		</form>
		</div>
		<PreviewModal
			bind:open={previewOpen}
			{schema}
			itemId={isNew ? null : Number(id)}
			bind:form
			{translating}
			{translateMsg}
			{translateErr}
			onTranslate={autoTranslate}
			onPublish={() => persist('publish')}
			onDraft={() => persist('draft')}
			{busy}
		/>
		<StatusModal
			bind:open={modalOpen}
			tone={modalTone}
			title={modalTitle}
			message={modalMsg}
			viewUrl={modalUrl}
		/>
		{#if qrSrc}
			<section class="qr">
				<h2>QR Code สำหรับป้าย</h2>
				<img src={qrSrc} alt="QR" width="220" height="220" />
				<a class="btn quiet small" href={qrSrc} download="qr-{id}.gif">ดาวน์โหลด</a>
			</section>
		{/if}
		{#if !isNew && !trashed}<button type="button" class="btn danger phone-del" style:margin-bottom="{barH + 12}px" disabled={busy} onclick={remove}>ย้ายรายการนี้ไปถังขยะ</button>{/if}
	{:else}
		<Status loading={loadCode === null} error={loadCode === null ? null : err || 'not found'} code={loadCode ?? 500} retry={() => turn++} full />
	{/if}
{:else}
	<ErrorView code={404} />
{/if}

<style>
	.trash-note {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		margin-top: 12px;
		padding: 14px 16px;
		border: 1px solid #fcd34d;
		border-radius: 12px;
		background: #fffbeb;
		color: #78350f;
	}
	.editing[inert] {
		opacity: 0.6;
	}
	.title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}
	h1 {
		font-size: var(--text-h3);
		margin: 0;
	}
	.status-pill {
		padding: 4px 12px;
		border-radius: var(--radius-pill);
		font-size: 12.5px;
		font-weight: 700;
		background: var(--bg-sunken);
		color: var(--fg-muted);
		border: 1px solid var(--line-strong);
	}
	.status-pill.pub {
		background: #dcfce7;
		color: #166534;
		border-color: #86efac;
	}
	.lang-strip {
		font-size: 12px;
		color: #4b5563;
		padding: 4px 10px;
		border-radius: var(--radius-pill);
		border: 1px solid #d1d5db;
		background: #ffffff;
	}
	.lang-strip .ok {
		color: #166534;
		font-weight: 700;
	}
	.assist-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		margin-top: var(--space-3);
		padding: 12px 16px;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
		background: #ffffff;
		width: 100%;
		box-sizing: border-box;
	}
	form {
		display: grid;
		gap: var(--space-5);
		width: 100%;
		margin-top: var(--space-4);
		padding: 24px;
		background: #ffffff;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
		box-sizing: border-box;
	}
	.bar {
		position: sticky;
		bottom: 0;
		z-index: 20;
		background: color-mix(in srgb, var(--bg-raised) 92%, transparent);
		background: var(--bg-raised);
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		align-items: center;
		padding: var(--space-3) var(--space-4);
		margin-inline: calc(var(--space-4) * -1);
		border-top: 1px solid var(--line-strong);
		border-radius: 12px 12px 0 0;
	}
	.stage-save {
		display: inline-flex;
		gap: 6px;
	}
	.stage-save select {
		width: auto;
		min-height: 44px;
	}
	.bar .error {
		white-space: pre-line;
	}
	.bar-spacer {
		flex: 1 1 auto;
	}
	.phone-del {
		display: none;
	}
	@media (max-width: 720px) {
		.back,
		.bar-spacer,
		.wide-only {
			display: none;
		}
		.title-row {
			gap: 8px;
		}
		.assist-bar {
			display: grid;
			grid-template-columns: 1fr 1fr;
			padding: 0;
			border: 0;
			background: none;
		}
		.assist-bar :global(.btn) {
			min-height: 46px;
			padding: 6px;
			justify-content: center;
			font-size: 14px;
		}
		.assist-bar > span {
			grid-column: 1 / -1;
		}
		/* Edge to edge: a card inside the page margin wastes a narrow screen. */
		form {
			width: auto;
			margin-inline: -16px;
			padding: 18px 16px 24px;
			border-width: 1px 0;
			border-radius: 0;
		}
		.bar {
			position: fixed;
			inset: auto 0 0;
			gap: 8px;
			margin: 0;
			padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
			border-radius: 0;
		}
		.bar :global(.btn) {
			flex: 1 1 auto;
			justify-content: center;
			min-height: 48px;
			padding: 6px 10px;
			font-size: 14.5px;
		}
		.bar :global(.btn.accent) {
			order: 1;
			flex-grow: 2;
			font-size: 16px;
		}
		.bar > span {
			order: -1;
			flex: 1 0 100%;
		}
		.qr {
			margin-top: 24px;
		}
		.phone-del {
			display: flex;
			width: 100%;
			min-height: 48px;
			margin-top: 24px;
			justify-content: center;
		}
	}
	.ok {
		color: var(--ok);
	}
	.qr {
		margin-top: var(--space-6);
		display: grid;
		gap: var(--space-2);
		justify-items: start;
	}
	.qr img {
		image-rendering: pixelated;
		background: #fff;
	}
</style>
