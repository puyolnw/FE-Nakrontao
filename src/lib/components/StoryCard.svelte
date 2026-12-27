<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import Images from '@lucide/svelte/icons/images';
	import { i18n, tx, tr } from '#lib/i18n.svelte.ts';
	import { reveal } from '#lib/motion.ts';
	import { plainExcerpt, readingMinutes, safeUrl } from '#lib/util.ts';
	import type { Knowledge } from '#lib/types.ts';
	import Thumb from './Thumb.svelte';

	let { k }: { k: Knowledge } = $props();
	const mins = $derived(readingMinutes(tr(k.body)));
	const photoCount = $derived((k.images ?? []).map(safeUrl).filter(Boolean).length + (safeUrl(k.cover_url) ? 1 : 0));
	const excerpt = $derived(plainExcerpt(tr(k.body)));
</script>

<a class="card" href="/articles/{k.id}" use:reveal>
	<div class="media">
		<Thumb src={k.cover_url} kind={k.kind} alt={tr(k.title)} ratio="16 / 10" />
		<span class="tag">{tx(`kind.${k.kind}`)}</span>
		{#if photoCount > 1}
			<span class="photos"><Images size={13} /> {photoCount}</span>
		{/if}
	</div>
	<div class="body">
		<h3>{tr(k.title)}</h3>
		<p class="desc small muted">{excerpt}</p>
		<div class="foot">
			<span><Clock size={13} /> {i18n.lang === 'zh' ? `${mins} 分钟` : i18n.lang === 'en' ? `${mins} min` : `${mins} นาที`}</span>
		</div>
	</div>
</a>

<style>
	.media {
		position: relative;
		aspect-ratio: 16 / 10;
	}
	.media :global(.thumb) {
		border: 0;
		height: 100%;
	}
	.photos {
		position: absolute;
		right: var(--space-3);
		bottom: var(--space-3);
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 9px;
		border-radius: var(--radius-pill);
		background: var(--glass-solid);
		font-size: var(--text-caption);
		color: var(--fg);
	}
	.desc {
		margin: 0;
		min-height: 3lh;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.foot {
		margin-top: auto;
		padding-top: var(--space-2);
		border-top: 1px solid var(--line);
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: var(--text-caption);
		color: var(--fg-muted);
	}
	.foot span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
</style>
