// Aurora type (Karan, Dec 31): Manrope carries structure and UI, Hedvig Letters Serif (one weight, 400)
// carries money figures and spoken words, Overused Grotesk carries the small caps labels.
import '@fontsource/hedvig-letters-serif/400.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
// Overused Grotesk (by Bao Nguyen/RandomMaerks,
// SIL OFL 1.1, licence in public/fonts/LICENSES.txt) carries the small caps labels; the file is the variable font
// cut to weights 400 to 500 and Latin characters (19 KB), and vite.config.mjs preloads it.
const overused = Object.values(import.meta.glob<string>('./fonts/OverusedGrotesk-latin.woff2', { eager: true, query: '?url', import: 'default' }))[0];
if (overused && typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
  const face = new FontFace('Overused Grotesk', `url(${overused}) format("woff2")`, { weight: '400 500', display: 'swap' });
  document.fonts.add(face);
  face.load().catch(() => undefined);
}
