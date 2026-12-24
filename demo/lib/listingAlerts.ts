import {regions,focuses,type Focus,type Region,type Listing,type BrokerDb,type Viewer} from './brokerage.ts';
export const frequencies=['Off','Individual alerts','Daily digest','Weekly digest'] as const;
export type AlertFrequency=typeof frequencies[number];
export type AlertPreference={buyerId:string;version:number;regions:Region[];allRegions:boolean;minPrice:number|null;maxPrice:number|null;focus:Focus|null;minSde:number|null;recurringOnly:boolean;sellerFinancing:boolean;realEstate:boolean;frequency:AlertFrequency;consentAt:string|null;updatedAt:string;token:string};
export type AlertPreferenceInput=Pick<AlertPreference,'regions'|'allRegions'|'minPrice'|'maxPrice'|'frequency'>&Partial<Pick<AlertPreference,'focus'|'minSde'|'recurringOnly'|'sellerFinancing'|'realEstate'>>&{consent:boolean};
export type PublicAlertItem={id:string;number:string;headline:string;region:Region;askingPrice:number;summary:string;reason:string};
export type AlertState='Awaiting review'|'Approved'|'Sending'|'Provider accepted'|'Failed'|'Delivery uncertain'|'Suppressed'|'Simulated';
export type AlertMessage={id:string;key:string;buyerId:string;preferenceVersion:number;recipient:string;subject:string;text:string;items:PublicAlertItem[];status:AlertState;createdAt:string;approvedBy?:string;approvedSnapshot?:string;attempts:number;lease?:{token:string;until:number};nextAttempt?:number;notice:string;providerId?:string};
export type AlertData={alertPreferences?:AlertPreference[];alertOutbox?:AlertMessage[];alertMatches?:{buyerId:string;listingId:string;matched:boolean}[];alertEvents?:{id:string;action:string;at:string}[]};
type Db=BrokerDb&AlertData;
function need(ok:unknown,m:string):asserts ok{if(!ok)throw Error(m);}
const mine=(d:Db,v:Viewer)=>{need(v.kind==='buyer','Sign in as a buyer.');const b=d.buyers.find(x=>x.email===v.email);need(b,'Create a buyer profile first.');return b;};
const advisor=(v:Viewer)=>need(v.kind==='advisor'&&v.canWrite,'Only an authorized advisor can review notifications.');
export const blankPreference=(buyerId=''):AlertPreference=>({buyerId,version:0,regions:[],allRegions:false,minPrice:null,maxPrice:null,focus:null,minSde:null,recurringOnly:false,sellerFinancing:false,realEstate:false,frequency:'Off',consentAt:null,updatedAt:'',token:''});
type Box=Pick<AlertPreference,'regions'|'allRegions'|'minPrice'|'maxPrice'|'focus'|'minSde'|'recurringOnly'|'sellerFinancing'|'realEstate'>;
/** The box uses the directory's own filter meanings: recurring means 50%+ recurring revenue,
 * real estate means it is available with the business. The reason names what fits, or the first
 * thing that does not, so every line in the feed explains itself. */
export function matchListing(p:Box,l:Pick<Listing,'status'|'region'|'askingPrice'|'sample'|'visibility'|'focus'|'sde'|'recurringPct'|'sellerFinancing'|'realEstate'>,preview=false):{match:boolean;reason:string}{
 if(!p.allRegions&&!p.regions.length)return {match:false,reason:'Choose regions or explicitly select all NJ/NY regions.'};
 if(p.maxPrice===null||!Number.isFinite(p.maxPrice)||p.maxPrice<=0)return {match:false,reason:'Set a maximum purchase-price budget.'};
 if(!Number.isFinite(l.askingPrice)||l.askingPrice<=0)return {match:false,reason:'Asking price is not disclosed.'};
 if(l.status!=='Live'||l.sample&&!preview)return {match:false,reason:'Only available live listings are eligible.'};
 if(l.visibility==='Private')return {match:false,reason:'Private listings are shared only with buyers Kalling invites.'};
 if(!(p.allRegions||p.regions.includes(l.region)))return {match:false,reason:'Outside your selected regions.'};
 if(!(l.askingPrice>=(p.minPrice??0)&&l.askingPrice<=p.maxPrice))return {match:false,reason:'Outside your purchase-price budget.'};
 if(p.focus&&l.focus!==p.focus)return {match:false,reason:'A different kind of work: '+l.focus+'.'};
 if(p.minSde!=null&&p.minSde>0&&!(l.sde>=p.minSde))return {match:false,reason:l.sde>0?'Earnings below your minimum.':'Earnings are not disclosed yet.'};
 if(p.recurringOnly&&!(l.recurringPct>=50))return {match:false,reason:'Less than half the revenue is recurring.'};
 if(p.sellerFinancing&&!l.sellerFinancing)return {match:false,reason:'No seller financing is offered.'};
 if(p.realEstate&&l.realEstate!=='Real estate available')return {match:false,reason:'No real estate with this one.'};
 const extras=[p.focus?l.focus:'',p.minSde?'earnings at or above your minimum':'',p.recurringOnly?l.recurringPct+'% recurring revenue':'',p.sellerFinancing?'seller financing offered':'',p.realEstate?'real estate available':''].filter(Boolean);
 return {match:true,reason:`${l.region}; asking price is within your selected budget${extras.length?'; '+extras.join('; '):''}.`};
}
export const publicAlertItem=(p:AlertPreference,l:Listing):PublicAlertItem=>({id:l.id,number:l.number,headline:l.headline,region:l.region,askingPrice:l.askingPrice,summary:l.summary,reason:matchListing(p,l).reason});
const publicBase='https://kalling.co';
export function renderAlert(p:AlertPreference,items:PublicAlertItem[],total=items.length){return {subject:items.length===1?'HVAC listing: '+items[0].number:'HVAC listings matching your search',text:items.map(l=>`${l.number}: ${l.headline}\n${l.region}. Asking price: ${new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(l.askingPrice)}\n${l.summary}\n${l.reason}\n${publicBase}/listings/${encodeURIComponent(l.number)}`).join('\n\n')+(total>items.length?`\n\nMore results: ${publicBase}/listings`:'')+`\n\nPreferences: ${publicBase}/account\nUnsubscribe: ${publicBase}/unsubscribe#token=${encodeURIComponent(p.token)}`};}
export const alertSnapshot=(m:AlertMessage)=>JSON.stringify({recipient:m.recipient,subject:m.subject,text:m.text,items:m.items,preferenceVersion:m.preferenceVersion});
export function saveAlertPreference(d:Db,v:Viewer,i:AlertPreferenceInput):Db{
 const b=mine(d,v);need(frequencies.includes(i.frequency),'Choose an alert frequency.');
 for(const n of [i.minPrice,i.maxPrice])need(n===null||Number.isFinite(n)&&Number.isSafeInteger(n)&&n>=0,'Use whole-dollar purchase-price boundaries.');
 need(i.minPrice===null||i.maxPrice===null||i.minPrice<=i.maxPrice,'Minimum price cannot exceed maximum.');need(i.regions.every(r=>regions.includes(r)),'Choose a NJ/NY region.');
 // A box saved before these fields existed sends none of them: a missing field means no constraint.
 const box={focus:i.focus??null,minSde:i.minSde??null,recurringOnly:i.recurringOnly??false,sellerFinancing:i.sellerFinancing??false,realEstate:i.realEstate??false};
 need(box.focus===null||focuses.includes(box.focus),'Choose a real kind of work, or leave it open.');
 need(box.minSde===null||Number.isSafeInteger(box.minSde)&&box.minSde>=0&&box.minSde<=1e12,'Use whole-dollar minimum earnings.');
 for(const flag of [box.recurringOnly,box.sellerFinancing,box.realEstate])need(typeof flag==='boolean','The box switches are yes or no.');
 need(i.frequency==='Off'||i.consent&&(i.allRegions||i.regions.length>0)&&i.maxPrice!==null&&i.maxPrice>0,'Confirm consent, regions and maximum asking price before subscribing.');
 const old=d.alertPreferences?.find(x=>x.buyerId===b.id),at=new Date().toISOString();const p:AlertPreference={buyerId:b.id,version:(old?.version||0)+1,regions:[...new Set(i.regions)],allRegions:i.allRegions,minPrice:i.minPrice,maxPrice:i.maxPrice,...box,frequency:i.frequency,consentAt:i.frequency==='Off'?null:at,updatedAt:at,token:old?.token||crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')};
 return {...d,alertPreferences:[...(d.alertPreferences||[]).filter(x=>x.buyerId!==b.id),p],alertOutbox:(d.alertOutbox||[]).map(m=>m.buyerId===b.id&&['Awaiting review','Approved','Sending','Failed'].includes(m.status)?{...m,status:'Suppressed',notice:'Preferences changed. Prepare a new reviewed message.',lease:undefined}:m)};
}
export function unsubscribeAlerts(d:Db,token:string):Db{const p=d.alertPreferences?.find(p=>p.token===token);if(!p)return d;return {...d,alertPreferences:d.alertPreferences!.map(x=>x===p?{...x,frequency:'Off',consentAt:null,version:x.version+1}:x),alertOutbox:(d.alertOutbox||[]).map(m=>m.buyerId===p.buyerId&&['Awaiting review','Approved','Sending','Failed'].includes(m.status)?{...m,status:'Suppressed',notice:'Subscription stopped.',lease:undefined}:m)};}
export function prepareAlerts(d:Db,v:Viewer,at=Date.now()):Db{
 advisor(v);const out=(d.alertOutbox||[]).map(m=>structuredClone(m)),seen=(d.alertMatches||[]).map(m=>({...m}));
 for(let n=0;n<out.length;n++){const m=out[n];if(!['Awaiting review','Approved','Failed','Suppressed'].includes(m.status)||alertCurrent(d,m))continue;const p=d.alertPreferences?.find(p=>p.buyerId===m.buyerId),b=d.buyers.find(b=>b.id===m.buyerId);const items=p?m.items.map(i=>d.listings.find(l=>l.id===i.id)).filter((l):l is Listing=>!!l&&matchListing(p,l).match).map(l=>publicAlertItem(p,l)):[];if(p&&b&&b.status!=='Restricted'&&p.frequency!=='Off'&&p.consentAt&&items.length){out[n]={...m,items,recipient:b.email,preferenceVersion:p.version,...renderAlert(p,items),status:'Awaiting review',approvedBy:undefined,approvedSnapshot:undefined,lease:undefined,notice:'Preview changed. Review the recipient and content again.'};}else out[n]={...m,status:'Suppressed',lease:undefined,notice:'Consent, budget, listing availability or account changed.'};}
 for(const p of d.alertPreferences||[]){const b=d.buyers.find(b=>b.id===p.buyerId);if(!b||b.status==='Restricted'||p.frequency==='Off'||!p.consentAt)continue;const fresh:PublicAlertItem[]=[];
  for(const l of d.listings){if(l.status!=='Live'||l.sample)continue;const m=matchListing(p,l).match,old=seen.find(s=>s.buyerId===b.id&&s.listingId===l.id);if(m&&!old?.matched)fresh.push(publicAlertItem(p,l));if(old)old.matched=m;else seen.push({buyerId:b.id,listingId:l.id,matched:m});}
  const material=(l:PublicAlertItem)=>[l.id,l.region,l.askingPrice].join('|');const items=fresh.filter(l=>!out.some(o=>o.buyerId===b.id&&o.items.some(i=>material(i)===material(l))&&o.status!=='Suppressed'));
  const batches=p.frequency==='Individual alerts'?items.map(i=>[i]):items.length?[items]:[];
  for(const group of batches){const included=group.slice(0,10),key=b.id+'|'+group.map(material).sort().join(';');if(out.some(o=>o.key===key))continue;
   const freq=p.frequency==='Weekly digest'?7*864e5:p.frequency==='Daily digest'?864e5:1,window=Math.floor(at/freq)*freq;
   out.push({id:crypto.randomUUID(),key,buyerId:b.id,preferenceVersion:p.version,recipient:b.email,...renderAlert(p,included,group.length),items:included,status:'Awaiting review',createdAt:new Date(at).toISOString(),attempts:0,nextAttempt:p.frequency==='Individual alerts'?at:window+freq,notice:'Email delivery is not configured. Preview only.'});
  }
 }return {...d,alertOutbox:out,alertMatches:seen};
}
export function alertCurrent(d:Db,m:AlertMessage):boolean{const p=d.alertPreferences?.find(p=>p.buyerId===m.buyerId),b=d.buyers.find(b=>b.id===m.buyerId);return !!p&&p.frequency!=='Off'&&!!p.consentAt&&p.version===m.preferenceVersion&&b?.email===m.recipient&&b.status!=='Restricted'&&m.items.every(i=>{const l=d.listings.find(l=>l.id===i.id);return l&&matchListing(p,l).match&&JSON.stringify(publicAlertItem(p,l))===JSON.stringify(i);});}
export function approveAlert(d:Db,v:Viewer,id:string,snapshot:string):Db{advisor(v);const m=d.alertOutbox?.find(x=>x.id===id);need(m&&['Awaiting review','Approved','Failed'].includes(m.status),'This message is not available for approval.');need(alertSnapshot(m)===snapshot,'The reviewed content changed. Preview it again.');need(alertCurrent(d,m),'Consent, recipient, preferences or listing changed. Prepare a fresh draft.');return {...d,alertOutbox:d.alertOutbox!.map(x=>x===m?{...x,status:'Approved',approvedSnapshot:snapshot,approvedBy:v.kind==='advisor'?v.name:'',notice:'Approved preview. Email delivery is not configured.'}:x)};}
export function claimAlert(d:Db,id:string,at=Date.now()):{db:Db;token:string|null}{const m=d.alertOutbox?.find(x=>x.id===id);if(!m)return {db:d,token:null};let n={...m};
 if(m.status==='Sending'&&m.lease&&m.lease.until<=at)n={...m,status:'Delivery uncertain',notice:'Worker stopped after claiming. Reconcile before retrying.',lease:undefined};
 else if(['Approved','Failed'].includes(m.status)&&m.attempts<3&&(m.nextAttempt||0)<=at){if(!alertCurrent(d,m)||m.approvedSnapshot!==alertSnapshot(m))n={...m,status:'Suppressed',notice:'Consent or content changed before delivery.'};else n={...m,status:'Sending',attempts:m.attempts+1,lease:{token:crypto.randomUUID(),until:at+60000}};}
 return {db:{...d,alertOutbox:d.alertOutbox!.map(x=>x===m?n:x)},token:n.status==='Sending'&&m.status!=='Sending'?n.lease!.token:null};}
export function finishAlert(d:Db,id:string,token:string,outcome:'Simulated'|'Known transient failure'|'Uncertain'|'Provider accepted',providerId='',at=Date.now()):Db{const m=d.alertOutbox?.find(x=>x.id===id);need(m?.status==='Sending'&&m.lease?.token===token&&m.lease.until>at,'The delivery lease is no longer current.');const current=alertCurrent(d,m);return {...d,alertOutbox:d.alertOutbox!.map(x=>x===m?{...x,status:!current?'Suppressed':outcome==='Known transient failure'?'Failed':outcome==='Uncertain'?'Delivery uncertain':outcome,lease:undefined,nextAttempt:at+Math.min(3600,60*2**m.attempts)*1000,notice:!current?'Subscription or listing changed. No delivery allowed.':outcome==='Simulated'?'Simulated only. No email was sent.':outcome==='Provider accepted'?'Provider accepted. Delivery and reading are not confirmed.':outcome==='Uncertain'?'Acknowledgment lost. Reconcile; do not retry blindly.':'Known failure before acceptance. Bounded retry available.',...(providerId?{providerId}:{})}:x)};}
export function simulateAlert(d:Db,v:Viewer,id:string):Db{advisor(v);const m=d.alertOutbox?.find(x=>x.id===id);need(m?.status==='Approved','Approve the exact preview first.');const r=claimAlert(d,id,Math.max(Date.now(),m.nextAttempt||0));need(r.token,'The preview is no longer current.');return finishAlert(r.db,id,r.token,'Simulated','',Math.max(Date.now(),m.nextAttempt||0));}

/** The box at the door: the first profile save seeds the box from the profile's regions and
 * budget so the feed is live at once. Email stays off (frequency Off, no consent) - this sets
 * what the feed reads, never a subscription. An existing box (any saved version) is kept, and
 * any failure is swallowed: the box is a convenience and must never undo a successful profile
 * save. Returns what happened so callers and tests can tell. */
export async function seedBoxFromProfile(store:{preference():Promise<AlertPreference>;save(i:AlertPreferenceInput):Promise<void>},regions:Region[],maxPrice:number|null):Promise<'seeded'|'kept'|'skipped'>{
 try{
  const p=await store.preference();
  if(p.version>0)return 'kept';
  if(!regions.length||!maxPrice||!(maxPrice>0))return 'skipped';
  await store.save({regions,allRegions:false,minPrice:null,maxPrice,frequency:'Off',consent:false});
  return 'seeded';
 }catch{return 'skipped';}
}
