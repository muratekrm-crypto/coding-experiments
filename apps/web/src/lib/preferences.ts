/*
 * Cookie names and the theme boot script. Kept free of 'use client' so the server
 * root layout can import them.
 */

export const LOCALE_COOKIE = 'nexus_locale';
export const THEME_COOKIE = 'nexus_theme';
export const LAST_ORG_KEY = 'nexus:last-org';

/** Runs before first paint (inline, nonce-protected) to set data-theme without a flash. */
export const THEME_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark|system)/);var p=m?m[1]:'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){}})();`;
