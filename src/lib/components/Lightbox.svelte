<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import X from '@lucide/svelte/icons/x';

	export interface LightboxItem {
		url: string;
		caption?: string;
	}

	let {
		items = [],
		index = $bindable<number | null>(null)
	}: { items: LightboxItem[]; index: number | null } = $props();

	const active = $derived(index !== null && index >= 0 && index < items.length ? items[index] : null);

	function close() {
		index = null;
	}
	function prev() {
		if (index === null || items.length < 2) return;
		index = (index - 1 + items.length) % items.length;
	}
	function next() {
		if (index === null || items.length < 2) return;
		index = (index + 1) % items.length;
	}
	function onKey(e: KeyboardEvent) {
		if (index === null) return;
		if (e.key === 'Escape') close();
		else if (e.key === 'ArrowLeft') prev();
		else if (e.key === 'ArrowRight') next();
	}
</script>

<svelte:window onkeydown={onKey} />

{#if active}
	<div class="lb" role="dialog" aria-modal="true" aria-label={active.caption || 'Photo'} tabindex="-1" onclick={(e) => e.target === e.currentTarget && close()} onkeydown={onKey}>
		<button type="button" class="close" onclick={close} aria-label="Close"><X size={22} /></button>
		{#if items.length > 1}
			<button type="button" class="nav prev" onclick={prev} aria-label="Previous"><ChevronLeft size={26} /></button>
		{/if}
		<figure class="stage">
			<img src={active.url} alt={active.caption || ''} />
			{#if active.caption || items.length > 1}
				<figcaption>
					<span>{active.caption || ''}</span>
					{#if items.length > 1}<em>{(index ?? 0) + 1} / {items.length}</em>{/if}
				</figcaption>
			{/if}
		</figure>
		{#if items.length > 1}
			<button type="button" class="nav next" onclick={next} aria-label="Next"><ChevronRight size={26} /></button>
		{/if}
	</div>
{/if}

<style>
	.lb {
		position: fixed;
		inset: 0;
		z-index: 9999;
		background: rgb(10 4 4 / 0.92);
		backdrop-filter: blur(8px);
		display: grid;
		place-items: center;
		padding: var(--space-5);
	}
	.stage {
		margin: 0;
		max-width: min(1080px, 92vw);
		max-height: 88vh;
		display: grid;
		gap: var(--space-3);
		justify-items: center;
	}
	.stage img {
		max-width: 100%;
		max-height: 78vh;
		object-fit: contain;
		border-radius: var(--radius-l);
		box-shadow: 0 24px 60px rgb(0 0 0 / 0.65);
		border: 1px solid rgb(241 198 106 / 0.28);
	}
	figcaption {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		color: #f6ede4;
		font-size: var(--text-small);
		text-align: center;
	}
	figcaption em {
		font-style: normal;
		font-family: var(--font-mono);
		color: var(--gold-300);
		padding: 2px 8px;
		border-radius: 99px;
		background: rgb(255 255 255 / 0.1);
	}
	.close,
	.nav {
		position: fixed;
		z-index: 10000;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 1px solid rgb(241 198 106 / 0.35);
		background: rgb(24 10 10 / 0.85);
		color: #f6ede4;
		cursor: pointer;
	}
	.close {
		top: 18px;
		right: 18px;
	}
	.nav {
		top: 50%;
		translate: 0 -50%;
	}
	.prev {
		left: 16px;
	}
	.next {
		right: 16px;
	}
	.close:hover,
	.nav:hover {
		background: var(--accent);
		color: var(--night-950);
	}
</style>
