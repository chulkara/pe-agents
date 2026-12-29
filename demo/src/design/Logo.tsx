import wordmark from './brand/kalling-wordmark.svg?raw';

// The Kalling logo: the approved North Star emblem beside the wordmark "Kalling", outlined from Overused Grotesk (retired Dec 29; the paths stay in the SVG) at weight
// 520 with -0.025em tracking and outlined, so it never depends on a font loading. The emblem's ring centre sits on
// the centre of the capital height, its size and gap follow the approved logo kit, and its path is the kit's,
// unchanged. One file, ./brand/kalling-wordmark.svg; the emblem alone is ./brand/kalling-mark.svg; the browser tab
// icon is a separate copy of the emblem in public/favicon.svg, coloured midnight violet. To change the logo, replace
// all three files (keep fill="currentColor" in the two brand files) and every screen and the browser tab update. Colour comes from the
// surrounding text colour, so the same logo works on seashell, black, midnight violet or blue.
const svg = wordmark
  .replace(/<title>[\s\S]*?<\/title>/, '')
  .replace(/\s(role|aria-label)="[^"]*"/g, '')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

// Pass label="" where the logo sits inside a link or heading that already names Kalling.
export function Logo({ className, label = 'Kalling' }: { className?: string; label?: string }) {
  const cls = 'k-logo' + (className ? ' ' + className : '');
  return label
    ? <span className={cls} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
    : <span className={cls} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
