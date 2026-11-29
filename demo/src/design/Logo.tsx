import wordmark from './brand/kalling-wordmark.svg?raw';

// The Kalling logo, the round mark and the wordmark together. It lives in one file, ./brand/kalling-wordmark.svg
// (the mark alone is ./brand/kalling-mark.svg, also used for the favicon): to change the logo,
// replace that file (keep fill="currentColor") and every screen updates. Colour comes from the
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
