// Stand-in for Python with Docling in browser tests: "-c import docling" succeeds, and reading any PDF returns one
// fictional Form 1120-S page as Docling would. Not for real use. Fictional figures only.
const args=process.argv.slice(2);
if(args[0]==='-c')process.exit(0);
const page=['FICTIONAL SAMPLE, NOT REAL TAX DATA','| Form 1120-S | U.S. Income Tax Return for an S Corporation |','For calendar year 2025 or tax year beginning',
  '| 1a | Gross receipts or sales | 1a | 3,150,000 |','| 2 | Cost of goods sold | 2 | 1,700,000 |','| 3 | Gross profit | 3 | 1,450,000 |',
  '| 7 | Compensation of officers | 7 | 160,000 |','| 13 | Interest | 13 | 9,000 |','| 14 | Depreciation | 14 | 41,000 |','| 21 | Ordinary business income (loss) | 21 | 371,000 |'].join('\n');
process.stdout.write(JSON.stringify({engine:'docling',ocr:'ocrmac',pages:[{page:1,text:page}]}));
