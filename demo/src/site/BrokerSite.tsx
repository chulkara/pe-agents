import {pageMeta,SITE_ORIGIN} from '../../lib/siteMeta';
import {BuyerDoorPage} from './BuyerDoors';
import {RegionAreaPage} from './SellRegions';
import {PressPage} from './Press';
import {LicenseCheckPage} from './LicenseCheck';
import {PublicStories} from '../execution/PublicStories';
import {SpecialistPortal} from '../execution/SpecialistPortal';
import {ProfessionalPage} from '../pro/Professionals';
import {createContext,useContext,useEffect,useMemo,useRef,useState,type MouseEvent as ReactMouseEvent,type ReactNode} from 'react';
import './site.css';
import {initButtonRoll} from './roll';
initButtonRoll();
import {localBrokerStore,type BrokerStore} from '../../lib/brokerStore';
import {cloudBrokerStore,brokerageReady} from '../../lib/brokerCloud';
import {localDataRoomStore,cloudDataRoomStore,type DataRoomStore} from '../../lib/dataRoomStore';
import {CONFIG_KEY,DISCONNECTED_KEY,deviceConnection,clientFor} from '../../lib/cloud';
import type {SupabaseClient} from '@supabase/supabase-js';
import {UnsubscribeAlerts} from '../buyer/Alerts';
import {HomePage,SellPage} from './Pages';
import {SaleGuide} from './SaleGuide';
import {ResourcesPage} from './Resources';
import {ArticlePage} from './Article';
import {ValuePage} from './Valuation';
import {MaximizePage,PlansPage} from './Maximize';
import {ListingsPage,ListingPage,AccountPage} from './Market';
import {BuyPage} from './Buy';
import {CustomersPage} from './Customers';
import {HowItWorksPage} from './HowItWorks';
import {Logo} from '../design/Logo';
import {ValuationCorner} from './CornerTools';
import {useMenuMotion} from './motion';
import {href,parsePublicRoute,portalApp,privateHref,siteBase} from '../../lib/publicRoutes';

export {href,type Route} from '../../lib/publicRoutes';
const parse=()=>parsePublicRoute(new URL(location.href));
function navigate(url: URL){
  if(url.href===location.href)return;
  history.pushState(null,'',url);
  dispatchEvent(new PopStateEvent('popstate'));
}
export function go(path:string){navigate(new URL(href(path),location.origin));}

function followLink(e:ReactMouseEvent<HTMLDivElement>){
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const link=(e.target as Element).closest<HTMLAnchorElement>('a[href]');
  if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self')||link.getAttribute('href')?.startsWith('#'))return;
  const url=new URL(link.href);
  if(url.origin!==location.origin||siteBase(url)!==siteBase(location)||url.hash||portalApp(url))return;
  if(!link.getAttribute('href')?.startsWith('/'))return; // Only intercept app links, not assets or external links.
  e.preventDefault();
  navigate(url);
}
const BUYER_KEY='kalling-buyer-email';
export type Session={store:BrokerStore;room:DataRoomStore;buyerEmail:string;signIn:(email:string)=>void;signOut:()=>void;demo:boolean;client:SupabaseClient|null};
const Ctx=createContext<Session|null>(null);
export const useSession=()=>useContext(Ctx)!;
const getEmail=()=>{try{return localStorage.getItem(BUYER_KEY)||'';}catch{return '';}};

export default function BrokerSite(){
  const [route,setRoute]=useState(parse),[buyerEmail,setBuyer]=useState(getEmail);
  useEffect(()=>{const on=()=>{setRoute(parse());window.scrollTo({top:0});};addEventListener('popstate',on);return()=>removeEventListener('popstate',on);},[]);
  // Use the live marketplace when the cloud project has the brokerage tables; otherwise a one-browser demo.
  const [connectionError,setConnectionError]=useState('');
  const [client,setClient]=useState<SupabaseClient|null>(null),[checked,setChecked]=useState(false),[cloudEmail,setCloudEmail]=useState('');
  useEffect(()=>{let live=true;void (async()=>{try{if(localStorage.getItem('kalling-marketplace-demo-v1')==='true')return;const cfg=deviceConnection(localStorage.getItem(CONFIG_KEY),localStorage.getItem(DISCONNECTED_KEY)==='true');if(!cfg)return;const c=await clientFor(cfg);if(!(await brokerageReady(c)))throw Error('The online marketplace has not been activated.');const {data}=await c.auth.getUser();if(!live)return;setCloudEmail(data.user?.email_confirmed_at?data.user.email||'':'');c.auth.onAuthStateChange((_e,sess)=>setCloudEmail(sess?.user?.email_confirmed_at?sess.user.email||'':''));setClient(c);}catch(e){if(live)setConnectionError((e as Error).message||'The online marketplace is unavailable.');}finally{if(live)setChecked(true);}})();return()=>{live=false;};},[]);
  const email=client?cloudEmail:buyerEmail;
  const store=useMemo(()=>client?cloudBrokerStore(client,email?{kind:'buyer',email}:{kind:'public'}):localBrokerStore(email?{kind:'buyer',email}:{kind:'public'}),[client,email]);
  const room=useMemo(()=>client?cloudDataRoomStore(client):localDataRoomStore(email?{kind:'buyer',email}:{kind:'public'}),[client,email]);
  const session:Session={store,room,buyerEmail:email,demo:!client,client,signIn:e=>{try{localStorage.setItem(BUYER_KEY,e);}catch{/* private mode */}setBuyer(e);},signOut:()=>{if(client){void client.auth.signOut();return;}try{localStorage.removeItem(BUYER_KEY);}catch{/* */}setBuyer('');}};
  const [a,b]=route.parts;
  const chooseDemo=()=>{localStorage.setItem('kalling-marketplace-demo-v1','true');location.reload();};
  let page:ReactNode;
  if(!a)page=<HomePage/>;
  else if(a==='unsubscribe')page=<UnsubscribeAlerts store={store.alerts} token={route.token}/>;
  else if(a==='sell'&&b)page=<RegionAreaPage slug={b}/>;
  else if(a==='sell')page=<SellPage/>;
  else if(a==='maximize')page=<MaximizePage/>;
  else if(a==='plans')page=<PlansPage/>;
  else if(a==='guide')page=<SaleGuide/>;
  else if(a==='resources'&&b)page=<ArticlePage slug={b}/>;
  else if(a==='resources')page=<ResourcesPage key={route.query.toString()} route={route}/>;
  else if(a==='press')page=<PressPage/>;
  else if(a==='customers')page=<CustomersPage/>;
  else if(a==='how-kalling-works')page=<HowItWorksPage/>;
  else if(a==='license-check')page=<LicenseCheckPage/>;
  // A new link (new carried-over answers) starts a fresh page, so the inputs always match what it says.
  else if(a==='value')page=<ValuePage key={route.query.toString()}/>;
  else if(a==='listings'&&b)page=<ListingPage id={b}/>;
  else if(a==='listings')page=<ListingsPage key={route.query.toString()} route={route}/>;
  else if(a==='buy'&&b)page=<BuyerDoorPage slug={b}/>;
  else if(a==='buy')page=<BuyPage/>;
  else if(a==='stories')page=<PublicStories id={b}/>;
  else if(a==='deal-invite'||a==='deal-room')page=<SpecialistPortal token={route.token}/>;
  else if(a==='professional')page=<ProfessionalPage token={route.token}/>;
  else if(a==='account')page=<AccountPage route={route}/>;
  else page=<section className="ks-wrap ks-notfound"><h1>That page isn’t here.</h1><p><a href={href('/')}>Go to the home page</a> or <a href={href('/listings')}>browse listings</a>.</p></section>;
  useEffect(()=>{const m=pageMeta[route.parts.join('/')]||pageMeta[a||'']||{title:'Kalling',description:pageMeta[''].description};document.title=m.title;
    document.querySelector('meta[name=description]')?.setAttribute('content',m.description);
    let canon=document.head.querySelector('link[rel=canonical]');
    if(!canon){canon=document.createElement('link');canon.setAttribute('rel','canonical');document.head.append(canon);}
    canon.setAttribute('href',SITE_ORIGIN+(route.path==='/'?'/':route.path));},[a,route.path]);
  if(checked&&connectionError&&['account','listings','value','unsubscribe','deal-invite','deal-room','stories','professional'].includes(a))page=<section className="ks-wrap ks-page-head"><h1>Online marketplace unavailable</h1><p role="alert">{connectionError} Contact Kalling before submitting real information.</p><button className="ks-btn ks-btn-primary" onClick={chooseDemo}>Explore fictional demo</button></section>;
  // The corner tools (Karan's Dec 28 IA): one per page, bottom right. /listings keeps Your buying
  // power (Market.tsx), /maximize has the Exit Engine concierge (Maximize.tsx), and the other
  // public pages get the free-valuation popup - except the valuation page itself (the popup is
  // that page's own tool) and the token and account surfaces, which are flows, not pages.
  const valuationCorner=checked&&!['listings','maximize','value','account','unsubscribe','deal-invite','deal-room','professional'].includes(a||'');
  return <Ctx.Provider value={session}><div className="ks" onClick={followLink}>
    <a className="ks-skip" href="#ks-main" onClick={e=>{e.preventDefault();document.getElementById('ks-main')?.focus();}}>Skip to content</a>
    <Header active={a||''}/>{checked&&!client&&<div className="ks-wrap buyer-demo" role="status">{connectionError?<>{connectionError} <button className="ks-link" onClick={chooseDemo}>Explore fictional demo</button></>:<>Fictional local demo. Records stay in this browser. Do not enter real documents or contact information. <button className="ks-link" onClick={()=>{localStorage.removeItem('kalling-marketplace-demo-v1');localStorage.removeItem(DISCONNECTED_KEY);location.reload();}}>Check online marketplace</button></>}</div>}
    <main id="ks-main" tabIndex={-1}>{checked?page:<section className="ks-wrap ks-page-head"><p role="status">Checking the marketplace connection…</p></section>}{valuationCorner&&<ValuationCorner key={a||'home'}/>}</main>
    <Footer/>
  </div></Ctx.Provider>;
}

// The main navigation, after the aurora canvas (Karan, Dec 29): Owners and Buyers menus on the left,
// the wordmark in the centre, Marketplace and Resources as plain links, sign in and the primary action right.
const navGroups:{key:string;label:string;pages:string[];items:[string,string,string][]}[]=[
  {key:'owners',label:'Owners',pages:['sell','guide','license-check','value','maximize','how-kalling-works'],items:[['/sell','Sell your business','Five steps, what to gather and how your name stays private'],['/maximize','Maximize your valuation','Raise the number before you sell: posts, search, branding and your website'],['/how-kalling-works','How Kalling works','Agents do the work; a person says yes at every step'],['/guide','Guide to selling in NJ and NY','Licenses, state filings and financing, with sources'],['/license-check','License check','Who holds the license after you sell, in four questions'],['/resources','Owner resources','Every guide and tool for owners'],['/value','Free valuation','An estimate in about two minutes, every adjustment shown'],['/sample','A sample owner portal','Tap through a fictional sale, as an owner sees it']]},
  {key:'buyers',label:'Buyers',pages:['buy','account','plans'],items:[['/buy','Buy an HVAC business','Profiles, confidentiality agreements and approval'],['/how-kalling-works','How Kalling works','The five steps of a sale, from estimate to a prepared close'],['/listings','The marketplace','Anonymous HVAC listings in New Jersey and New York'],['/plans','Plans','Free to look, or Plus for the whole marketplace and requesting information'],['/resources','Buyer resources','Every guide and tool for buyers']]},
];
const itemHref=(to:string)=>to.startsWith('#')?privateHref(to):href(to);
// Sign in serves both sides: owners go to their private sale portal (#owner), buyers to their account.
const signInGroup=(buyerEmail:string|null|undefined):typeof navGroups[number]=>({key:'signin',label:buyerEmail?'Your account':'Sign in',pages:['account'],items:[
  ['#owner','Owners','Your private sale portal: buyers, records and your next step'],
  ['/account',buyerEmail?'Your buyer account':'Buyers','Saved listings, confidentiality agreements and documents']]});

function NavGroup({g,active,open,setOpen,pill=false}:{g:typeof navGroups[number];active:string;open:boolean;setOpen:(k:string|null)=>void;pill?:boolean}){
  const box=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null);
  // The panel opens and closes with a quick fade and slide (PR 5 of 5); it stays in the DOM for the
  // ~150ms close so the fade can finish. Reduced motion skips both and the panel simply appears.
  const shown=useMenuMotion(open,panel);
  useEffect(()=>{if(!open)return;const off=(e:MouseEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(null);};
    const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(null);box.current?.querySelector('button')?.focus();}};
    document.addEventListener('mousedown',off);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('mousedown',off);document.removeEventListener('keydown',esc);};},[open,setOpen]);
  return <div className="ks-navgroup" ref={box} onBlur={e=>{if(!box.current?.contains(e.relatedTarget as Node))setOpen(null);}}>
    <button type="button" className={pill?'ks-pill ks-pill-line ks-navbtn-pill':'ks-navbtn'+(g.pages.includes(active)?' current':'')} aria-expanded={open} aria-controls={'ks-nav-'+g.key} onClick={()=>setOpen(open?null:g.key)}>{g.label}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg></button>
    <div id={'ks-nav-'+g.key} ref={panel} className={'ks-navpanel'+(pill?' ks-navpanel-end':'')} hidden={!shown}>
      {g.items.map(([to,t,d])=><a key={to} href={itemHref(to)} onClick={()=>setOpen(null)}><b>{t}</b><span>{d}</span></a>)}
    </div>
  </div>;
}

function Header({active}:{active:string}){
  const s=useSession(),[open,setOpen]=useState(false),[menu,setMenu]=useState<string|null>(null),head=useRef<HTMLElement>(null);
  // Any navigation closes the menus, including a link back to the page already shown (no route change).
  useEffect(()=>{setOpen(false);setMenu(null);},[active]);
  useEffect(()=>{const shut=()=>{setOpen(false);setMenu(null);};addEventListener('popstate',shut);return()=>removeEventListener('popstate',shut);},[]);
  // The phone menu is a full-screen sheet: while it is open the page behind is inert and does not scroll, Tab stays
  // inside the header, Escape closes it and returns focus to the Menu button, and widening to desktop closes it.
  useEffect(()=>{if(!open)return;
    const behind=[...document.querySelectorAll<HTMLElement>('#ks-main,.ks-footer,.buyer-demo,.ks-skip')];
    document.body.style.overflow='hidden';behind.forEach(e=>e.inert=true);
    const wide=matchMedia('(min-width: 1001px)'),onWide=()=>{if(wide.matches)setOpen(false);};wide.addEventListener('change',onWide); // matches the 1000px header breakpoint in site.css
    const keys=(e:KeyboardEvent)=>{const h=head.current;if(!h)return;
      if(e.key==='Escape'){e.preventDefault();setOpen(false);h.querySelector<HTMLElement>('.ks-menu')?.focus();return;}
      if(e.key!=='Tab')return;
      const all=[...h.querySelectorAll<HTMLElement>('a[href],button')].filter(el=>el.getClientRects().length>0);if(!all.length)return;
      const first=all[0],last=all[all.length-1],at=document.activeElement;
      if(e.shiftKey&&(at===first||!h.contains(at))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(at===last||!h.contains(at))){e.preventDefault();first.focus();}};
    document.addEventListener('keydown',keys);
    return()=>{document.body.style.overflow='';behind.forEach(e=>e.inert=false);wide.removeEventListener('change',onWide);document.removeEventListener('keydown',keys);};},[open]);
  return <header ref={head} className={'ks-header'+(open?' open':'')}><div className="ks-wrap ks-header-row">
    <a className="ks-logo" href={href('/')} aria-label="Kalling home" onClick={()=>{setOpen(false);setMenu(null);}}><Logo label=""/></a>
    <nav className="ks-nav" aria-label="Main">
      {navGroups.map(g=><NavGroup key={g.key} g={g} active={active} open={menu===g.key} setOpen={setMenu}/>)}
      <a href={href('/listings')} aria-current={active==='listings'?'page':undefined}>Marketplace</a>
      <a href={href('/resources')} aria-current={active==='resources'?'page':undefined}>Resources</a>
    </nav>
    <div className="ks-header-actions">
      <NavGroup g={signInGroup(s.buyerEmail)} active={active} open={menu==='signin'} setOpen={setMenu} pill/>
      <a className="ks-pill ks-pill-dark" href={href('/value')}>Value my company<Arrow/></a>
    </div>
    <button className="ks-menu" aria-expanded={open} aria-controls="ks-sheet" onClick={()=>setOpen(!open)}>{open?'Close':'Menu'}<span aria-hidden="true">{open?'×':'+'}</span></button>
  </div>
  <div id="ks-sheet" className="ks-sheet" hidden={!open}>
    <nav aria-label="Main">{navGroups.map(g=><div key={g.key} className="ks-sheet-group"><p>{g.label}</p>{g.items.map(([to,t])=><a key={to} href={itemHref(to)} onClick={()=>setOpen(false)}>{t}</a>)}</div>)}
      <div className="ks-sheet-group"><p>Sign in</p><a href={privateHref('#owner')} onClick={()=>setOpen(false)}>Owner portal</a><a href={href('/account')} onClick={()=>setOpen(false)}>{s.buyerEmail?'Your buyer account':'Buyer account'}</a></div></nav>
    <a className="ks-pill ks-pill-light" href={href('/value')} onClick={()=>setOpen(false)}>Value my company<Arrow/></a>
  </div></header>;
}
export const Arrow=()=><svg className="ks-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>;
function Footer(){
  return <footer className="ks-footer k-grain"><div className="kf-drift" aria-hidden="true"><i className="kd-a"/><i className="kd-b"/></div><div className="ks-wrap">
    <div className="ks-footer-grid">
      <p className="ks-footer-lede">A brokerage for heating, cooling and refrigeration companies in New Jersey and New York.</p>
      <div><h2>Owners</h2><a href={href('/sell')}>Sell your business</a><a href={href('/maximize')}>Maximize your valuation</a><a href={href('/guide')}>Guide to selling in NJ and NY</a><a href={href('/value')}>Free valuation</a><a href={privateHref('#owner')}>Owner portal</a></div>
      <div><h2>Buyers</h2><a href={href('/buy')}>Buy an HVAC business</a><a href={href('/listings')}>The marketplace</a><a href={href('/plans')}>Plans</a><a href={href('/account')}>Buyer account</a></div>
      <div><h2>Resources</h2><a href={href('/resources')}>Guides and tools</a><a href={href('/license-check')}>License check</a><a href={href('/customers')}>Customers</a><a href={href('/press')}>Press</a></div>
      <div><h2>Contact</h2><a href="mailto:hello@kalling.co">hello@kalling.co</a><a href={href('/resources')}>Get in touch</a><span className="ks-footer-plain">New Jersey and New York</span></div>
    </div>
    <div className="ks-brandband"><span className="kbb-mark" role="img" aria-label="Kalling"><i className="kbb-face" aria-hidden="true"/></span></div>
    <div className="ks-legal"><p>Listings marked “Sample” are fictional and shown to demonstrate the marketplace. Valuation estimates are not appraisals. Kalling does not provide legal, tax or lending advice.</p><p>© {new Date().getFullYear()} Kalling</p></div>
  </div></footer>;
}
export function useAsync<T>(fn:()=>Promise<T>,deps:unknown[]){
  const [state,setState]=useState<{data?:T;error?:string;loading:boolean}>({loading:true});
  const [n,setN]=useState(0);
  useEffect(()=>{let live=true;setState(s=>({...s,loading:true}));fn().then(data=>{if(live)setState({data,loading:false});}).catch(e=>{if(live)setState({error:e instanceof Error?e.message:'Something went wrong.',loading:false});});return()=>{live=false;};},[...deps,n]);// eslint-disable-line react-hooks/exhaustive-deps
  return {...state,reload:()=>setN(x=>x+1)};
}
