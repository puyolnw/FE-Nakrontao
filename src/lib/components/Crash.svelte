<script lang="ts">
	// Shown by the layout's error boundary when a page breaks while drawing. Leaving the page clears it.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import ErrorView from './ErrorView.svelte';
	let { error, reset }: { error: unknown; reset: () => void } = $props();
	const at = untrack(() => page.url.pathname);
	$effect(() => {
		console.error(error);
	});
	$effect(() => {
		if (page.url.pathname !== at) reset();
	});
</script>

<ErrorView code={500} retry={() => location.reload()} />
