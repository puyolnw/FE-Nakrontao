<script lang="ts">
	// The real public page in a frame, fed with the unsaved form (see lib/draft.svelte.ts).
	import { NEW_ID, type Draft } from '#lib/draft.svelte.ts';
	import type { Lang } from '#lib/types.ts';
	import { publicUrl } from './links.ts';

	let { path, itemId, form, lang }: { path: string; itemId: number | null; form: Record<string, unknown>; lang: Lang } = $props();

	const id = $derived(itemId ?? NEW_ID);
	const url = $derived(publicUrl(path, id));
	let device = $state<'desktop' | 'phone'>(matchMedia('(max-width: 759px)').matches ? 'phone' : 'desktop');
	let box = $state<HTMLDivElement>();
	let frame = $state<HTMLIFrameElement>();
	let room = $state(0);
	let tall = $state(0);
	let ready = $state(false);

	const width = $derived(device === 'phone' ? 390 : 1280);
	const scale = $derived(room ? Math.min(1, room / width) : 1);

	const host = window as Window & { sntDraft?: Draft };
	const put = () => {
		const item = $state.snapshot(form) as Record<string, unknown>;
		const now = new Date().toISOString();
		if (path === 'news') item.published_at ||= now;
		// An event without a date yet is shown in the current month as "date to be announced".
		const undated = path === 'events' && !item.starts_at ? { starts_at: now, ends_at: now, date_status: 'pending' } : {};
		host.sntDraft = { path, lang, item: { ...item, ...undated, id, updated_at: now } };
	};
	put(); // the page inside reads it while it starts
	$effect(() => () => delete host.sntDraft);
	$effect(() => {
		void JSON.stringify(form);
		void lang;
		put();
		const wait = setTimeout(() => frame?.contentWindow?.dispatchEvent(new Event('snt:draft')), 300);
		return () => clearTimeout(wait);
	});
</script>

<div class="pp-head">
	<span>หน้าจริงที่ผู้ชมจะเห็น (ยังไม่เผยแพร่)</span>
	<div class="dev" role="group" aria-label="ขนาดหน้าจอ">
		<button type="button" class:on={device === 'desktop'} aria-pressed={device === 'desktop'} onclick={() => (device = 'desktop')}>คอมพิวเตอร์</button>
		<button type="button" class:on={device === 'phone'} aria-pressed={device === 'phone'} onclick={() => (device = 'phone')}>มือถือ</button>
	</div>
</div>
<div class="pp" bind:this={box} bind:clientWidth={room} bind:clientHeight={tall}>
	{#if !ready}<p class="load">กำลังเปิดหน้าจริง…</p>{/if}
	{#if room}
		<iframe
			bind:this={frame}
			name="snt-preview"
			title="ตัวอย่างหน้าจริง"
			src={url}
			onload={() => (ready = true)}
			style:width="{width}px"
			style:height="{tall / scale}px"
			style:transform="translateX({Math.max(0, (room - width * scale) / 2)}px) scale({scale})"
		></iframe>
	{/if}
</div>

<style>
	.pp-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 8px;
		font-size: 13px;
		font-weight: 600;
		color: var(--fg-muted);
	}
	.dev {
		display: inline-flex;
		border: 1px solid var(--line-strong);
		border-radius: 8px;
		overflow: hidden;
	}
	.dev button {
		padding: 6px 12px;
		border: 0;
		background: var(--bg);
		color: var(--fg);
		font: inherit;
		cursor: pointer;
	}
	.dev button.on {
		background: #9b1c1c;
		color: #ffffff;
	}
	.pp {
		position: relative;
		height: clamp(420px, 62vh, 760px);
		overflow: hidden;
		border: 1px solid var(--line-strong);
		border-radius: 12px;
		background: var(--bg-sunken);
	}
	.load {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		margin: 0;
		max-width: none;
	}
	iframe {
		position: absolute;
		top: 0;
		left: 0;
		border: 0;
		transform-origin: 0 0;
		background: transparent;
	}
</style>
