<script lang="ts">
	import { t } from '#lib/i18n.svelte.ts';
	import { faultLine, faultOf } from '#lib/fault.ts';
	import ErrorView from './ErrorView.svelte';
	import Spinner from './Spinner.svelte';
	let {
		loading,
		error,
		empty = false,
		code = 500,
		retry,
		full = false
	}: {
		loading: boolean;
		error: string | null;
		empty?: boolean;
		/** HTTP status of the failure; 0 when the server could not be reached. */
		code?: number;
		retry?: () => void;
		/** The whole page depends on this data: show the full error page. */
		full?: boolean;
	} = $props();
</script>

{#if loading}
	<div class="loading" class:full role="status">
		<Spinner size={full ? 72 : 48} />
		<span class="muted">{t('common.loading')}</span>
	</div>
{:else if error && full}
	<ErrorView {code} {retry} />
{:else if error}
	<div class="notice error fail" role="alert">
		<span>{faultLine(code)}</span>
		{#if retry && faultOf(code) !== 'notfound'}<button type="button" class="btn quiet small" onclick={retry}>{t('common.retry')}</button>{/if}
	</div>
{:else if empty}
	<p class="muted">{t('common.empty')}</p>
{/if}

<style>
	.loading {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: var(--space-3);
		padding: var(--space-6) 0;
		/* A fast answer should not flash a spinner. */
		animation: show 0.2s 0.15s both;
	}
	.loading.full {
		min-height: 70svh;
	}
	.fail {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}
	@keyframes show {
		from {
			opacity: 0;
		}
	}
</style>
