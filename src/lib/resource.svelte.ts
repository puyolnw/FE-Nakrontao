import { api, ApiError } from './api';
import { previewing } from './draft.svelte.ts';

/** Loads JSON once per URL change and exposes loading/error state for templates. */
export function resource<T>(url: () => string | null) {
	let turn = $state(0);
	const state = $state<{ data: T | null; error: string | null; code: number; loading: boolean; reload: () => void }>({
		data: null,
		error: null,
		code: 500,
		loading: true,
		reload: () => turn++
	});
	$effect(() => {
		void turn;
		const u = url();
		if (!u) {
			state.loading = false;
			return;
		}
		let cancelled = false;
		state.loading = true;
		state.error = null;
		api
			.get<T>(u)
			.then((d) => {
				if (!cancelled) state.data = d;
			})
			.catch((e: Error) => {
				if (cancelled) return;
				state.data = null; // never leave the previous answer standing next to an error
				state.code = e instanceof ApiError ? e.status : 500;
				state.error = e.message;
			})
			.finally(() => {
				if (!cancelled) state.loading = false;
			});
		return () => {
			cancelled = true;
		};
	});
	// In the editor's preview frame, show each keystroke.
	$effect(() => {
		if (!previewing) return;
		const again = () => turn++;
		window.addEventListener('snt:draft', again);
		return () => window.removeEventListener('snt:draft', again);
	});
	// After signing in again, lists that failed with 401 fill themselves.
	$effect(() => {
		const again = () => state.error && turn++;
		window.addEventListener('snt:signed-in', again);
		return () => window.removeEventListener('snt:signed-in', again);
	});
	return state;
}
