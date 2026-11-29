import '@fontsource-variable/manrope/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/forum/400.css';

// Clash Display (headlines) is free for Kalling's own site and app, but its licence forbids sharing
// the font file publicly, so it is not committed to this public repository. Locally, put
// ClashDisplay-Variable.woff2 in src/design/fonts/private/ (git ignores that folder); CI writes it
// there from the CLASH_DISPLAY_WOFF2_B64 secret. Without the file, headlines fall back to Manrope
// and nothing is requested, so no screen breaks.
const files = import.meta.glob<string>('./fonts/private/ClashDisplay-Variable.woff2', { eager: true, query: '?url', import: 'default' });
const clash = Object.values(files)[0];
if (clash && typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
  const face = new FontFace('Clash Display', `url(${clash}) format("woff2")`, { weight: '200 700', display: 'swap' });
  document.fonts.add(face);
  face.load().catch(() => undefined);
}
