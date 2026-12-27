<script lang="ts">
	import { i18n } from '#lib/i18n.svelte.ts';
	import { langVideo, safeUrl, youtubeId } from '#lib/util.ts';

	// Plays the edition made for the visitor's language, or the Thai one when there is none.
	type Source = { video_url: string; video_url_zh?: string; video_url_en?: string };
	let { of, title, poster = null, autoplay = false }: { of: Source; title: string; poster?: string | null; autoplay?: boolean } = $props();

	const pick = $derived(langVideo(of, i18n.lang));
	const yt = $derived(youtubeId(pick.url));
	const src = $derived(!yt && pick.url.startsWith('/uploads/') ? safeUrl(pick.url) : null);

	// The cover usually carries Thai lettering, so a translated edition may bring its own picture: same name, .jpg.
	let ownPoster = $state<string | null>(null);
	$effect(() => {
		ownPoster = null;
		if (!src || !pick.translated) return;
		const url = src.replace(/\.\w+$/, '.jpg');
		const img = new Image();
		img.onload = () => (ownPoster = url);
		img.src = url;
		return () => (img.onload = null);
	});
</script>

{#if yt}
	<iframe
		src="https://www.youtube-nocookie.com/embed/{yt}"
		{title}
		loading="lazy"
		sandbox="allow-scripts allow-same-origin allow-presentation"
		referrerpolicy="strict-origin-when-cross-origin"
		allowfullscreen
	></iframe>
{:else if src}
	{#key src}
		<!-- svelte-ignore a11y_media_has_caption : subtitles are part of the picture -->
		<video {src} poster={ownPoster ?? poster ?? undefined} {title} controls {autoplay} playsinline preload="metadata"></video>
	{/key}
{/if}
