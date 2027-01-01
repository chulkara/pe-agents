// The fictional sample intake for Russo Heating & Air (Pat Russo), shown in the one-tap sample
// portal. Everything here is invented. The deterministic locator below stands in for the local
// model: it returns where each field sits in the fictional pages, and the pipeline verifies every
// excerpt the same way it verifies a real model's. The 2025 tax return deliberately states revenue
// a little under the profit and loss, so the sample shows the auditor catching a real conflict,
// and the personal vehicle add-back has no line in the records, so the checklist asks for paperwork.
import {runIntake,type FieldProposal,type IntakeFile,type IntakeRun} from './intakePipeline.ts';

export const intakeSampleFiles:IntakeFile[]=[
  {fileId:'pl-2025',name:'pl-2025.pdf',kind:'pl',pages:[
    {page:1,text:'Russo Heating & Air\nProfit and loss, January to December 2025\nTotal revenue 2,600,000\nMaintenance agreement revenue 780,000\nWages and payroll 690,000\nOne-time legal settlement 40,000\nNet profit 243,000'},
  ]},
  {fileId:'tax-2025',name:'tax-return-2025.pdf',kind:'tax',pages:[
    {page:1,text:'Form 1120-S, 2025\nRusso Heating & Air Inc'},
    {page:2,text:'2025 Gross receipts or sales 2,534,000'},
    {page:3,text:'2025 Compensation of officers 168,000\nSalaries and wages 522,000'},
  ]},
  {fileId:'bank-2025',name:'bank-statements-2025.pdf',kind:'bank',pages:[
    {page:1,text:'Business checking statement, 2025\nTotal deposits January to June 1,248,000'},
    {page:2,text:'Business checking statement, 2025\nTotal deposits July to December 1,297,000'},
  ]},
];

/** The add-backs Pat states, as in the sample sale: the settlement has a line, the vehicle does not. */
export const intakeSampleAddBacks=[{item:'One-time legal settlement',amount:40000},{item:'Personal vehicle',amount:12000}];

/** Stands in for the local model: locates fields on the fictional pages, deterministically. */
export function sampleLocate(f:IntakeFile):FieldProposal[]{
  const y=2025;
  if(f.fileId==='pl-2025')return [
    {field:'revenue',label:'Total revenue',amount:2600000,year:y,page:1,excerpt:'Total revenue 2,600,000'},
    {field:'maintenanceRevenue',label:'Maintenance agreement revenue',amount:780000,year:y,page:1,excerpt:'Maintenance agreement revenue 780,000'},
    {field:'payroll',label:'Wages and payroll',amount:690000,year:y,page:1,excerpt:'Wages and payroll 690,000'},
    {field:'ownerAddBack',label:'One-time legal settlement',amount:40000,year:y,page:1,excerpt:'One-time legal settlement 40,000'},
  ];
  if(f.fileId==='tax-2025')return [
    {field:'revenue',label:'Gross receipts or sales',amount:2534000,year:y,page:2,excerpt:'Gross receipts or sales 2,534,000'},
    {field:'officerComp',label:'Compensation of officers',amount:168000,year:y,page:3,excerpt:'Compensation of officers 168,000'},
    {field:'payroll',label:'Salaries and wages',amount:522000,year:y,page:3,excerpt:'Salaries and wages 522,000'},
  ];
  if(f.fileId==='bank-2025')return [
    {field:'deposits',label:'Total deposits January to June',amount:1248000,year:y,page:1,excerpt:'Total deposits January to June 1,248,000'},
    {field:'deposits',label:'Total deposits July to December',amount:1297000,year:y,page:2,excerpt:'Total deposits July to December 1,297,000'},
  ];
  return [];
}

/** The whole sample pipeline run, computed fresh each time the sample portal opens. */
export function sampleIntake():IntakeRun{
  return runIntake(intakeSampleFiles,2025,sampleLocate,{businessName:'Russo Heating & Air',region:'Central New Jersey',approver:'Karan',statedAddBacks:intakeSampleAddBacks});
}
