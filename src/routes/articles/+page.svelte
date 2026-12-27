<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import Clock from '@lucide/svelte/icons/clock';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Images from '@lucide/svelte/icons/images';
	import StoryCard from '#lib/components/StoryCard.svelte';
	import { photos } from '#lib/photos.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Thumb from '#lib/components/Thumb.svelte';
	import { i18n, t, tx, tr } from '#lib/i18n.svelte.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { liveSearch, plainExcerpt, readingMinutes, safeUrl } from '#lib/util.ts';
	import { qs } from '#lib/api.ts';
	import Status from '#lib/components/Status.svelte';
	import type { Knowledge } from '#lib/types.ts';

	const kinds = ['article', 'history', 'belief', 'ritual', 'practice', 'community'] as const;
	let kind = $state('');
	let q = $state('');
	let applied = $state('');
	$effect(() => liveSearch(q, (v) => (applied = v)));
	const list = resource<Knowledge[]>(() => `/api/v1/knowledge${qs({ kind, q: applied })}`);

	// A kind with no article yet stays visible but cannot be pressed.
	const every = resource<Knowledge[]>(() => '/api/v1/knowledge');
	const empty = (k: string) => !!every.data && !every.data.some((a) => a.kind === k);

	const showFeatured = $derived(!kind && !applied && (list.data?.length ?? 0) > 1);
	const featured = $derived(showFeatured ? list.data![0] : null);
	const rest = $derived(showFeatured ? list.data!.slice(1) : (list.data ?? []));
	const readLabel = $derived(i18n.lang === 'zh' ? '阅读全文' : i18n.lang === 'en' ? 'Read story' : 'อ่านเรื่องราว');
</script>

<PageHead n={1} section={t('nav.history')} title={t('nav.history')} lead={t('lead.history')} art="moat" photo={photos.history} />
<div class="wrap page">

	<form class="filters lux" onsubmit={(e) => (e.preventDefault(), (applied = q.trim()))}>
		<label class="searchbox">
			<Search size={20} />
			<span class="visually-hidden">{t('common.search')}</span>
			<input id="hq" type="search" bind:value={q} maxlength="100" placeholder={t('common.search')} onchange={() => (applied = q.trim())} />
		</label>
		<div class="chips chip-row" role="group">
			<button type="button" class="chip" aria-pressed={kind === ''} onclick={() => (kind = '')}>{t('common.all')}</button>
			{#each kinds as k (k)}
				<button type="button" class="chip" aria-pressed={kind === k} disabled={empty(k)} onclick={() => (kind = k)}>{tx(`kind.${k}`)}</button>
			{/each}
		</div>
	</form>

	<Status loading={list.loading} error={list.error} code={list.code} retry={list.reload} empty={list.data?.length === 0} />

	{#if featured}
		{@const fMins = readingMinutes(tr(featured.body))}
		{@const fPhotos = (featured.images ?? []).map(safeUrl).filter(Boolean).length + (safeUrl(featured.cover_url) ? 1 : 0)}
		<a class="feat lux" href="/articles/{featured.id}">
			<div class="feat-media">
				<Thumb src={featured.cover_url} kind={featured.kind} alt={tr(featured.title)} ratio="16 / 10" />
				<span class="tag">{tx(`kind.${featured.kind}`)}</span>
				{#if fPhotos > 1}<span class="fphotos"><Images size={14} /> {fPhotos}</span>{/if}
			</div>
			<div class="feat-body">
				<div class="fmeta">
					<span class="fbadge">{i18n.lang === 'zh' ? '精选推荐' : i18n.lang === 'en' ? 'Featured' : 'เรื่องเด่น'}</span>
					<span><Clock size={14} /> {fMins} {i18n.lang === 'zh' ? '分钟' : i18n.lang === 'en' ? 'min' : 'นาที'}</span>
				</div>
				<h2>{tr(featured.title)}</h2>
				<p>{plainExcerpt(tr(featured.body))}</p>
				<span class="read-more">{readLabel} <ArrowRight size={16} /></span>
			</div>
		</a>
	{/if}

	{#if rest.length}
		<div class="grid">
			{#each rest as k (k.id)}<StoryCard {k} />{/each}
		</div>
	{/if}
</div>

<style>
	.filters {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4);
		margin: var(--space-5) 0 var(--space-6);
	}
	.feat {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		border-radius: var(--radius-l);
		overflow: hidden;
		text-decoration: none;
		color: inherit;
		margin-bottom: var(--space-6);
		transition: transform 320ms var(--ease-out), box-shadow 320ms var(--ease-out);
	}
	.feat:hover {
		transform: translateY(-3px);
	}
	@media (min-width: 880px) {
		.feat {
			grid-template-columns: 1.15fr 1fr;
		}
	}
	.feat-media {
		position: relative;
		min-height: 240px;
	}
	.feat-media .tag {
		position: absolute;
		top: var(--space-3);
		left: var(--space-3);
		z-index: 1;
		background: var(--glass-solid);
	}
	.feat-media :global(.thumb) {
		border-radius: 0;
		height: 100%;
	}
	.fphotos {
		position: absolute;
		right: var(--space-3);
		bottom: var(--space-3);
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 3px 10px;
		border-radius: var(--radius-pill);
		background: var(--glass-solid);
		font-size: var(--text-caption);
	}
	.feat-body {
		padding: var(--space-5);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		justify-content: center;
	}
	.fmeta {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		font-size: var(--text-small);
		color: var(--fg-muted);
	}
	.fmeta span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.fbadge {
		padding: 2px 10px;
		border-radius: var(--radius-pill);
		background: var(--accent-soft);
		border: 1px solid var(--line-strong);
		color: var(--accent-strong);
		font-weight: 700;
		font-size: var(--text-caption);
	}
	.feat-body h2 {
		margin: 0;
		font-size: clamp(1.35rem, 2.5vw, 1.85rem);
		line-height: 1.35;
		color: var(--heading-color);
	}
	.feat-body p {
		margin: 0;
		color: var(--fg-muted);
		line-height: 1.7;
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.read-more {
		margin-top: auto;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--accent-strong);
		font-weight: 700;
	}
</style>
