// Plain module (no "use client"): the server layout inlines this script.
/**
 * Runs in <head> before paint and sets <html data-intro>:
 * run   = a fresh load: the full cold open (about 3 s, any input skips it)
 * skip  = deep link: short reveal, no blocking
 * still = prefers-reduced-motion: everything in place, no motion
 *
 * Scroll restoration is manual: the browser would restore before the
 * pinned hero adds its spacer, leaving Lenis and the pins out of step.
 * For the same reason a deep link's hash is set aside (data-hash) so the
 * browser does not jump early; SmoothScroll scrolls there once laid out.
 */
export const introBootScript = `(function(){var d=document.documentElement;d.classList.add('js');try{if('scrollRestoration' in history)history.scrollRestoration='manual';var r=window.matchMedia('(prefers-reduced-motion: reduce)').matches;var h=location.hash;var deep=!!h&&h!=='#top';if(deep){d.dataset.hash=h.slice(1);history.replaceState(history.state,'',location.pathname+location.search);}d.dataset.intro=r?'still':(deep?'skip':'run');}catch(e){d.dataset.intro='skip';}})();`;
