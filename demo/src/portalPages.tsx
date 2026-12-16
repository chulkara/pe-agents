// The owner dashboard's pages, menu and text size (Dec 15, redesigned for older owners). The page lives in this tab's
// session and the text size on this device, never in the address: the address's hash selects the app.
import {useState} from 'react';
import {Home,Building2,FileText,Users,MessageSquare} from 'lucide-react';

export type PortalPage='home'|'business'|'documents'|'buyers'|'messages';
export const portalPages:{id:PortalPage;label:string;short:string;title:string}[]=[
  {id:'home',label:'Home',short:'Home',title:'Home'},
  {id:'business',label:'Your business',short:'Business',title:'Your business'},
  {id:'documents',label:'Documents',short:'Documents',title:'Documents'},
  {id:'buyers',label:'Buyers and offers',short:'Buyers',title:'Buyers and offers'},
  {id:'messages',label:'Messages',short:'Messages',title:'Messages'},
];
const icons={home:Home,business:Building2,documents:FileText,buyers:Users,messages:MessageSquare};

/** Which page holds a section or request that a button points to. */
export function pageFor(target:string):PortalPage{
  if(target.startsWith('req-')||['portal-requests','portal-documents','portal-letter','portal-dataroom','portal-opened','portal-helpers','portal-pros'].includes(target))return 'documents';
  if(['portal-sale-ready','portal-teaser','portal-memo','portal-about'].includes(target))return 'business';
  if(['portal-buyers','portal-offers','portal-offer-deadline','portal-closing'].includes(target))return 'buyers';
  if(target==='portal-messages')return 'messages';
  return 'home';
}

export const textSizes=[{zoom:1,label:'Standard'},{zoom:1.15,label:'Larger'},{zoom:1.3,label:'Largest'}] as const;
const SIZE_KEY='kalling-portal-text-size-v1';
/** `remember` is false in the sample, which keeps everything in memory: nothing is read from or saved to the browser. */
export function useTextSize(remember=true){
  const [i,setI]=useState(()=>{if(!remember)return 0;try{const v=Number(localStorage.getItem(SIZE_KEY));return v>=0&&v<textSizes.length?v:0;}catch{return 0;}});
  // Saved only when the owner picks a size, so opening the portal stores nothing.
  const set=(v:number)=>{setI(v);if(!remember)return;try{if(v)localStorage.setItem(SIZE_KEY,String(v));else localStorage.removeItem(SIZE_KEY);}catch{/* private mode: size lasts this visit */}};
  return [i,set] as const;
}
export function usePortalPage(portalId:string,allowed:PortalPage[],remember=true){
  const key='kalling-portal-page-v1:'+portalId;
  const read=():PortalPage=>{if(!remember)return 'home';try{const v=sessionStorage.getItem(key) as PortalPage|null;return v&&portalPages.some(p=>p.id===v)?v:'home';}catch{return 'home';}};
  // The page is remembered per portal, so it is read again once the portal is known (it loads after the first render).
  const [state,setState]=useState<{key:string;page:PortalPage}>(()=>({key,page:read()}));
  const page=state.key===key?state.page:read();
  const setPage=(p:PortalPage)=>{setState({key,page:p});if(!remember)return;try{if(portalId)sessionStorage.setItem(key,p);}catch{/* this visit only */}};
  return [allowed.includes(page)?page:'home',setPage] as const;
}

export function TextSizeControl({size,setSize}:{size:number;setSize:(i:number)=>void}){
  return <div className="pp-size" role="group" aria-label="Text size">
    <span className="pp-size-label">Text size</span>
    {textSizes.map((s,i)=><button key={s.label} type="button" className={'pp-size-btn s'+i} aria-pressed={size===i} aria-label={s.label+' text'} title={s.label} onClick={()=>setSize(i)}>A</button>)}
  </div>;
}

/** `preview` is the advisor's view of an owner's portal: a compact row that stays visible at every width and never
 *  fixes itself to the screen, since it sits inside the advisor's own page. */
export function PortalMenu({page,pages,setPage,badges,where}:{page:PortalPage;pages:PortalPage[];setPage:(p:PortalPage)=>void;badges:Partial<Record<PortalPage,number>>;where:'top'|'bottom'|'preview'}){
  const wide=where==='top';
  return <nav className={'pp-menu pp-menu-'+where} aria-label="Your pages">
    {portalPages.filter(p=>pages.includes(p.id)).map(p=>{const Icon=icons[p.id],n=badges[p.id]||0;
      return <button key={p.id} type="button" className={'pp-tab'+(page===p.id?' on':'')} aria-current={page===p.id?'page':undefined} aria-label={(wide?p.label:p.short)+(n?', '+n+' waiting':'')} onClick={()=>{setPage(p.id);if(where!=='preview')window.scrollTo({top:0});}}>
        <span className="pp-tab-icon"><Icon size={where==='bottom'?24:20} aria-hidden="true"/>{n>0&&!wide&&<em aria-hidden="true">{n}</em>}</span>
        <span className="pp-tab-label">{wide?p.label:p.short}</span>{n>0&&wide&&<em className="pp-count" aria-hidden="true">{n}</em>}</button>;})}
  </nav>;
}
