<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Share2 from '@lucide/svelte/icons/share-2';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Thumb from './Thumb.svelte';
	import LangVideo from './LangVideo.svelte';
	import RichProse from './RichProse.svelte';
	import Lightbox, { type LightboxItem } from './Lightbox.svelte';
	import { i18n, t, tx, tr, fmtDate } from '#lib/i18n.svelte.ts';
	import { parseRichBlocks, pickLang, plainExcerpt, publicSource, readingMinutes, safeUrl, share, type RichBlock } from '#lib/util.ts';
	import type { Knowledge } from '#lib/types.ts';

	let { k, bare = false }: { k: Knowledge; bare?: boolean } = $props();

	const filled = (v: string | null | undefined) => !!v && !/^[\s\-–—]*$/.test(v);
	const bodyText = $derived(tr(k.body));
	const mins = $derived(readingMinutes(bodyText));
	const cover = $derived(safeUrl(k.cover_url));
	const gallery = $derived((k.images ?? []).map(safeUrl).filter((u): u is string => Boolean(u)));
	const headings = $derived(
		parseRichBlocks(bodyText).filter((b): b is Extract<RichBlock, { type: 'h2' }> => b.type === 'h2')
	);

	// Unified Lightbox list: cover + inline body photos + extra gallery (deduplicated by URL)
	const allPhotos = $derived.by((): LightboxItem[] => {
		const map = new Map<string, LightboxItem>();
		if (cover) map.set(cover, { url: cover, caption: tr(k.title) });
		for (const b of parseRichBlocks(bodyText)) {
			if (b.type === 'photo' && !map.has(b.url)) map.set(b.url, { url: b.url, caption: b.caption });
		}
		for (const g of gallery) {
			if (!map.has(g)) map.set(g, { url: g, caption: tr(k.title) });
		}
		return [...map.values()];
	});

	let lbIndex = $state<number | null>(null);
	function openPhoto(url: string) {
		const idx = allPhotos.findIndex((p) => p.url === url);
		lbIndex = idx >= 0 ? idx : 0;
	}

	let fontSize = $state<'sm' | 'md' | 'lg'>('md');
	let shared = $state('');
	async function onShare() {
		const r = await share(location.href, tr(k.title));
		shared = r === 'copied' ? t('common.copied') : '';
		if (shared) setTimeout(() => (shared = ''), 2000);
	}

	let progress = $state(0);
	function onScroll() {
		const doc = document.documentElement;
		const max = Math.max(1, doc.scrollHeight - window.innerHeight);
		progress = Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100)));
	}

	const labelMins = $derived(i18n.lang === 'zh' ? `约 ${mins} 分钟阅读` : i18n.lang === 'en' ? `${mins} min read` : `อ่านประมาณ ${mins} นาที`);
	const labelToc = $derived(i18n.lang === 'zh' ? '文章目录' : i18n.lang === 'en' ? 'In this article' : 'สารบัญเรื่อง');
	const labelGallery = $derived(i18n.lang === 'zh' ? '相关图集' : i18n.lang === 'en' ? 'Photo Gallery' : 'อัลบั้มภาพประกอบ');
</script>

<svelte:window onscroll={onScroll} />

{#if bare}
	<div class="progress" style:width="{progress}%" aria-hidden="true"></div>
{/if}

<article class="ed-article">
	{#if !bare}
		<p class="meta-top"><span class="tag {k.kind}">{tx(`kind.${k.kind}`)}</span></p>
		<h1>{tr(k.title)}</h1>
	{/if}

	<div class="meta-bar">
		<div class="meta-left">
			<span class="pill">{tx(`kind.${k.kind}`)}</span>
			<span class="mitem"><Clock size={14} /> {labelMins}</span>
			{#if k.updated_at}
				<span class="mitem muted"><time datetime={k.updated_at}>{fmtDate(k.updated_at)}</time></span>
			{/if}
		</div>
		<div class="meta-right">
			<div class="font-ctl" role="group" aria-label="Font size">
				<button type="button" class:on={fontSize === 'sm'} onclick={() => (fontSize = 'sm')}>A-</button>
				<button type="button" class:on={fontSize === 'md'} onclick={() => (fontSize = 'md')}>A</button>
				<button type="button" class:on={fontSize === 'lg'} onclick={() => (fontSize = 'lg')}>A+</button>
			</div>
			<button type="button" class="share-btn" onclick={onShare} title={t('common.share')} aria-label={t('common.share')}>
				<Share2 size={15} />
				{#if shared}<span>{shared}</span>{/if}
			</button>
		</div>
	</div>

	{#if k.kind === 'belief'}
		<p class="notice small">{t('kind.beliefNote')}</p>
	{/if}

	<!-- Featured lead image shown cleanly inside the article (never hidden behind PageHead scrim) -->
	{#if cover}
		<figure class="lead-cover">
			<button type="button" class="cover-btn" onclick={() => openPhoto(cover)} aria-label={tr(k.title)}>
				<img src={cover} alt={tr(k.title)} />
				<span class="zoom-badge"><Maximize2 size={14} /> {allPhotos.length > 1 ? `1 / ${allPhotos.length}` : ''}</span>
			</button>
		</figure>
	{:else if !bare}
		<div class="art"><Thumb kind={k.kind} ratio="21 / 9" /></div>
	{/if}

	{#if k.video_url || k.video_url_zh || k.video_url_en}
		<div class="video"><LangVideo of={k} title={tr(k.title)} poster={cover} /></div>
	{/if}

	{#if headings.length >= 2}
		<nav class="toc" aria-label={labelToc}>
			<div class="toc-title"><BookOpen size={15} /> {labelToc}</div>
			<div class="toc-links">
				{#each headings as h, idx (h.id)}
					<a href="#{h.id}"><span>{idx + 1}.</span> {plainExcerpt(h.text)}</a>
				{/each}
			</div>
		</nav>
	{/if}

	<div class="body size-{fontSize}">
		<RichProse text={bodyText} dropcap={i18n.lang === 'en'} onPhotoClick={(url) => openPhoto(url)} />
	</div>

	{#if gallery.length > 0}
		<section class="gallery-sec">
			<h2 class="gal-head">{labelGallery} <span>({gallery.length})</span></h2>
			<div class="gal-grid">
				{#each gallery as g, idx (g + idx)}
					<button type="button" class="gal-item" onclick={() => openPhoto(g)} aria-label="{tr(k.title)} {idx + 1}">
						<img src={g} alt="{tr(k.title)} {idx + 1}" loading="lazy" />
						<span class="gal-zoom" aria-hidden="true"><Maximize2 size={14} /></span>
					</button>
				{/each}
			</div>
		</section>
	{/if}

	{#if publicSource(k.source) || filled(k.informant) || filled(k.reviewer) || k.updated_at}
		<dl class="src">
			{#if publicSource(k.source)}<dt>{t('common.source')}</dt><dd>{pickLang(publicSource(k.source), i18n.lang)}</dd>{/if}
			{#if filled(k.informant)}<dt>{t('src.informant')}</dt><dd>{pickLang(k.informant, i18n.lang)}</dd>{/if}
			{#if filled(k.reviewer)}<dt>{t('src.reviewer')}</dt><dd>{pickLang(k.reviewer, i18n.lang)}</dd>{/if}
			{#if k.updated_at}<dt>{t('src.updated')}</dt><dd><time datetime={k.updated_at}>{fmtDate(k.updated_at)}</time></dd>{/if}
		</dl>
	{/if}
</article>

<Lightbox items={allPhotos} bind:index={lbIndex} />

<style>
	.progress {
		position: fixed;
		top: 0;
		left: 0;
		height: 3px;
		background: linear-gradient(90deg, var(--accent), var(--gold-300));
		z-index: 80;
		transition: width 80ms linear;
	}
	.ed-article {
		display: grid;
		gap: var(--space-4);
	}
	.meta-top {
		margin: 0;
	}
	.meta-bar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line);
	}
	.meta-left,
	.meta-right {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-3);
	}
	.pill {
		padding: 3px 11px;
		border-radius: var(--radius-pill);
		background: var(--accent-soft);
		border: 1px solid var(--line-strong);
		color: var(--accent-strong);
		font-size: var(--text-caption);
		font-weight: 600;
	}
	.mitem {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: var(--text-small);
		color: var(--fg-muted);
	}
	.font-ctl {
		display: inline-flex;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-pill);
		overflow: hidden;
	}
	.font-ctl button {
		all: unset;
		padding: 4px 10px;
		font-size: 12px;
		font-weight: 600;
		color: var(--fg-muted);
		cursor: pointer;
	}
	.font-ctl button.on {
		background: var(--accent);
		color: var(--on-accent, #1a0f0e);
	}
	.share-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 12px;
		border-radius: var(--radius-pill);
		border: 1px solid var(--btn-quiet-line);
		background: var(--btn-quiet-bg);
		color: var(--btn-quiet-fg);
		font-size: 12px;
		cursor: pointer;
	}
	.lead-cover {
		margin: 0;
		border-radius: var(--radius-l);
		overflow: hidden;
		border: 1px solid var(--line-strong);
		background: var(--bg-sunken);
		box-shadow: var(--shadow-1);
	}
	.cover-btn {
		all: unset;
		position: relative;
		display: block;
		width: 100%;
		cursor: zoom-in;
		overflow: hidden;
	}
	.lead-cover img {
		width: 100%;
		aspect-ratio: 16 / 10;
		max-height: 500px;
		object-fit: cover;
		display: block;
		transition: transform 600ms var(--ease-out);
	}
	.cover-btn:hover img {
		transform: scale(1.02);
	}
	.zoom-badge {
		position: absolute;
		right: 12px;
		bottom: 12px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 11px;
		border-radius: var(--radius-pill);
		background: var(--glass-solid);
		border: 1px solid var(--line-strong);
		color: var(--fg);
		font-size: 12px;
		font-weight: 600;
	}
	.toc {
		padding: var(--space-4);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line-strong);
		display: grid;
		gap: var(--space-2);
	}
	.toc-title {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: var(--text-small);
		font-weight: 700;
		color: var(--accent-strong);
	}
	.toc-links {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.toc-links a {
		text-decoration: none;
		padding: 5px 12px;
		border-radius: var(--radius-pill);
		background: var(--bg-sunken);
		border: 1px solid var(--line);
		color: var(--fg);
		font-size: var(--text-small);
		transition: border-color 180ms ease, color 180ms ease;
	}
	.toc-links a:hover {
		border-color: var(--accent);
		color: var(--accent-strong);
	}
	.toc-links span {
		color: var(--accent-strong);
		font-weight: 700;
		margin-right: 3px;
	}
	.body {
		margin-top: var(--space-2);
	}
	.body.size-sm {
		font-size: 0.98rem;
	}
	.body.size-md {
		font-size: 1.09rem;
	}
	.body.size-lg {
		font-size: 1.24rem;
	}
	.art {
		margin: var(--space-2) 0;
	}
	.video {
		aspect-ratio: 16 / 9;
		border-radius: var(--radius-l);
		overflow: hidden;
		border: 1px solid var(--line-strong);
	}
	.video :global(iframe),
	.video :global(video) {
		width: 100%;
		height: 100%;
		border: 0;
		display: block;
		background: #0d0506;
		object-fit: cover;
	}
	.gallery-sec {
		margin-top: var(--space-3);
		display: grid;
		gap: var(--space-3);
	}
	.gal-head {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.35rem;
		color: var(--heading-color);
	}
	.gal-head span {
		color: var(--fg-muted);
		font-size: 0.95rem;
		font-weight: 400;
	}
	.gal-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: var(--space-3);
	}
	.gal-item {
		all: unset;
		position: relative;
		aspect-ratio: 4 / 3;
		border-radius: 14px;
		overflow: hidden;
		border: 1px solid var(--line-strong);
		cursor: zoom-in;
		background: var(--bg-sunken);
	}
	.gal-item img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		transition: transform 450ms var(--ease-out);
	}
	.gal-item:hover img {
		transform: scale(1.04);
	}
	.gal-zoom {
		position: absolute;
		right: 8px;
		bottom: 8px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--glass-solid);
		color: var(--fg);
	}
	.src {
		margin-top: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line);
		font-size: var(--text-small);
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-2) var(--space-4);
	}
	.src dt {
		color: var(--fg-muted);
		font-weight: 600;
	}
	.src dd {
		margin: 0;
	}
</style>
