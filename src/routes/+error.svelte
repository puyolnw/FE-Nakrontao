<script lang="ts">
	import { page } from '$app/state';
	import ErrorView from '#lib/components/ErrorView.svelte';
	// A page whose code could not be downloaded arrives as a 500; with no network it is really "offline".
	const code = $derived(page.status >= 500 && !navigator.onLine ? 0 : page.status);
</script>

<ErrorView {code} retry={() => location.reload()} />
