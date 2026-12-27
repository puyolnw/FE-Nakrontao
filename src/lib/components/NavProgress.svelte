<script lang="ts">
	// Thin bar at the top while the next page is on its way.
	import { navigating } from '$app/state';
</script>

{#if navigating.to}<div class="bar" role="progressbar" aria-label="loading"></div>{/if}

<style>
	.bar {
		position: fixed;
		inset: 0 0 auto;
		height: 3px;
		z-index: 10000;
		background: var(--accent);
		transform-origin: left;
		animation:
			grow 8s cubic-bezier(0.1, 0.7, 0.1, 1) 0.15s both,
			show 0.1s 0.15s both;
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(0.92);
		}
	}
	@keyframes show {
		from {
			opacity: 0;
		}
	}
</style>
