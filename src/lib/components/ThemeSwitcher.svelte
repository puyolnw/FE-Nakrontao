<script lang="ts">
	import Palette from '@lucide/svelte/icons/palette';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import { SLOTS } from '#lib/custom-theme.ts';
	import { themeWord as w } from '#lib/theme-words.ts';
	import { CUSTOM_ID, THEMES, activeTheme, setCustom, setCustomColor, setTheme, stepTheme, themeState } from '#lib/themes.svelte.ts';

	import { chat } from '#lib/chat.svelte.ts';

	let open = $state(false);
	let slot = $state<0 | 1 | 2>(0);
	const onCustom = $derived(themeState.current === CUSTOM_ID);
	const picked = $derived(themeState.custom[slot]);
	/** Typing "#c82" or "c8202c" both work; anything else is put back. */
	function typeHex(e: Event & { currentTarget: HTMLInputElement }) {
		let v = e.currentTarget.value.trim().replace(/^#/, '').toLowerCase();
		if (/^[0-9a-f]{3}$/.test(v)) v = [...v].map((c) => c + c).join('');
		if (/^[0-9a-f]{6}$/.test(v)) setCustomColor(slot, '#' + v);
		e.currentTarget.value = themeState.custom[slot];
	}
	const current = $derived(activeTheme());
	const briefThemes = THEMES.filter((t) => t.group === 'brief');
	const bestThemes = THEMES.filter((t) => t.group === 'best');
	const pad = (n: number) => String(n).padStart(2, '0');

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			open = false;
			return;
		}
		const target = e.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
		) {
			return;
		}
		if (e.key === '[') {
			e.preventDefault();
			stepTheme(-1);
		} else if (e.key === ']') {
			e.preventDefault();
			stepTheme(1);
		}
	}

	$effect(() => {
		window.addEventListener('keydown', onKeydown);
		return () => window.removeEventListener('keydown', onKeydown);
	});
</script>

<div class="ts-root" class:chatting={chat.open}>
	{#if open}
		<div class="ts-panel" role="dialog" aria-label={w('พรีวิวธีมสี')}>
			<div class="ts-head">
				<div class="ts-title-wrap">
					<span class="ts-badge">{onCustom ? w('กำหนดเอง') : `${w('ธีม')} ${pad(current.num)}/${THEMES.length}`}</span>
					<strong>{w('พรีวิวธีมสี')} ({THEMES.length})</strong>
				</div>
				<button type="button" class="ts-close" aria-label={w('ปิดหน้าต่างเลือกธีม')} onclick={() => (open = false)}>
					<X size={18} />
				</button>
			</div>

			<div class="ts-body">
				<p class="ts-group-label">{w('เลือกสีเอง')}</p>
				<div class="ts-custom" class:active={onCustom}>
					<div class="ts-slots" role="group" aria-label={w('สีที่จะเปลี่ยน')}>
						{#each SLOTS as s, i (s.label)}
							<button type="button" aria-pressed={slot === i} class:on={slot === i} onclick={() => (slot = i as 0 | 1 | 2)}>
								<i style:background={themeState.custom[i]}></i>
								<strong>{w(s.label)}</strong>
							</button>
						{/each}
					</div>
					<p class="ts-hint">{w(SLOTS[slot].hint)}</p>
					<div class="ts-suggest">
						{#each SLOTS[slot].suggest as [hex, name] (hex)}
							<button type="button" title={w(name)} aria-label={w(name)} aria-pressed={onCustom && picked === hex} style:background={hex} onclick={() => setCustomColor(slot, hex)}></button>
						{/each}
					</div>
					<div class="ts-free">
						<label class="ts-any">
							<input type="color" value={picked} oninput={(e) => setCustomColor(slot, e.currentTarget.value)} />
							<span>{w('เลือกสีอื่น')}</span>
						</label>
						<input class="ts-hex" type="text" value={picked} maxlength="7" spellcheck="false" autocomplete="off" aria-label={w('รหัสสี')} onchange={typeHex} />
					</div>
					<div class="ts-acts">
						{#if !onCustom}
							<button type="button" onclick={() => setCustom([...themeState.custom])}>{w('ใช้สีชุดนี้')}</button>
							<button type="button" onclick={() => setCustom([...current.swatches])}>{w('เริ่มจากธีมปัจจุบัน')}</button>
						{:else}
							<span>{w('กำลังใช้อยู่ ตัวอักษรปรับให้อ่านชัดเอง')}</span>
						{/if}
					</div>
				</div>
				<p class="ts-group-label">{w('แดง ทอง ดำ ตามที่ชุมชนเลือก')} (1–{briefThemes.length})</p>
				<div class="ts-list">
					{#each briefThemes as item (item.id)}
						<button
							type="button"
							class="ts-item"
							class:active={themeState.current === item.id}
							onclick={() => setTheme(item.id)}
						>
							<span class="ts-num">{pad(item.num)}</span>
							<span class="ts-swatches" aria-hidden="true">
								{#each item.swatches as hex, idx (idx)}
									<i style:background={hex}></i>
								{/each}
							</span>
							<span class="ts-meta">
								<span class="ts-name-row">
									<strong>{w(item.name)}</strong>
									<span class="ts-mode">{item.mode === 'light' ? w('สว่าง') : w('มืด')}</span>
								</span>
								<small>{w(item.desc)}</small>
							</span>
							{#if themeState.current === item.id}
								<span class="ts-check" aria-hidden="true"><Check size={16} /></span>
							{/if}
						</button>
					{/each}
				</div>

				<p class="ts-group-label">{w('โทนสีแนะนำอื่น')} ({briefThemes.length + 1}–{THEMES.length})</p>
				<div class="ts-list">
					{#each bestThemes as item (item.id)}
						<button
							type="button"
							class="ts-item"
							class:active={themeState.current === item.id}
							onclick={() => setTheme(item.id)}
						>
							<span class="ts-num">{pad(item.num)}</span>
							<span class="ts-swatches" aria-hidden="true">
								{#each item.swatches as hex, idx (idx)}
									<i style:background={hex}></i>
								{/each}
							</span>
							<span class="ts-meta">
								<span class="ts-name-row">
									<strong>{w(item.name)}</strong>
									<span class="ts-mode">{item.mode === 'light' ? w('สว่าง') : w('มืด')}</span>
								</span>
								<small>{w(item.desc)}</small>
							</span>
							{#if themeState.current === item.id}
								<span class="ts-check" aria-hidden="true"><Check size={16} /></span>
							{/if}
						</button>
					{/each}
				</div>
			</div>

			<div class="ts-foot">
				<span><kbd>[</kbd> <kbd>]</kbd> {w('สลับทีละธีม')}</span>
			</div>
		</div>
	{/if}

	<div class="ts-bar" role="region" aria-label={w('พรีวิวธีมสี')}>
		<button type="button" class="ts-step" aria-label={w('ธีมก่อนหน้า')} title={`${w('ธีมก่อนหน้า')} ([)`} onclick={() => stepTheme(-1)}>
			<ChevronLeft size={18} />
		</button>
		<button
			type="button"
			class="ts-toggle"
			aria-expanded={open}
			onclick={() => (open = !open)}
			title={w('พรีวิวธีมสี')}
		>
			<Palette size={17} />
			<span class="ts-swatches sm" aria-hidden="true">
				{#each current.swatches as hex, idx (idx)}
					<i style:background={hex}></i>
				{/each}
			</span>
			<span class="ts-label-full">{onCustom ? w(current.name) : `${w('ธีม')} ${pad(current.num)}/${THEMES.length} · ${w(current.name)}`}</span>
			<span class="ts-label-short">{onCustom ? w('ของฉัน') : `${pad(current.num)}/${THEMES.length}`}</span>
		</button>
		<button type="button" class="ts-step" aria-label={w('ธีมถัดไป')} title={`${w('ธีมถัดไป')} (])`} onclick={() => stepTheme(1)}>
			<ChevronRight size={18} />
		</button>
	</div>
</div>

<style>
	.ts-root {
		position: fixed;
		left: 20px;
		bottom: calc(24px + env(safe-area-inset-bottom));
		z-index: 1003;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		font-family: var(--font-body);
	}

	/* The chat window covers a phone screen; the bar would sit on its suggestions. */
	@media (max-width: 699px) {
		.chatting {
			display: none;
		}
	}

	:global(.menu-open) .ts-bar {
		display: none;
	}
	.ts-bar {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 4px;
		border-radius: 999px;
		background: rgb(18 10 12 / 0.92);
		color: #fbf6ee;
		border: 1px solid rgb(233 190 98 / 0.45);
		box-shadow:
			0 12px 34px rgb(0 0 0 / 0.48),
			0 0 0 1px rgb(0 0 0 / 0.25);
		background: rgba(24, 10, 12, 0.94);
	}

	.ts-step {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 0;
		border-radius: 50%;
		background: transparent;
		color: #f6d88b;
		cursor: pointer;
		transition: background-color 180ms ease, transform 150ms ease;
	}
	.ts-step:hover {
		background: rgb(233 190 98 / 0.18);
	}
	.ts-step:active {
		transform: scale(0.94);
	}

	.ts-toggle {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		padding: 0 10px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: #fbf6ee;
		font: 600 13px/1 var(--font-body);
		cursor: pointer;
		white-space: nowrap;
		transition: background-color 180ms ease;
	}
	.ts-toggle:hover {
		background: rgb(255 255 255 / 0.08);
	}
	.ts-toggle :global(svg) {
		color: #f6d88b;
		flex: none;
	}

	.ts-label-short {
		display: none;
	}

	.ts-swatches {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		flex: none;
	}
	.ts-swatches i {
		display: block;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.45);
	}
	.ts-swatches.sm i {
		width: 10px;
		height: 10px;
	}

	.ts-panel {
		width: min(390px, calc(100vw - 28px));
		max-height: min(74dvh, 620px);
		display: flex;
		flex-direction: column;
		border-radius: 20px;
		background: rgb(19 11 13 / 0.96);
		color: #fbf6ee;
		border: 1px solid rgb(233 190 98 / 0.42);
		box-shadow:
			0 24px 70px rgb(0 0 0 / 0.65),
			0 0 0 1px rgb(0 0 0 / 0.35);
		background: rgba(24, 10, 12, 0.96);
		overflow: hidden;
		animation: ts-pop 180ms ease-out both;
	}
	@keyframes ts-pop {
		from {
			opacity: 0;
			transform: translateY(8px) scale(0.97);
		}
	}

	.ts-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 14px;
		border-bottom: 1px solid rgb(233 190 98 / 0.18);
		background: rgb(255 255 255 / 0.03);
	}
	.ts-title-wrap {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.ts-badge {
		padding: 3px 8px;
		border-radius: 999px;
		background: rgb(233 190 98 / 0.18);
		border: 1px solid rgb(233 190 98 / 0.45);
		color: #f6d88b;
		font-size: 11px;
		font-weight: 700;
	}
	.ts-close {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.15);
		background: transparent;
		color: #e9dccb;
		cursor: pointer;
	}
	.ts-close:hover {
		background: rgb(255 255 255 / 0.1);
		color: #ffffff;
	}

	.ts-body {
		overflow-y: auto;
		padding: 10px 12px 12px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.ts-group-label {
		margin: 6px 2px 2px;
		font-size: 11.5px;
		font-weight: 700;
		letter-spacing: 0.02em;
		color: #f6d88b;
	}
	.ts-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.ts-item {
		display: grid;
		grid-template-columns: auto auto 1fr auto;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 9px 10px;
		border-radius: 12px;
		border: 1px solid rgb(255 255 255 / 0.1);
		background: rgb(255 255 255 / 0.03);
		color: #fbf6ee;
		text-align: left;
		cursor: pointer;
		transition: background-color 160ms ease, border-color 160ms ease;
	}
	.ts-item:hover {
		background: rgb(233 190 98 / 0.1);
		border-color: rgb(233 190 98 / 0.4);
	}
	.ts-item.active {
		background: rgb(233 190 98 / 0.16);
		border-color: #e9be62;
	}

	.ts-custom {
		display: grid;
		gap: 10px;
		padding: 12px;
		border-radius: 14px;
		border: 1px solid rgb(255 255 255 / 0.14);
		background: rgb(255 255 255 / 0.04);
	}
	.ts-custom.active {
		border-color: #e9be62;
	}
	.ts-slots {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.ts-slots button {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 10px 4px;
		border-radius: 12px;
		border: 2px solid transparent;
		background: rgb(255 255 255 / 0.05);
		color: #fbf6ee;
		font: inherit;
		font-size: 13px;
		cursor: pointer;
	}
	.ts-slots button.on {
		border-color: #e9be62;
		background: rgb(233 190 98 / 0.16);
	}
	.ts-slots i {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		border: 2px solid rgb(255 255 255 / 0.7);
	}
	.ts-hint {
		margin: 0;
		font-size: 13px;
		color: #cbbba8;
	}
	.ts-suggest {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 8px;
	}
	.ts-suggest button {
		height: 40px;
		border-radius: 10px;
		border: 1px solid rgb(255 255 255 / 0.4);
		cursor: pointer;
	}
	.ts-suggest button[aria-pressed='true'] {
		outline: 3px solid #e9be62;
		outline-offset: 2px;
	}
	.ts-free {
		display: flex;
		gap: 8px;
	}
	.ts-any {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		padding: 0 10px;
		border-radius: 10px;
		border: 1px solid rgb(233 190 98 / 0.45);
		font-size: 14px;
		cursor: pointer;
	}
	.ts-any input {
		width: 30px;
		height: 30px;
		min-height: 0;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}
	.ts-hex {
		width: 104px;
		min-height: 44px;
		padding: 0 10px;
		border-radius: 10px;
		border: 1px solid rgb(255 255 255 / 0.25);
		background: rgb(0 0 0 / 0.3);
		color: #fbf6ee;
		font-size: 16px;
	}
	.ts-acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		font-size: 13px;
		color: #cbbba8;
	}
	.ts-acts button {
		flex: 1;
		min-height: 44px;
		border-radius: 10px;
		border: 1px solid rgb(233 190 98 / 0.45);
		background: rgb(233 190 98 / 0.14);
		color: #f6d88b;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.ts-num {
		font-size: 12px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: #f6d88b;
	}

	.ts-meta {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.ts-name-row {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.ts-name-row strong {
		font-size: 13px;
		font-weight: 600;
		color: #ffffff;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ts-mode {
		flex: none;
		padding: 1px 6px;
		border-radius: 999px;
		font-size: 10.5px;
		font-weight: 600;
		background: rgb(255 255 255 / 0.1);
		color: #e9dccb;
	}
	.ts-meta small {
		font-size: 11.5px;
		line-height: 1.35;
		color: #cbbba8;
	}

	.ts-check {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: #e9be62;
		color: #120406;
	}

	.ts-foot {
		padding: 8px 14px;
		border-top: 1px solid rgb(233 190 98 / 0.15);
		font-size: 11.5px;
		color: #cbbba8;
		background: rgb(0 0 0 / 0.2);
	}
	.ts-foot kbd {
		display: inline-block;
		padding: 1px 5px;
		border-radius: 4px;
		border: 1px solid rgb(233 190 98 / 0.35);
		background: rgb(255 255 255 / 0.08);
		color: #f6d88b;
		font-family: inherit;
		font-size: 11px;
	}

	@media (max-width: 1023px) {
		.ts-root {
			left: 14px;
			bottom: calc(84px + env(safe-area-inset-bottom));
		}
		.ts-label-full {
			display: none;
		}
		.ts-label-short {
			display: inline;
		}
	}
</style>
