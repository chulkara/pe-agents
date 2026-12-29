import React from 'react';
import {createRoot} from 'react-dom/client';
import CloudApp from './CloudApp';
import OwnerPortalApp from './OwnerPortalApp';
import BrokerSite from './site/BrokerSite';
import HelperApp from './pro/HelperApp';
import SampleOwnerApp from './SampleOwner';
import {legacyPublicTarget,portalApp} from '../lib/publicRoutes';
import './design/tokens.css';
import './design/fonts';
import './styles.css';
import './design/theme.css';
import './design/typography.css';
import './design/aurora-portal.css';
// Public brokerage site by default. Owners use #owner / #portal=…; owners’ staff use #helper; advisors use #advisor;
// /sample opens a fictional owner portal held in memory, for showing Kalling on a phone.
const url=new URL(location.href), app=portalApp(url), legacy=legacyPublicTarget(url);
if(legacy)history.replaceState(null,'',legacy);
createRoot(document.getElementById('root')!).render(<React.StrictMode>{app==='sample'?<SampleOwnerApp/>:app==='owner'?<OwnerPortalApp/>:app==='helper'?<HelperApp/>:app==='advisor'?<CloudApp/>:<BrokerSite/>}</React.StrictMode>);

// A same-document navigation can still reach an old bookmark or switch to a private app.
let reloading=false;
function syncApp(event:Event){
  if(reloading)return;
  const url=new URL(location.href);
  if(portalApp(url)!==app){reloading=true;location.reload();return;}
  const target=legacyPublicTarget(url);
  if(!target)return;
  history.replaceState(null,'',target);
  if(event.type==='hashchange')dispatchEvent(new PopStateEvent('popstate'));
}
addEventListener('hashchange',syncApp);
addEventListener('popstate',syncApp);
