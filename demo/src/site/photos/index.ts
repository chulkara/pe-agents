// Photographs for the public site, graded into the Kalling palette (midnight violet shadows, seashell highlights)
// by a gradient map, so every picture reads as one family. Sources and licences: CREDITS.md in this folder.
import rooftop900 from './rooftop-900.webp';import rooftop1536 from './rooftop-1536.webp';
import meeting900 from './meeting-900.webp';import meeting1600 from './meeting-1600.webp';import meeting2400 from './meeting-2400.webp';
import condensers900 from './condensers-900.webp';import condensers1600 from './condensers-1600.webp';import condensers2400 from './condensers-2400.webp';

import horizon900 from './horizon-900.webp';import horizon1600 from './horizon-1600.webp';import horizon2400 from './horizon-2400.webp';
import office900 from './office-900.webp';import office1600 from './office-1600.webp';import office2400 from './office-2400.webp';
import street900 from './street-900.webp';import street1400 from './street-1400.webp';
import cafe900 from './cafe-900.webp';import cafe1600 from './cafe-1600.webp';import cafe2400 from './cafe-2400.webp';
import van900 from './van-900.webp';import van1600 from './van-1600.webp';import van2400 from './van-2400.webp';
import crowd700 from './crowd-700.webp';import crowd1092 from './crowd-1092.webp';
import whiteboard900 from './whiteboard-900.webp';import whiteboard1599 from './whiteboard-1599.webp';
import showcase1200 from './showcase-portal-1200.webp';import showcase1920 from './showcase-portal-1920.webp';

export type Photo={src:string;srcSet:string};
const set=(pairs:[string,number][]):Photo=>({src:pairs[pairs.length-1][0],srcSet:pairs.map(([u,w])=>`${u} ${w}w`).join(', ')});

export const photos={
  rooftop:set([[rooftop900,900],[rooftop1536,1536]]),
  meeting:set([[meeting900,900],[meeting1600,1600],[meeting2400,2400]]),
  showcase:set([[showcase1200,1200],[showcase1920,1920]]),
  horizon:set([[horizon900,900],[horizon1600,1600],[horizon2400,2400]]),
  office:set([[office900,900],[office1600,1600],[office2400,2400]]),
  street:set([[street900,900],[street1400,1400]]),
  condensers:set([[condensers900,900],[condensers1600,1600],[condensers2400,2400]]),
  crowd:set([[crowd700,700],[crowd1092,1092]]),
  cafe:set([[cafe900,900],[cafe1600,1600],[cafe2400,2400]]),
  van:set([[van900,900],[van1600,1600],[van2400,2400]]),
  whiteboard:set([[whiteboard900,900],[whiteboard1599,1599]]),
};
