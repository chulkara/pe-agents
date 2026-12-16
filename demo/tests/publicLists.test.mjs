import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KEEP_LIMIT,buildFromLists,detectList,filterRows,lineFilter,reportLine} from '../lib/publicLists.ts';
import {outreachBlock} from '../lib/outreach.ts';

// Dec 16: real public lists, tested with fictional rows in the same shapes. No real owner appears here.
const nyHead='DOS ID,Current Entity Name,Initial DOS Filing Date,County,Jurisdiction,Entity Type,DOS Process Name,DOS Process Address 1,DOS Process City,DOS Process State,DOS Process Zip,CEO Name,CEO Address 1,CEO City,CEO State,CEO Zip,Location Name,Location Address 1,Location City,Location State,Location Zip';
const ny=(id,name,ceo='Fictional Ceo')=>`${id},"${name}",03/04/1991,Westchester,New York,DOMESTIC BUSINESS CORPORATION,"Fictional Process Agent","1 Example Way",Fictionville,NY,10501,"${ceo}","2 Example Lane",Fictionville,NY,10501,,"3 Example Road",Fictionville,NY,10501`;
const nycHead='DCA License Number,License Type,License Expiration Date,License Status,License Creation Date,Industry,Business Name,Business Name 2,Address Building,Address Street Name,Address City,Address State,Address ZIP,Contact Phone Number,Address Borough';
const nyc=(no,name,industry='Home Improvement Contractor',dba='')=>`${no},Business,02/28/2027,Active,05/01/2004,${industry},"${name}","${dba}",12,Example Avenue,Queens,NY,11101,5550100,Queens`;
const njHead='License Number,Last Name,First Name,Middle Name,Address,City,State,Zip,County,Profession,License Type,Date of Initial Licensure,Expiration Date,Status';
const nj=(no,last,prof='Master HVACR Contractor')=>`${no},${last},Fictional,,1 Example St,Edison,NJ,08817,Middlesex,${prof},${prof},06/01/1998,01/31/2028,Active`;
const stream=(text,chunk=17)=>new ReadableStream({start(c){const b=new TextEncoder().encode(text);for(let i=0;i<b.length;i+=chunk)c.enqueue(b.slice(i,i+chunk));c.close();}});

test('each file is recognised from its header row alone',()=>{
  assert.equal(detectList(nyHead),'ny-filings');
  assert.equal(detectList('﻿'+nycHead),'nyc-licenses');
  assert.equal(detectList(njHead),'nj-licenses');
  assert.equal(detectList(njHead.replace(/,/g,'\t')),'nj-licenses');
  assert.equal(detectList('Name,Email,Phone'),null);
});

test('rows are read a line at a time; quoted line breaks stay inside their row; only matching rows are kept',async()=>{
  const text=[nyHead,ny(1,'Fictional Heating Corp'),ny(2,'Fictional Bakery Inc'),ny(3,'Fictional\nMechanical, Inc.'),ny(4,'Fictional Air Conditioning LLC'),''].join('\r\n');
  let progress=0;
  const r=await filterRows(stream(text),lineFilter['ny-filings'],n=>{progress=n;});
  assert.deepEqual([r.read,r.kept,r.truncated,progress],[4,3,false,4]);
  assert.equal(r.header,nyHead);
  assert.match(r.text,/"Fictional\nMechanical, Inc\."/,'the quoted line break is kept with its row');
  assert.doesNotMatch(r.text,/Bakery/);
});

test('the first pass never drops a row the parser would keep',()=>{
  assert.ok(lineFilter['nyc-licenses'](nyc('1','Fictional Builders','Home Improvement Contractor','Fictional Heating & Cooling')),'a heating DBA counts');
  assert.ok(!lineFilter['nyc-licenses'](nyc('2','Fictional Heating','Tow Truck Company')));
  assert.ok(lineFilter['nj-licenses'](nj('19HC000001','Fictional')));
  assert.ok(!lineFilter['nj-licenses'](nj('19HC000002','Fictional','Journeyman Plumber')));
});

test('three lists become one list of owners: NJ licensees, city licensees, then state filings not on the city list',async()=>{
  const read=async(kind,file,text)=>({kind,file,result:await filterRows(stream(text),lineFilter[kind])});
  const files=[
    await read('nj-licenses','nj.csv',[njHead,nj('19HC000101','Fictionalli'),nj('19HC000102','Fictionova','Master Plumber'),nj('19HC000103','Fictionson')].join('\n')),
    await read('nyc-licenses','nyc.csv',[nycHead,nyc('2001001-DCA','Fictional Heating Inc'),nyc('2001002-DCA','Fictional Painting Inc')].join('\n')),
    await read('ny-filings','ny.csv',[nyHead,ny(9001,'Fictional Heating Inc.'),ny(9002,'Fictional Boiler Works Corp'),ny(9003,'Fictional Florist Inc')].join('\n')),
  ];
  const built=buildFromLists(files);
  assert.deepEqual(built.records.map(r=>r.licenseNo),['19HC000101','19HC000103','2001001-DCA','NYDOS-9002']);
  assert.equal(built.records.find(r=>r.licenseNo==='NYDOS-9002').name,'Fictional Ceo','the CEO named in the filing is the owner');
  assert.equal(built.sources.filings.length,2,'filings stay available to link city licensees');
  assert.deepEqual(built.sources.websites,[]);
  assert.match(built.source,/New Jersey HVACR licensee list, file nj\.csv; New York City DCWP licenses/);
  const lines=built.reports.map(reportLine);
  assert.equal(lines[0],'New Jersey HVACR licensee list: read 3 rows, 2 heating and cooling owners.');
  assert.equal(lines[2],'New York Active Corporations (data.ny.gov): read 3 rows, 2 heating and cooling filings, 1 owner not already on the city list.');
  assert.throws(()=>buildFromLists([files[0],files[0]]),/Choose one file for the New Jersey/);
  assert.throws(()=>buildFromLists([]),/at least one list/);
});

test('a huge file stops keeping rows at the limit and says so',async()=>{
  const rows=Array.from({length:KEEP_LIMIT+3},(_,i)=>ny(i+1,'Fictional Heating '+i));
  const r=await filterRows(stream([nyHead,...rows].join('\n'),65536),lineFilter['ny-filings']);
  assert.deepEqual([r.kept,r.truncated,r.read],[KEEP_LIMIT,true,KEEP_LIMIT+3]);
  assert.match(reportLine({kind:'ny-filings',file:'ny.csv',read:r.read,kept:r.kept,owners:5,skipped:0,truncated:true}),/split the file by county/);
});

test('owners from public lists wait for the attorney; the fictional sample never does',()=>{
  assert.equal(outreachBlock('sample'),null);
  assert.match(outreachBlock('public lists'),/attorney clears outreach/);
  const letters={clearedOn:'2027-01-15',by:'Fictional Counsel LLP',covers:['Letter'],note:'Fictional'};
  assert.equal(outreachBlock('public lists','Letter',letters),null);
  assert.match(outreachBlock('public lists','Email',letters),/cleared printed letters only/);
});
