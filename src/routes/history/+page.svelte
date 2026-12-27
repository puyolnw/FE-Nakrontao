<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	onMount(() => {
		goto('/articles', { replaceState: true });
	});
</script>

<div class="wrap page" style="text-align:center; padding-block: 4rem;">
	<p><a class="btn quiet" href="/articles">ไปยังหน้าบทความ →</a></p>
</div>
