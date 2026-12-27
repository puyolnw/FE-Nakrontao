<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	const target = $derived(/^\d+$/.test(page.params.id ?? '') ? `/articles/${page.params.id}` : '/articles');
	onMount(() => {
		goto(target, { replaceState: true });
	});
</script>

<div class="wrap page" style="text-align:center; padding-block: 4rem;">
	<p><a class="btn quiet" href={target}>ไปยังหน้าบทความ →</a></p>
</div>
