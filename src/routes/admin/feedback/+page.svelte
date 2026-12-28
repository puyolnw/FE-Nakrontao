<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import Status from '#lib/components/Status.svelte';
	import { api, ApiError } from '#lib/api.ts';
	import { qrDataUrl } from '#lib/qr.ts';
	import { loadSettings } from '#lib/settings.svelte.ts';
	import type { SiteSettings } from '#lib/types.ts';

	let url = $state('');
	let saved = $state('');
	let ready = $state(false);
	let loadCode = $state<number | null>(null);
	let busy = $state(false);
	let msg = $state('');
	let err = $state('');
	let qr = $state('');

	/** The link as it will be saved: "forms.gle/x" gets its https://, anything that is no web address gives ''. */
	function clean(v: string): string {
		const s = v.trim();
		if (!s || /\s/.test(s)) return '';
		const full = /^https?:\/\//i.test(s) ? s : /^[a-z][a-z\d+.-]*:(?!\d)/i.test(s) ? '' : `https://${s}`;
		try {
			const u = new URL(full);
			if (!u.hostname.includes('.')) return '';
			return /^[\x21-\x7e]+$/.test(full) ? full : u.href; // Thai letters are encoded, as the browser would
		} catch {
			return '';
		}
	}
	const MAX = 1000;
	const tooLong = $derived(clean(url).length > MAX);
	const link = $derived(tooLong ? '' : clean(url));
	const dirty = $derived(ready && url.trim() !== saved);

	beforeNavigate((nav) => {
		if (!dirty) return;
		if (nav.willUnload || !confirm('มีข้อมูลที่ยังไม่ได้บันทึก ออกจากหน้านี้แล้วข้อมูลจะหาย ต้องการออกหรือไม่')) nav.cancel();
	});

	function load() {
		loadCode = null;
		api
			.get<SiteSettings>('/api/v1/settings')
			.then((v) => {
				url = saved = v.feedback?.url ?? '';
				ready = true;
			})
			.catch((e) => (loadCode = e instanceof ApiError ? e.status : 500));
	}
	$effect(load);

	// Drawn while typing, so the code can be checked before saving.
	$effect(() => {
		const target = link;
		qr = '';
		if (!target) return;
		let stale = false;
		qrDataUrl(target)
			.then((src) => !stale && (qr = src))
			.catch(() => !stale && (err = 'สร้าง QR Code ไม่สำเร็จ ลิงก์อาจยาวเกินไป'));
		return () => (stale = true);
	});

	async function save(next: string) {
		msg = err = '';
		busy = true;
		try {
			await api.put('/api/v1/admin/settings/feedback', { url: next });
			url = saved = next;
			await loadSettings();
			msg = next ? 'บันทึกแล้ว ลิงก์และ QR Code แสดงที่ส่วนท้ายเว็บแล้ว' : 'เอาลิงก์ออกจากส่วนท้ายเว็บแล้ว';
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'บันทึกไม่สำเร็จ';
		} finally {
			busy = false;
		}
	}
	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (link) return save(link);
		msg = '';
		err = tooLong ? 'ลิงก์ยาวเกิน 1,000 ตัวอักษร ใช้ลิงก์แบบสั้นจากปุ่ม “ส่ง” ใน Google Forms' : !url.trim() && saved ? 'ช่องว่างอยู่ ถ้าต้องการเอาลิงก์ออก กดปุ่ม “เอาลิงก์ออก”' : 'กรุณาวางลิงก์แบบประเมินให้ถูกต้อง เช่น https://forms.gle/xxxx';
	}
	function remove() {
		if (confirm('เอาลิงก์แบบประเมินออกจากส่วนท้ายเว็บ ใช่หรือไม่')) save('');
	}
</script>

<h1>ลิงก์แบบประเมิน</h1>
{#if ready}
	<form onsubmit={submit} novalidate>
		<label>
			<strong>ลิงก์แบบประเมิน</strong>
			<input type="url" inputmode="url" placeholder="https://forms.gle/…" bind:value={url} oninput={() => (msg = err = '')} aria-invalid={Boolean(err)} />
			<span class="small muted">วางลิงก์จาก Google Forms หรือเว็บแบบสอบถามอื่น ตั้งค่าแบบฟอร์มให้ทุกคนตอบได้โดยไม่ต้องขอสิทธิ์</span>
		</label>

		{#if qr}
			<section class="qr">
				<img src={qr} alt="QR Code ของลิงก์แบบประเมิน" width="220" height="220" />
				<div>
					<p class="small muted">สแกนแล้วเปิดแบบประเมินโดยตรง ถ้าเปลี่ยนลิงก์ภายหลัง ต้องพิมพ์ QR Code ใหม่</p>
					<div class="row">
						<a class="btn quiet small" href={qr} download="qr-feedback.gif">ดาวน์โหลด QR Code</a>
						<a class="btn quiet small" href={link} target="_blank" rel="noopener noreferrer">ลองเปิดลิงก์</a>
					</div>
				</div>
			</section>
		{/if}

		<div class="row">
			<button class="btn" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
			{#if saved}<button type="button" class="btn danger" disabled={busy} onclick={remove}>เอาลิงก์ออก</button>{/if}
			{#if msg}<span class="ok" role="status">{msg}</span>{:else if err}<span class="error" role="alert">{err}</span>{:else if dirty}<span class="small muted">ยังไม่ได้บันทึก</span>{/if}
		</div>
	</form>
{:else}
	<Status loading={loadCode === null} error={loadCode === null ? null : 'error'} code={loadCode ?? 500} retry={load} />
{/if}

<style>
	h1 {
		font-size: var(--text-h3);
	}
	form {
		display: grid;
		gap: var(--space-5);
		padding: 24px;
		background: #ffffff;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
	}
	label {
		display: grid;
		gap: var(--space-2);
	}
	input {
		width: 100%;
	}
	.qr {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
		align-items: center;
	}
	.qr img {
		border: 1px solid #e5e7eb;
		border-radius: 8px;
	}
	.qr > div {
		flex: 1 1 240px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		align-items: center;
	}
</style>
