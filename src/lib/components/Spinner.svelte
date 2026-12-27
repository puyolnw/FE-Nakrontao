<script lang="ts">
	// The site's loading mark: an incense stick glowing inside a turning ring.
	let { size = 56 }: { size?: number } = $props();
</script>

<svg class="spin" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
	<circle class="track" cx="32" cy="32" r="28" />
	<circle class="arc" cx="32" cy="32" r="28" pathLength="100" />
	<path class="stick" d="M32 46V27" />
	<circle class="ember" cx="32" cy="24" r="3" />
</svg>

<style>
	svg {
		display: block;
		fill: none;
		stroke-linecap: round;
	}
	.track {
		stroke: var(--line-strong, currentColor);
		stroke-width: 2;
		opacity: 0.6;
	}
	.arc {
		stroke: var(--accent, #e9be62);
		stroke-width: 3;
		stroke-dasharray: 24 76;
		transform-origin: center;
		animation: turn 1.1s linear infinite;
	}
	.stick {
		stroke: var(--fg-muted, currentColor);
		stroke-width: 3;
	}
	.ember {
		fill: var(--accent, #e9be62);
		animation: glow 1.6s ease-in-out infinite;
	}
	@keyframes turn {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes glow {
		50% {
			opacity: 0.35;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.arc {
			animation-duration: 4s;
		}
		.ember {
			animation: none;
		}
	}
</style>
