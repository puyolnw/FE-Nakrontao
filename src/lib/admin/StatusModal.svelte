<script lang="ts">
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import FileEdit from '@lucide/svelte/icons/file-edit';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	let {
		open = $bindable(false),
		tone = 'pub',
		title = '',
		message = '',
		viewUrl = ''
	}: {
		open: boolean;
		tone?: 'pub' | 'draft' | 'err';
		title: string;
		message: string;
		viewUrl?: string;
	} = $props();

	let ok = $state<HTMLButtonElement>();
	$effect(() => {
		if (!open || !ok) return;
		const before = document.activeElement as HTMLElement | null;
		ok.focus();
		return () => before?.focus();
	});
</script>


{#if open}
	<div class="sm-bg" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" onclick={(e) => e.target === e.currentTarget && (open = false)} onkeydown={(e) => e.key === 'Escape' && (open = false)}>
		<div class="sm-card">
			<div class="sm-ic {tone}" aria-hidden="true">
				{#if tone === 'pub'}
					<CheckCircle2 size={32} />
				{:else if tone === 'draft'}
					<FileEdit size={30} />
				{:else}
					<AlertCircle size={32} />
				{/if}
			</div>
			<h3>{title}</h3>
			<p class:many={message.includes('\n')}>{message}</p>
			<div class="sm-acts">
				{#if viewUrl}
					<a class="btn quiet" href={viewUrl} target="_blank" rel="noopener">
						<ExternalLink size={15} /> เปิดดูบนหน้าเว็บ
					</a>
				{/if}
				<button type="button" class="btn accent" bind:this={ok} onclick={() => (open = false)}>ตกลง</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.sm-bg {
		position: fixed;
		inset: 0;
		z-index: 9999;
		background: rgb(17 24 39 / 0.45);
		backdrop-filter: blur(3px);
		display: grid;
		place-items: center;
		padding: 16px;
	}
	.sm-card {
		width: min(420px, 100%);
		background: #ffffff;
		color: #111827;
		border: 1px solid #e5e7eb;
		border-radius: 16px;
		padding: 28px 24px 22px;
		text-align: center;
		box-shadow: 0 20px 50px rgb(0 0 0 / 0.22);
		display: grid;
		justify-items: center;
		gap: 10px;
	}
	.sm-ic {
		width: 60px;
		height: 60px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		margin-bottom: 4px;
	}
	.sm-ic.pub {
		background: #dcfce7;
		color: #166534;
	}
	.sm-ic.draft {
		background: #f3f4f6;
		color: #374151;
	}
	.sm-ic.err {
		background: #fef2f2;
		color: #991b1b;
	}
	h3 {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 700;
		color: #111827;
	}
	p {
		margin: 0;
		font-size: 0.95rem;
		color: #4b5563;
		line-height: 1.55;
	}
	p {
		white-space: pre-line;
	}
	.many {
		width: 100%;
		text-align: left;
	}
	.sm-acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin-top: 8px;
		width: 100%;
	}
</style>
