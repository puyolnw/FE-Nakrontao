<script lang="ts">
	import Quote from '@lucide/svelte/icons/quote';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import { inlineSegs, parseRichBlocks, type Seg } from '#lib/rich.ts';
	import '#lib/styles/rich.css';

	let {
		text,
		dropcap = false,
		onPhotoClick
	}: {
		text: string;
		dropcap?: boolean;
		onPhotoClick?: (url: string, caption: string) => void;
	} = $props();

	const blocks = $derived(parseRichBlocks(text));
</script>

{#snippet run(s: Seg)}<span class:fmt-b={s.b} class:fmt-i={s.i} class:fmt-u={s.u} class:fmt-hl={s.hl} class={[s.size && `fmt-s${s.size}`, s.color && `fmt-c-${s.color}`, s.font && `fmt-f-${s.font}`]}>{s.text}</span>{/snippet}
{#snippet inline(s: string)}
	{#each inlineSegs(s) as seg, k (k)}{#if seg.br}<br />{:else if seg.link}<a href={seg.link} target="_blank" rel="noopener noreferrer nofollow">{@render run(seg)}</a>{:else if seg.i || seg.u || seg.hl || seg.size || seg.color || seg.font}{@render run(seg)}{:else if seg.b}<strong>{seg.text}</strong>{:else}{seg.text}{/if}{/each}
{/snippet}

<div class="rich" class:dropcap>
	{#each blocks as b, i (i)}
		{#if b.type === 'h2'}
			<h2 id={b.id} class={["sec-h", b.align && `al-${b.align}`]}><span>{@render inline(b.text)}</span></h2>
		{:else if b.type === 'h3'}
			<h3 class={["sub-h", b.align && `al-${b.align}`]}>{@render inline(b.text)}</h3>
		{:else if b.type === 'quote'}
			<blockquote class="pull">
				<span class="q-ic" aria-hidden="true"><Quote size={20} /></span>
				<p>{@render inline(b.text)}</p>
			</blockquote>
		{:else if b.type === 'tip'}
			<aside class="tip-box">
				<span class="tip-ic" aria-hidden="true"><Sparkles size={18} /></span>
				<p>{@render inline(b.text)}</p>
			</aside>
		{:else if b.type === 'photo'}
			<figure class="inline-fig fig-{b.pos}" style:--w="{b.width}%">
				{#if onPhotoClick}
					<button type="button" class="fig-btn" onclick={() => onPhotoClick?.(b.url, b.caption)} aria-label={b.caption || 'Zoom photo'}>
						<img src={b.url} alt={b.caption} loading="lazy" />
						<span class="zoom-pill" aria-hidden="true"><Maximize2 size={14} /></span>
					</button>
				{:else}
					<img src={b.url} alt={b.caption} loading="lazy" />
				{/if}
				{#if b.caption}<figcaption>{b.caption}</figcaption>{/if}
			</figure>
		{:else if b.type === 'hr'}
			<hr class="rich-hr" />
		{:else if b.type === 'ul'}
			<ul class="ed-ul">
				{#each b.items as item, idx (idx)}<li>{@render inline(item)}</li>{/each}
			</ul>
		{:else if b.type === 'ol'}
			<ol class="ed-ol">
				{#each b.items as item, idx (idx)}
					<li><span class="num">{idx + 1}</span><span>{@render inline(item)}</span></li>
				{/each}
			</ol>
		{:else}
			<p class={["para", b.align && `al-${b.align}`]}>{@render inline(b.text)}</p>
		{/if}
	{/each}
</div>

<style>
	/* Block flow, not grid: text has to wrap around left- and right-placed photos. */
	.rich {
		display: flow-root;
	}
	.rich > * {
		margin-block: var(--space-4);
	}
	.rich > :first-child {
		margin-top: 0;
	}
	.rich > :last-child {
		margin-bottom: 0;
	}
	.para {
		line-height: 1.85;
	}
	.rich.dropcap > .para:first-of-type {
		display: flow-root;
	}
	.rich.dropcap > .para:first-of-type::first-letter {
		float: left;
		font-family: var(--font-display);
		font-size: 3.1em;
		line-height: 0.9;
		padding-right: 10px;
		padding-top: 4px;
		color: var(--accent-strong);
		font-weight: 700;
	}
	.sec-h {
		clear: both;
		margin-top: calc(var(--space-4) + var(--space-5));
		font-family: var(--font-display);
		font-size: clamp(1.32rem, 2.5vw, 1.7rem);
		color: var(--heading-color);
		line-height: 1.4;
		padding-bottom: var(--space-2);
		border-bottom: 1.5px solid var(--line-strong);
		scroll-margin-top: 96px;
	}
	.sub-h {
		margin-top: calc(var(--space-4) + var(--space-3));
		font-family: var(--font-head);
		font-size: 1.12rem;
		color: var(--accent-strong);
	}
	.pull {
		margin-block: calc(var(--space-4) + var(--space-2));
		padding: var(--space-4) var(--space-5);
		border-left: 3px solid var(--accent-strong);
		border-radius: 0 var(--radius-l) var(--radius-l) 0;
		background: linear-gradient(110deg, var(--accent-soft), transparent 75%), var(--bg-raised);
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-3);
		align-items: start;
	}
	.q-ic {
		color: var(--accent-strong);
		margin-top: 3px;
	}
	.pull p {
		margin: 0;
		font-style: italic;
		line-height: 1.75;
		color: var(--fg);
	}
	.tip-box {
		margin-block: calc(var(--space-4) + var(--space-2));
		padding: var(--space-4);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line-strong);
		box-shadow: inset 0 0 0 1px rgb(241 198 106 / 0.14);
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-3);
		align-items: start;
	}
	.tip-ic {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: var(--accent-soft);
		color: var(--accent-strong);
	}
	.tip-box p {
		margin: 0;
		line-height: 1.7;
	}
	.inline-fig {
		border-radius: var(--radius-l);
		overflow: hidden;
		background: var(--bg-raised);
		border: 1px solid var(--line-strong);
		box-shadow: var(--shadow-1);
	}
	.fig-btn {
		all: unset;
		position: relative;
		display: block;
		width: 100%;
		cursor: zoom-in;
		overflow: hidden;
	}
	.inline-fig img {
		width: 100%;
		max-height: 480px;
		object-fit: cover;
		display: block;
		transition: transform 500ms var(--ease-out);
	}
	.fig-btn:hover img {
		transform: scale(1.02);
	}
	.zoom-pill {
		position: absolute;
		right: 12px;
		bottom: 12px;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--glass-solid);
		border: 1px solid var(--line-strong);
		color: var(--fg);
	}
	.inline-fig figcaption {
		padding: 10px 14px;
		font-size: var(--text-small);
		color: var(--fg-muted);
		border-top: 1px solid var(--line);
		text-align: center;
	}
	.ed-ul {
		margin-inline: 0;
		padding-left: var(--space-5);
		display: grid;
		gap: 8px;
	}
	.ed-ul li {
		line-height: 1.7;
	}
	.ed-ol {
		list-style: none;
		margin-inline: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.ed-ol li {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-3);
		align-items: start;
		padding: var(--space-3) var(--space-4);
		border-radius: 14px;
		background: var(--bg-raised);
		border: 1px solid var(--line);
		line-height: 1.7;
	}
	.ed-ol .num {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--accent-soft);
		border: 1px solid var(--line-strong);
		color: var(--accent-strong);
		font-family: var(--font-head);
		font-weight: 700;
		font-size: 0.9rem;
	}
</style>
