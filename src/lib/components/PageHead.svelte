<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IllustrationName } from './Illustration.svelte';
	import { useOverPhoto, usePageTitle } from '#lib/chrome.svelte.ts';
	import { i18n } from '#lib/i18n.svelte.ts';
	import { parallax } from '#lib/motion.ts';
	import Yantra from './Yantra.svelte';

	// Compact section page header: photo backdrop with parallax and main heading.
	let {
		title,
		photo,
		children
	}: { n?: number; section?: string; title: string; lead?: string; art?: IllustrationName; photo: string; children?: Snippet } = $props();
	useOverPhoto();
	usePageTitle(() => title);
</script>

<header class="ph dark">
	{#if photo}<div class="bg" use:parallax={0.3}><img src={photo} alt="" /></div>{:else}<div class="bg pattern"><div class="emblem"><Yantra size="min(90vw, 620px)" speed={0.2} /></div></div>{/if}
	<div class="wrap inner">
		{#key title + i18n.lang}
			<h1 class="gold-text">{title}</h1>
		{/key}
		{@render children?.()}
	</div>
</header>

<style>
	.ph {
		position: relative;
		overflow: hidden;
		border-radius: 0 0 28px 28px;
		isolation: isolate;
		color: var(--ph-fg, var(--hero-tagline-fg, var(--fg)));
	}
	.bg {
		position: absolute;
		inset: -15% 0 0;
		z-index: -2;
	}
	.pattern {
		background:
			radial-gradient(60% 80% at 50% 0%, rgb(200 32 44 / 0.45), transparent 70%),
			repeating-linear-gradient(45deg, rgb(241 198 106 / 0.05) 0 1px, transparent 1px 22px),
			repeating-linear-gradient(-45deg, rgb(241 198 106 / 0.05) 0 1px, transparent 1px 22px),
			var(--night-900);
	}
	.bg img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		animation: zoom 18s ease-out both;
	}
	@keyframes zoom {
		from {
			transform: scale(1.15);
		}
	}
	.ph::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--ph-scrim-radial), var(--ph-scrim-linear);
	}
	.inner {
		min-height: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		text-align: center;
		padding-block: 96px var(--space-5);
	}
	h1 {
		font-family: var(--font-display);
		font-size: clamp(1.95rem, 4.5vw, 3.3rem);
		font-weight: 700;
		line-height: 1.48;
		text-wrap: balance;
		filter: var(--hero-h1-shadow, drop-shadow(0 2px 2px rgb(0 0 0 / 0.8)) drop-shadow(0 6px 24px rgb(0 0 0 / 0.6)));
		margin: -0.45em 0 -0.15em;
		max-width: none;
	}
	.inner :global(.hero-actions) {
		justify-content: center;
		margin-top: var(--space-3);
	}
	.emblem {
		position: absolute;
		left: 50%;
		top: 55%;
		translate: -50% -50%;
		opacity: 0.22;
		pointer-events: none;
	}
	@media (max-width: 699px) {
		.inner {
			padding-block: 84px var(--space-4);
		}
	}
	.ph::after {
		background: var(--ph-scrim-radial), var(--ph-scrim-linear) !important;
	}
</style>
