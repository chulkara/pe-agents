// Aurora type (Karan, Dec 29): Hanken Grotesk carries structure and UI, Newsreader carries money figures and
// spoken words, Spline Sans Mono carries the small caps labels. The older families stay loaded until the
// portal reskin PR retires their last direct uses.
import '@fontsource/hanken-grotesk/400.css';
import '@fontsource/hanken-grotesk/500.css';
import '@fontsource/hanken-grotesk/600.css';
import '@fontsource/hanken-grotesk/700.css';
import '@fontsource/newsreader/400.css';
import '@fontsource/newsreader/500.css';
import '@fontsource/newsreader/400-italic.css';
import '@fontsource/spline-sans-mono/500.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/forum/400.css';

// Overused Grotesk (headlines, card titles; Karan, Dec 10, in place of Clash Grotesk) by Bao Nguyen/RandomMaerks,
// SIL Open Font License 1.1 (licence in public/fonts/LICENSES.txt), so unlike Clash it lives in the repository and every
// build has it. The file is the variable font cut to weights 400 to 500 and Latin characters (19 KB): Regular (400) sets
// the public site's large headlines, Medium (500) page headings and card titles. The 520 wordmark is outlined in the logo
// SVG. vite.config.mjs preloads the built file so headlines do not jump when it arrives.
const overused = Object.values(import.meta.glob<string>('./fonts/OverusedGrotesk-latin.woff2', { eager: true, query: '?url', import: 'default' }))[0];
if (overused && typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
  const face = new FontFace('Overused Grotesk', `url(${overused}) format("woff2")`, { weight: '400 500', display: 'swap' });
  document.fonts.add(face);
  face.load().catch(() => undefined);
}

