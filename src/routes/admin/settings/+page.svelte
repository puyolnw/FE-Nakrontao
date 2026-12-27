<script lang="ts">
	import { tick } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import Status from '#lib/components/Status.svelte';
	import { formLang } from '#lib/admin/form-lang.svelte.ts';
	import { api, ApiError } from '#lib/api.ts';
	import { loadSettings } from '#lib/settings.svelte.ts';
	import { photos } from '#lib/photos.ts';
	import { safeUrl } from '#lib/util.ts';
	import { SURVEY } from '#lib/features.ts';
	import FieldInput from '#lib/admin/FieldInput.svelte';
	import type { SiteSettings, I18n } from '#lib/types.ts';

	let s = $state<{
		name: I18n;
		tagline: I18n;
		contact: string;
		survey_url: string;
		hero_url: string;
		logo_url: string;
		privacy: I18n;
		consent: I18n;
	} | null>(null);
	let msg = $state('');
	let err = $state('');
	let busy = $state(false);

	let baseline = $state('');
	let loadCode = $state<number | null>(null);
	let indexing = $state(false);
	let nameBad = $state('');
	const dirty = () => s !== null && JSON.stringify(s) !== baseline;
	beforeNavigate((nav) => {
		if (!dirty()) return;
		if (nav.willUnload || !confirm('มีข้อมูลที่ยังไม่ได้บันทึก ออกจากหน้านี้แล้วข้อมูลจะหาย ต้องการออกหรือไม่')) nav.cancel();
	});
	const pointAt = async (key: string) => {
		await tick();
		document.querySelector(`[data-field="${key}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	};

	function load() {
		loadCode = null;
		api.get<SiteSettings>('/api/v1/settings').then((v) => {
			s = {
				name: v.site?.name ?? { th: '' },
				tagline: v.site?.tagline ?? { th: '' },
				contact: v.site?.contact ?? '',
				survey_url: v.site?.survey_url ?? '',
				hero_url: v.site?.hero_url ?? '',
				logo_url: v.site?.logo_url ?? '',
				privacy: v.privacy ?? { th: '' },
				consent: v.consent ?? { th: '' }
			};
			baseline = JSON.stringify(s);
		}).catch((e) => (loadCode = e instanceof ApiError ? e.status : 500));
	}
	$effect(load);
	$effect(() => {
		const again = () => (err = '');
		window.addEventListener('snt:signed-in', again);
		return () => window.removeEventListener('snt:signed-in', again);
	});

	const heroPreview = $derived(s ? safeUrl(s.hero_url) ?? photos.hero : photos.hero);

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!s) return;
		msg = err = nameBad = '';
		if (!s.name.th?.trim()) {
			err = nameBad = 'กรุณากรอกชื่อโครงการภาษาไทย';
			formLang.code = 'th';
			pointAt('name');
			return;
		}
		busy = true;
		try {
			const { privacy, consent, ...rest } = $state.snapshot(s);
			const sent = JSON.stringify(s);
			await api.put('/api/v1/admin/settings', { site: rest, privacy, consent });
			baseline = sent;
			await loadSettings();
			msg = 'บันทึกการตั้งค่าแล้ว (รูปพื้นหลังและข้อมูลหน้าเว็บอัปเดตทันที)';
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'บันทึกไม่สำเร็จ';
		} finally {
			busy = false;
		}
	}
	async function reindex() {
		msg = err = '';
		indexing = true;
		try {
			const r = await api.post<{ chunks: number }>('/api/v1/admin/reindex');
			msg = `สร้างฐานความรู้ AI ใหม่แล้ว (${r.chunks} ชิ้น)`;
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'ไม่สำเร็จ';
		} finally {
			indexing = false;
		}
	}
</script>

<h1>ตั้งค่าแพลตฟอร์ม</h1>
{#if s}
	<form onsubmit={save}>
		<section class="hero-box">
			<h2>รูปพื้นหลังส่วนหัวหน้าแรก (Hero Background)</h2>
			<p class="small muted">รูปนี้จะแสดงเต็มส่วนบนสุดของหน้าแรก (กดบันทึกด้านล่างหลังอัปโหลดเพื่อให้มีผลบนหน้าเว็บ)</p>
			<div class="hero-preview">
				<img src={heroPreview} alt="ตัวอย่างรูปพื้นหลังหน้าแรก" />
				<div class="hero-overlay">
					<strong>{s.name.th || 'เจ้าพ่อศรีนครเตา'}</strong>
				</div>
			</div>
			<FieldInput
				field={{
					key: 'hero_url',
					label: 'อัปโหลดรูปพื้นหลังหน้าแรกใหม่',
					type: 'image',
					help: 'แนะนำภาพแนวนอน 16:9 คมชัด (JPG, PNG, WebP ขนาดไม่เกิน 8 MB)'
				}}
				bind:value={s.hero_url}
			/>
			{#if s.hero_url}
				<div>
					<button type="button" class="btn quiet small" onclick={() => (s && (s.hero_url = ''))}>ใช้ภาพเริ่มต้นของระบบ</button>
				</div>
			{/if}
		</section>

		<section class="hero-box">
			<h2>โลโก้</h2>
			<p class="small muted">แสดงที่มุมซ้ายบนและส่วนท้ายของทุกหน้า</p>
			<img class="logo-now" src={safeUrl(s.logo_url) || '/icon.svg'} alt="โลโก้ที่ใช้อยู่" />
			<FieldInput
				field={{ key: 'logo_url', label: 'อัปโหลดโลโก้ใหม่', type: 'image', help: 'แนะนำภาพสี่เหลี่ยมจัตุรัส 512 × 512 พิกเซล พื้นหลังโปร่งใส (PNG หรือ WebP)' }}
				bind:value={s.logo_url}
			/>
			{#if s.logo_url}
				<div><button type="button" class="btn quiet small" onclick={() => (s && (s.logo_url = ''))}>ใช้โลโก้เริ่มต้น</button></div>
			{/if}
		</section>

		<FieldInput field={{ key: 'name', label: 'ชื่อโครงการ', type: 'i18n', required: true }} invalid={s.name.th?.trim() ? '' : nameBad} bind:value={s.name} />
		<FieldInput field={{ key: 'tagline', label: 'คำโปรย (แสดงเฉพาะในส่วนท้ายเว็บและหน้าเกี่ยวกับ)', type: 'i18n' }} bind:value={s.tagline} />
		<FieldInput field={{ key: 'contact', label: 'ข้อมูลติดต่อ', type: 'text', help: 'ใส่ได้ 3 ภาษา คั่นด้วยเครื่องหมาย | เช่น ไทย | 中文 | English ถ้าใส่ภาษาเดียวจะแสดงเหมือนกันทุกภาษา' }} bind:value={s.contact} />
		{#if SURVEY}<FieldInput field={{ key: 'survey_url', label: 'ลิงก์แบบสอบถามภายนอก (ถ้ามี)', type: 'url' }} bind:value={s.survey_url} />{/if}
		<FieldInput field={{ key: 'privacy', label: 'นโยบายความเป็นส่วนตัว', type: 'i18n', long: true }} bind:value={s.privacy} />
		{#if SURVEY}<FieldInput field={{ key: 'consent', label: 'คำชี้แจงและขอความยินยอมก่อนตอบแบบประเมิน', type: 'i18n', long: true }} bind:value={s.consent} />{/if}
		<div class="bar">
			<button class="btn" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
			<button type="button" class="btn quiet" disabled={indexing} onclick={reindex}>{indexing ? 'กำลังสร้าง…' : 'สร้างฐานความรู้ AI ใหม่'}</button>
			{#if msg}<span class="ok" role="status">{msg}</span>{/if}
			{#if err}<span class="error" role="alert">{err}</span>{/if}
		</div>
	</form>
{:else}
	<Status loading={loadCode === null} error={loadCode === null ? null : 'error'} code={loadCode ?? 500} retry={load} />
{/if}

<style>
	h1 {
		font-size: var(--text-h3);
	}
	h2 {
		font-size: var(--text-lead);
		margin: 0;
	}
	form {
		display: grid;
		gap: var(--space-5);
		width: 100%;
		padding: 24px;
		background: #ffffff;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
		box-sizing: border-box;
	}
	.hero-box {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius-l);
		border: var(--hair) solid var(--line-strong);
		background: var(--bg-raised);
	}
	.hero-box p {
		margin: 0;
	}
	.logo-now {
		width: 72px;
		height: 72px;
		object-fit: contain;
	}
	.hero-preview {
		position: relative;
		aspect-ratio: 16 / 6;
		border-radius: 14px;
		overflow: hidden;
		background: var(--bg-sunken);
		border: var(--hair) solid var(--line);
	}
	.hero-preview img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.hero-overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.65));
		color: #fff4d2;
		font-family: var(--font-display);
		font-size: clamp(1.3rem, 2.5vw, 2rem);
		text-shadow: 0 2px 10px rgb(0 0 0 / 0.8);
	}
	.bar {
		position: sticky;
		bottom: 0;
		background: var(--bg);
		padding: var(--space-3) 0;
		border-top: var(--hair) solid var(--line-strong);
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		align-items: center;
	}
	.ok {
		color: var(--ok);
	}
	@media (max-width: 720px) {
		form {
			width: auto;
			margin-inline: -16px;
			padding: 16px;
			border-width: 1px 0;
			border-radius: 0;
		}
		.hero-box {
			padding: 0;
			border: 0;
		}
		.bar {
			bottom: calc(62px + env(safe-area-inset-bottom));
			z-index: 20;
			margin-inline: -16px;
			padding: 8px 12px;
			gap: 8px;
			background: #ffffff;
		}
		.bar :global(.btn) {
			flex: 1;
			min-height: 48px;
			padding: 6px 10px;
			justify-content: center;
			font-size: 14.5px;
		}
		.bar > span {
			order: -1;
			flex: 1 0 100%;
		}
	}
</style>
