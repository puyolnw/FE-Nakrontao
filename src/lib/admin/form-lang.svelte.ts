export type FormLang = 'th' | 'zh' | 'en';

/** Phones show one language of a form at a time; the switch in the top bar sets it for every field. */
export const formLang = $state<{ code: FormLang }>({ code: 'th' });
