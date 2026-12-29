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
// The aurora set (Karan, Dec 29): photographs from the approved design canvas, for the marketplace grid,
// the customers page and How Kalling works.
import rooftopRed900 from './rooftop-red-900.webp';import rooftopRed1600 from './rooftop-red-1600.webp';
import unitsRow900 from './units-row-900.webp';import unitsRow1600 from './units-row-1600.webp';
import wallDoor900 from './wall-door-900.webp';import wallDoor1600 from './wall-door-1600.webp';
import acSign900 from './ac-sign-900.webp';import acSign1400 from './ac-sign-1400.webp';
import acWarm900 from './ac-warm-900.webp';import acWarm1600 from './ac-warm-1600.webp';
import towers900 from './towers-900.webp';import towers1600 from './towers-1600.webp';
import teamWhiteboard900 from './team-whiteboard-900.webp';import teamWhiteboard1600 from './team-whiteboard-1600.webp';
import teamTop900 from './team-top-900.webp';import teamTop1600 from './team-top-1600.webp';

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
  rooftopRed:set([[rooftopRed900,900],[rooftopRed1600,1600]]),
  unitsRow:set([[unitsRow900,900],[unitsRow1600,1600]]),
  wallDoor:set([[wallDoor900,900],[wallDoor1600,1600]]),
  acSign:set([[acSign900,900],[acSign1400,1400]]),
  acWarm:set([[acWarm900,900],[acWarm1600,1600]]),
  towers:set([[towers900,900],[towers1600,1600]]),
  teamWhiteboard:set([[teamWhiteboard900,900],[teamWhiteboard1600,1600]]),
  teamTop:set([[teamTop900,900],[teamTop1600,1600]]),
  whiteboard:set([[whiteboard900,900],[whiteboard1599,1599]]),
};
