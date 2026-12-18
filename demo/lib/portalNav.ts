// The owner dashboard's page routing and remembered settings, kept apart from React so they are tested on their own
// (Codex review of #107). The page lives in this tab's session and the text size on this device, never in the address.
export type PortalPage='home'|'business'|'documents'|'buyers'|'messages';
export const PAGE_IDS:PortalPage[]=['home','business','documents','buyers','messages'];
export const TEXT_SIZE_COUNT=3;
export const SIZE_KEY='kalling-portal-text-size-v1';
export const pageKey=(portalId:string)=>'kalling-portal-page-v1:'+portalId;
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;

/** Which page holds a section or request that a button points to. */
export function pageFor(target:string):PortalPage{
  if(target.startsWith('req-')||['portal-requests','portal-documents','portal-letter','portal-dataroom','portal-opened','portal-helpers','portal-pros'].includes(target))return 'documents';
  if(['portal-sale-ready','portal-teaser','portal-memo','portal-about'].includes(target))return 'business';
  if(['portal-buyers','portal-offers','portal-offer-deadline','portal-closing'].includes(target))return 'buyers';
  if(target==='portal-messages')return 'messages';
  return 'home';
}
/** A page the owner may not see yet (before signing, say) is shown as Home, whatever was remembered. */
export const allowedPage=(page:PortalPage,allowed:PortalPage[])=>allowed.includes(page)?page:'home';
/** The remembered page for a portal: Home when nothing, something unknown, or storage refuses (private mode). */
export function readPage(store:Store|null,portalId:string):PortalPage{
  if(!store)return 'home';
  try{const v=store.getItem(pageKey(portalId)) as PortalPage|null;return v&&PAGE_IDS.includes(v)?v:'home';}catch{return 'home';}
}
/** Remembered only once the portal is known; a refusing store keeps the page for this visit. */
export function savePage(store:Store|null,portalId:string,page:PortalPage){
  if(!store||!portalId)return;try{store.setItem(pageKey(portalId),page);}catch{/* this visit only */}
}
/** The remembered text size: Standard (0) when nothing, out of range, or storage refuses. */
export function readTextSize(store:Store|null):number{
  if(!store)return 0;
  try{const raw=store.getItem(SIZE_KEY),v=Number(raw);return raw!==null&&Number.isInteger(v)&&v>=0&&v<TEXT_SIZE_COUNT?v:0;}catch{return 0;}
}
/** Saved only when the owner picks a size; Standard removes the saved value, so the default stores nothing. */
export function saveTextSize(store:Store|null,v:number){
  if(!store)return;try{if(v)store.setItem(SIZE_KEY,String(v));else store.removeItem(SIZE_KEY);}catch{/* private mode: this visit only */}
}
