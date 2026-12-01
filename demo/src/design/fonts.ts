import '@fontsource-variable/manrope/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/forum/400.css';

// Clash Grotesk (wordmark, headlines, card titles) is free for Kalling's own site and app under the Fontshare
// licence, which also forbids sharing the font file publicly, so it is not committed to this public repository.
// Locally, put ClashGrotesk-Regular.woff2 and ClashGrotesk-Medium.woff2 (from the Fontshare download, unchanged)
// in src/design/fonts/private/; git ignores that folder. The deploy job writes them there from the
// CLASH_GROTESK_REGULAR_WOFF2_B64 and CLASH_GROTESK_WOFF2_B64 secrets. Regular (400) sets the public site's large
// headlines, lighter as on Mollie and Sana; Medium (500) sets page headings and card titles. The 520 wordmark is
// outlined in the logo SVG, so no other weight is drawn. Each file is about 20 KB, and its encoded form fits
// GitHub's 48 KB secret limit (the 47 KB variable file does not).
// Without a file, that weight falls back to the other one, or to Manrope, and nothing breaks.
// vite.config.mjs preloads the built files so headlines do not jump when they arrive.
const files = import.meta.glob<string>('./fonts/private/ClashGrotesk-{Regular,Medium}.woff2', { eager: true, query: '?url', import: 'default' });
if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
  for (const [path, url] of Object.entries(files)) {
    const face = new FontFace('Clash Grotesk', `url(${url}) format("woff2")`, { weight: path.includes('Regular') ? '400' : '500', display: 'swap' });
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
}
