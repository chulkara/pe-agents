import '@fontsource-variable/manrope/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/forum/400.css';

// Clash Grotesk (wordmark, headlines, card titles) is free for Kalling's own site and app under the Fontshare
// licence, which also forbids sharing the font file publicly, so it is not committed to this public repository.
// Locally, put ClashGrotesk-Variable.woff2 (from the Fontshare download, unchanged) in src/design/fonts/private/;
// git ignores that folder. The deploy job writes it there from the CLASH_GROTESK_WOFF2_B64 secret. It is the
// variable file (weights 200 to 700), so the 500 headlines and the 520 wordmark weight are real, not synthesised.
// Without the file, headlines fall back to Manrope and nothing is requested, so no screen breaks.
// vite.config.ts preloads the built file so headlines do not jump when it arrives.
const files = import.meta.glob<string>('./fonts/private/ClashGrotesk-Variable.woff2', { eager: true, query: '?url', import: 'default' });
const grotesk = Object.values(files)[0];
if (grotesk && typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
  const face = new FontFace('Clash Grotesk', `url(${grotesk}) format("woff2")`, { weight: '200 700', display: 'swap' });
  document.fonts.add(face);
  face.load().catch(() => undefined);
}
