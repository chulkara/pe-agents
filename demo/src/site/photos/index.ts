// Photographs for the public site, graded into the Kalling palette (midnight violet shadows, seashell highlights)
// by a gradient map, so every picture reads as one family. Sources and licences: CREDITS.md in this folder.
import rooftop900 from './rooftop-900.webp';import rooftop1600 from './rooftop-1600.webp';import rooftop2400 from './rooftop-2400.webp';
import meeting900 from './meeting-900.webp';import meeting1600 from './meeting-1600.webp';import meeting2400 from './meeting-2400.webp';
import condensers900 from './condensers-900.webp';import condensers1600 from './condensers-1600.webp';import condensers2400 from './condensers-2400.webp';

import showcase1200 from './showcase-portal-1200.webp';import showcase1920 from './showcase-portal-1920.webp';

export type Photo={src:string;srcSet:string};
const set=(pairs:[string,number][]):Photo=>({src:pairs[pairs.length-1][0],srcSet:pairs.map(([u,w])=>`${u} ${w}w`).join(', ')});

export const photos={
  rooftop:set([[rooftop900,900],[rooftop1600,1600],[rooftop2400,2400]]),
  meeting:set([[meeting900,900],[meeting1600,1600],[meeting2400,2400]]),
  showcase:set([[showcase1200,1200],[showcase1920,1920]]),
  condensers:set([[condensers900,900],[condensers1600,1600],[condensers2400,2400]]),
};
