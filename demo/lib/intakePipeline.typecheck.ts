// Compile-time guard, checked by `tsc --noEmit` and imported by nothing: the draft and the
// checklist take only an audited Reconciliation, never raw extractions, so the memorandum can
// never be written from figures the auditor has not reconciled.
import {draft,flagGaps,type ExtractedFields} from './intakePipeline.ts';

declare const rawExtractions:ExtractedFields;
// @ts-expect-error the draft only accepts an audited reconciliation, never raw extractions
void draft(rawExtractions,{businessName:'Fictional',region:'Fictional',approver:'Someone'});
// @ts-expect-error the checklist only accepts an audited reconciliation, never raw extractions
void flagGaps(rawExtractions);
