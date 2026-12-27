import { api } from './api';
import type { SiteSettings } from './types';
import { safeUrl } from './util';

export const site = $state<{ value: SiteSettings; loaded: boolean }>({ value: {}, loaded: false });

/** The logo set in the back office, else the one shipped with the site. */
export const logo = () => safeUrl(site.value.site?.logo_url) || '/icon.svg';

export async function loadSettings() {
	try {
		site.value = await api.get<SiteSettings>('/api/v1/settings');
	} catch {
		site.value = {};
	} finally {
		site.loaded = true;
	}
}
