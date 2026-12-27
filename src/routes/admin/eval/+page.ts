import { error } from '@sveltejs/kit';
import { AI_EVAL } from '#lib/features.ts';

export const load = () => {
	if (!AI_EVAL) error(404);
};
