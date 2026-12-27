import { error } from '@sveltejs/kit';
import { SURVEY } from '#lib/features.ts';

export const load = () => {
	if (!SURVEY) error(404);
};
