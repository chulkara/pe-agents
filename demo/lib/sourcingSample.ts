import {parseLicenseList} from './sourcing.ts';
import {parseFilingList,parseCityLicenses,combineAnchors,type WebsiteSnapshot,type ReviewListing,type ProspectSources} from './prospectSources.ts';
// A fictional licensee list shaped like New Jersey's public file, for the demo and tests. Every name
// and street is invented. Towns and counties are real so ranking by region can be shown.
const first=['Anthony','Linda','Robert','Patricia','Joseph','Maria','Thomas','Susan','Frank','Donna','Michael','Karen','Vincent','Diane','Richard','Gloria','Daniel','Teresa'];
const last=['Calloway','Brenner','Okafor','Delvecchio','Haverford','Lindqvist','Marchetti','Ostrowski','Pellegrino','Quintero','Rasmussen','Szabo','Tolliver','Vandermeer','Whitcombe','Yarrow','Zielinski','Abernathy'];
const towns:[string,string,string][]=[['Green Brook','Somerset','08812'],['Bridgewater','Somerset','08807'],['Edison','Middlesex','08817'],['Piscataway','Middlesex','08854'],['Flemington','Hunterdon','08822'],['Hamilton','Mercer','08690'],
  ['Morristown','Morris','07960'],['Wayne','Passaic','07470'],['Paramus','Bergen','07652'],['Westfield','Union','07090'],['Freehold','Monmouth','07728'],['Toms River','Ocean','08753'],['Cherry Hill','Camden','08002'],['Vineland','Cumberland','08360']];
const streets=['Maple Ridge Rd','Quarry Hollow Ln','Old Mill Ct','Juniper Way','Foxglove Dr','Lantern Hill Rd'];

/** 36 fictional master HVACR licensees, tab-separated with the state file's column names. Dates are
 *  set relative to `today` so the ranking is the same on any day: tenure is whole years plus a month,
 *  renewals fall 60 days out for some, and four licenses expired a month ago. */
export function sampleLicenseFile(today=new Date()){
  const day=(d:Date)=>`${String(d.getUTCMonth()+1).padStart(2,'0')}/${String(d.getUTCDate()).padStart(2,'0')}/${d.getUTCFullYear()}`;
  const iso=(d:Date)=>d.toISOString().slice(0,10);
  const shift=(years:number,days:number)=>{const d=new Date(Date.UTC(today.getUTCFullYear()-years,today.getUTCMonth(),today.getUTCDate()));d.setUTCDate(d.getUTCDate()+days);return d;};
  const rows=['License Number\tFull Name\tAddress Line 1\tCity\tState\tZip\tCounty\tProfession\tDate of Initial Licensure\tExpiration Date\tStatus'];
  for(let i=0;i<36;i++){
    const [city,county,zip]=towns[i%towns.length],years=4+((i*7)%36),street=`${100+((i*37)%800)} ${streets[i%streets.length]}`;
    // Two pairs share an address, as partners or a family business would.
    const address=i===7?`${100+((6*37)%800)} ${streets[6%streets.length]}`:i===20?`${100+((19*37)%800)} ${streets[19%streets.length]}`:street;
    const addrTown=i===7?towns[6%towns.length]:i===20?towns[19%towns.length]:[city,county,zip];
    const expired=i%9===4,expires=expired?shift(0,-30):i%5===0?shift(0,60):shift(-1,200);
    rows.push([`19HC${String(1000+i*13).padStart(6,'0')}`,`${first[i%first.length]} ${last[(i*5)%last.length]}`.toUpperCase(),address.toUpperCase(),addrTown[0].toUpperCase(),'NJ',addrTown[2],addrTown[1].toUpperCase(),
      'Master HVACR Contractor',day(shift(years,-30)),iso(expires),expired?'Expired':'Active'].join('\t'));
  }
  rows.push(['24RG00000101','JAMIE SAMPLE','1 JUNIPER WAY','EDISON','NJ','08817','MIDDLESEX','Registered Nurse','03/01/2010',iso(shift(-1,0)),'Active'].join('\t'));
  rows.push(['19HA00000202','RILEY SAMPLE','2 JUNIPER WAY','EDISON','NJ','08817','MIDDLESEX','HVACR Apprentice','03/01/2020',iso(shift(-1,0)),'Active'].join('\t'));
  return rows.join('\n');
}

// ----- Other fictional public sources, matched to the licensees above --------------------------------------
// Every business, person, website and review here is invented. Websites use the reserved .example domain.

const pad=(n:number)=>String(n).padStart(2,'0');
const mdy=(d:Date)=>`${pad(d.getUTCMonth()+1)}/${pad(d.getUTCDate())}/${d.getUTCFullYear()}`;
const ymd=(d:Date)=>d.toISOString().slice(0,10);
const ago=(today:Date,years:number,days=0)=>{const d=new Date(Date.UTC(today.getUTCFullYear()-years,today.getUTCMonth(),today.getUTCDate()));d.setUTCDate(d.getUTCDate()-days);return d;};
const slug=(s:string)=>s.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/** The fictional sample's sources: the NJ license list, NJ and NY business filings, New York City's home
 *  improvement licenses, company websites and review listings. Dates are relative to `today`. */
export function sampleSources(today=new Date()){
  const lic=parseLicenseList(sampleLicenseFile(today)).records,thisYear=today.getUTCFullYear();
  const last=(i:number)=>lic[i].name.split(' ').at(-1)!,first=(i:number)=>lic[i].name.split(' ')[0];
  const nj=['Business ID\tBusiness Name\tBusiness Type\tOriginal Filing Date\tStatus\tRegistered Agent\tMain Business Address\tCity\tState\tZip\tCounty\tLast Annual Report'];
  const njRow=(id:string,name:string,type:string,formed:Date,status:string,agent:string,i:number,report:Date)=>nj.push([id,name,type,mdy(formed),status,agent.toUpperCase(),lic[i].address.toUpperCase(),lic[i].city.toUpperCase(),'NJ',lic[i].zip,lic[i].county.toUpperCase(),mdy(report)].join('\t'));
  njRow('0400101005',`${last(5)} Heating & Cooling LLC`,'Limited Liability Company',ago(today,40,90),'Active',lic[5].name,5,ago(today,0,120));
  njRow('0400101010',`${last(10)} & Sons Heating and Air LLC`,'Limited Liability Company',ago(today,38,10),'Active',lic[10].name,10,ago(today,0,60));
  njRow('0400101015',`${last(15)} Comfort Systems Inc`,'Domestic Profit Corporation',ago(today,36,200),'Revoked for failure to file annual report',lic[15].name,15,ago(today,3,30));
  njRow('0400101020',`${last(20)} Mechanical LLC`,'Limited Liability Company',ago(today,30,15),'Active',lic[20].name,20,ago(today,0,200));
  njRow('0400101035',`${last(35)} Heating & Air Conditioning LLC`,'Limited Liability Company',ago(today,31,40),'Active',lic[35].name,35,ago(today,2,90));
  njRow('0400101009',`${last(9)} Climate Control Inc`,'Domestic Profit Corporation',ago(today,31,5),'Active',lic[9].name,9,ago(today,0,30));
  njRow('0400101025',`${last(25)} Mechanical Services Inc`,'Domestic Profit Corporation',ago(today,35,5),'Active',lic[25].name,25,ago(today,0,90));
  njRow('0400101030',`${last(30)} Heating LLC`,'Limited Liability Company',ago(today,20,5),'Active',lic[30].name,30,ago(today,0,90));
  // Two filings name the same owner in the same town, so neither is used: a person decides.
  nj.push(['0400101014',`${last(14)} Heating LLC`,'Limited Liability Company',mdy(ago(today,29,5)),'Active',lic[14].name.toUpperCase(),'4 FICTIONAL ROW',lic[14].city.toUpperCase(),'NJ',lic[14].zip,lic[14].county.toUpperCase(),mdy(ago(today,0,90))].join('\t'));
  nj.push(['0400101114',`${last(14)} Air Services LLC`,'Limited Liability Company',mdy(ago(today,12,5)),'Active',lic[14].name.toUpperCase(),'9 FICTIONAL PLAZA',lic[14].city.toUpperCase(),'NJ',lic[14].zip,lic[14].county.toUpperCase(),mdy(ago(today,0,90))].join('\t'));

  const ny=['DOS ID\tCurrent Entity Name\tInitial DOS Filing Date\tCounty\tJurisdiction\tEntity Type\tCEO Name\tLocation Address 1\tLocation City\tLocation State\tLocation Zip'];
  const nyRow=(id:string,name:string,formed:Date,county:string,type:string,ceo:string,addr:string,city:string,zip:string)=>ny.push([id,name.toUpperCase(),mdy(formed),county.toUpperCase(),'NEW YORK',type,ceo.toUpperCase(),addr.toUpperCase(),city.toUpperCase(),'NY',zip].join('\t'));
  nyRow('1290001','Harborview Heating & Cooling Corp',ago(today,38,50),'Kings','DOMESTIC BUSINESS CORPORATION','Nadia Kowalczyk','418 Gullwing Ave','Brooklyn','11214');
  nyRow('1290002','Bayside Comfort Systems Inc',ago(today,34,20),'Queens','DOMESTIC BUSINESS CORPORATION','Peter Lindgren','77-12 Tidewater Blvd','Queens','11361');
  nyRow('1290003','Massapequa Mechanical LLC',ago(today,47,10),'Nassau','DOMESTIC LIMITED LIABILITY COMPANY','','15 Seaholly Ln','Massapequa','11758');
  nyRow('1290004','North Fork Air Conditioning & Heating Inc',ago(today,25,80),'Suffolk','DOMESTIC BUSINESS CORPORATION','Grace Okonkwo','2 Vineyard Spur Rd','Riverhead','11901');
  nyRow('1290005','Tarrytown Boiler & Furnace Co',ago(today,42,30),'Westchester','DOMESTIC BUSINESS CORPORATION','Walter Brandt','61 Lantern Ridge Rd','Tarrytown','10591');
  nyRow('1290006','Hudson Climate Control LLC',ago(today,11,10),'Dutchess','DOMESTIC LIMITED LIABILITY COMPANY','Imani Castellanos','8 Orchard Hollow Rd','Poughkeepsie','12603');
  nyRow('1290007','Delgado & Sons Heating Corp',ago(today,36,5),'Bronx','DOMESTIC BUSINESS CORPORATION','Ramon Delgado','930 Fictional Concourse','Bronx','10451');
  nyRow('1290008','Greenpoint Rye Bakery LLC',ago(today,9,5),'Kings','DOMESTIC LIMITED LIABILITY COMPANY','Ada Brennan','5 Crumb St','Brooklyn','11222');
  nyRow('1290009','Ridgewood Ledger Legal PLLC',ago(today,15,5),'Queens','DOMESTIC PROFESSIONAL SERVICE LLC','Owen Marsh','40 Docket Ave','Queens','11385');

  const city=['License Number\tBusiness Name\tDBA/Trade Name\tBusiness Category\tLicense Type\tLicense Status\tInitial Issuance Date\tExpiration Date\tAddress Building\tAddress Street Name\tAddress City\tAddress State\tAddress ZIP\tAddress Borough'];
  const cityRow=(no:string,name:string,dba:string,cat:string,issued:Date,building:string,street:string,c:string,zip:string,borough:string)=>city.push([no,name.toUpperCase(),dba.toUpperCase(),cat,'Business','Active',mdy(issued),mdy(ago(today,-1,0)),building,street.toUpperCase(),c.toUpperCase(),'NY',zip,borough].join('\t'));
  cityRow('0901234-DCA','Atlantic Fictional Heating & Cooling Inc','','Home Improvement Contractor',ago(today,29,10),'1120','Cormorant Ave','Brooklyn','11229','Brooklyn');
  // The same business as DOS ID 1290002: it becomes one owner, from the city license, with the filing linked.
  cityRow('0907788-DCA','Bayside Comfort Systems Inc','','Home Improvement Contractor',ago(today,22,40),'77-12','Tidewater Blvd','Queens','11361','Queens');
  cityRow('0905555-DCA','Brightline Kitchens LLC','','Home Improvement Contractor',ago(today,8,5),'3','Granite Row','Queens','11101','Queens');
  cityRow('0906666-DCA','Corner Fictional Deli Corp','','Tobacco Retail Dealer',ago(today,6,5),'12','Hero Pl','Bronx','10452','Bronx');

  const at=(d:number)=>ymd(ago(today,0,d))+'T15:00:00Z';
  const site=(business:string,pages:[string,string,string][]):WebsiteSnapshot=>({site:`https://${slug(business)}.example/`,businessName:business,pages:pages.map(([path,title,text],k)=>({url:`https://${slug(business)}.example/${path}`,title,retrievedAt:at(3+k),text}))});
  const websites:WebsiteSnapshot[]=[
    site(`${last(5)} Heating & Cooling LLC`,[['','Home',`${last(5)} Heating & Cooling is family owned and operated since ${thisYear-40}. Our 8 NATE-certified technicians handle installation, repair and replacement of furnaces, boilers and central air. Ask about our yearly maintenance plans. Proudly serving ${lic[5].county} and Middlesex Counties. © ${thisYear-8} ${last(5)} Heating & Cooling LLC. Call or visit us in ${lic[5].city}, NJ ${lic[5].zip}.`]]),
    site(`${last(10)} & Sons Heating and Air LLC`,[['','Home',`Three generations of comfort. Our son ${first(11)} now oversees the install crews and day-to-day service. We repair and install heat pumps, ductless mini-splits and furnaces. © ${thisYear} ${last(10)} & Sons. Call or visit us in ${lic[10].city}, NJ ${lic[10].zip}.`]]),
    site(`${last(25)} Mechanical Services Inc`,[['about','About',`Established in ${thisYear-35}, we employ 40 licensed technicians across commercial and residential work. Our refrigeration division services walk-in coolers for restaurants. © ${thisYear-1}. Call or visit us in ${lic[25].city}, NJ ${lic[25].zip}.`]]),
    site(`${last(30)} Heating LLC`,[['','Home',`Small and local since ${thisYear-20}. Our 3 technicians repair and replace boilers and furnaces. © ${thisYear-2}. Call or visit us in ${lic[30].city}, NJ ${lic[30].zip}.`]]),
    site(`${last(35)} Heating & Air Conditioning LLC`,[['','Home',`Serving ${lic[35].city} since ${thisYear-31}. With a fleet of 6 trucks we install and repair central air, heat pumps and furnaces, and offer tune-ups every spring and fall. Call or visit us in ${lic[35].city}, NJ ${lic[35].zip}.`],['careers','Careers',`Now hiring: experienced service technicians. © ${thisYear-5} ${last(35)} Heating & Air Conditioning LLC.`]]),
    site(`${last(9)} Climate Control Inc`,[['','Home',`Since ${thisYear-31}, ${last(9)} Climate Control has served commercial buildings and homes. Our 14 technicians install rooftop units, repair refrigeration systems and run service agreements for property managers. © ${thisYear}. Call or visit us in ${lic[9].city}, NJ ${lic[9].zip}.`]]),
    // No filing: this site is matched by the street address on its contact page.
    site(`${last(24)} Home Comfort`,[['contact','Contact',`Visit us at ${lic[24].address}, ${lic[24].city}, NJ ${lic[24].zip}. Family owned since ${thisYear-28}, with 5 technicians for repairs, replacements and indoor air quality. © ${thisYear-6} ${last(24)} Home Comfort.`]]),
    site('Harborview Heating & Cooling Corp',[['','Home',`Brooklyn's neighborhood heating company since ${thisYear-38}. Our 12 technicians install and repair boilers, hydronic heat and central air. Ask about our comfort club. © ${thisYear-7} Harborview Heating & Cooling. Find us in Brooklyn, NY 11214.`]]),
    site('Massapequa Mechanical LLC',[['','Home',`In business since ${thisYear-47}. A fleet of 9 vans serves Nassau County homes with furnace and air conditioning installation and repair. © ${thisYear-9}. Find us in Massapequa, NY 11758.`]]),
    site('Delgado & Sons Heating Corp',[['','Home',`A third-generation family business. We repair and install boilers and radiant heat across the Bronx. © ${thisYear}. Find us in Bronx, NY 10451.`]]),
  ];
  const review=(businessName:string,zip:string,count:number,rating:number,lastDays:number,excerpts:[number,string][]):ReviewListing=>({businessName,zip,listing:'Fictional Maps listing',url:`https://maps.example/place/${slug(businessName)}`,retrievedAt:at(2),count,rating,lastReview:ymd(ago(today,0,lastDays)),excerpts:excerpts.map(([d,text])=>({date:ymd(ago(today,0,d)),text}))});
  const reviews:ReviewListing[]=[
    review(`${last(5)} Heating & Cooling LLC`,lic[5].zip,212,4.8,430,[[430,`${first(5)} came out on a Sunday and fixed our boiler.`],[500,`Always ask for ${first(5)}, who knows our system best.`],[560,`${first(5)} explained every option without pressure.`],[620,`Tech was on time and polite.`],[700,`${first(5)} has serviced our furnace for twenty years.`],[760,`Fair price for a new condenser.`]]),
    review(`${last(9)} Climate Control Inc`,lic[9].zip,96,4.6,12,[[12,'Quick response on our rooftop unit.'],[40,'The service agreement has paid for itself.']]),
    review('Harborview Heating & Cooling Corp','11214',143,4.7,20,[[20,'Fixed our radiator leak the same day.']]),
  ];
  return {
    licenseFile:sampleLicenseFile(today),njFilingFile:nj.join('\n'),nyFilingFile:ny.join('\n'),cityLicenseFile:city.join('\n'),websites,reviews,
    labels:['Fictional NJ license list','Fictional NJ business filings','Fictional NY business filings','Fictional NYC home improvement licenses','Fictional websites','Fictional review listings'],
  };
}

/** The whole fictional sample, parsed the same way real files would be: the owners to consider and their sources. */
export function sampleSourcing(today=new Date()){
  const x=sampleSources(today);
  const nj=parseLicenseList(x.licenseFile).records,city=parseCityLicenses(x.cityLicenseFile,x.labels[3]).records;
  const njF=parseFilingList(x.njFilingFile,'NJ',x.labels[1]).filings,nyF=parseFilingList(x.nyFilingFile,'NY',x.labels[2]).filings;
  const sources:ProspectSources={filings:[...njF,...nyF],websites:x.websites,reviews:x.reviews,labels:x.labels};
  return {records:combineAnchors(nj,city,nyF),sources};
}
