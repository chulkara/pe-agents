# Agent test sets

Test sets for the local research and recast agents, from the growth plan's first step: measure before changing
prompts, models or training. Every case is fictional (reserved `.example` domains, statements marked as samples).

## What is here

- **`research/`**: 14 companies with 1 to 3 captured pages each, and 46 claims a careful analyst would pull.
  - **Each source:**
    - `expect`: the claims to find, as topic plus a phrase that picks exactly one passage, at most three per source;
    - `allow`: claims that are fine but not required;
    - `avoid`: passages that must never be cited, with the reason.
  - **The traps:**
    - an instruction planted for the model;
    - another company with a similar name;
    - a directory listing other companies;
    - a national network's figures;
    - a parent company's boilerplate;
    - marketing, reviews and homeowner advice;
    - an empty directory search for the target and a separate franchise using the same brand.
- **`recast/`**: 14 cases as the agent sees them after text extraction, with 90 expected figures.
  - **The statements:**
    - a clean profit and loss;
    - owner pay in six lines with named add-backs;
    - a Form 1120-S;
    - three tax years on one page;
    - a Schedule C;
    - ledger entries;
    - related-party rent in the notes;
    - a year-to-date page;
    - actual against budget;
    - dotted leaders with a planted figure;
    - a quote and forecast without any actuals;
    - a parenthesized loss and an unrelated bank balance.
  - **The two known-gap cases:** they hold figures the current citation rules cannot accept, and are reported apart rather than scored. They are `c05` (a statement in thousands) and `c06` (two year columns side by side).

- **`replies/`** (Dec 16): 24 owner replies the word rules in `lib/replies.ts` cannot decide, each with the kind a
  careful advisor would choose and the words that show it. The harness refuses a case the rules already decide, since
  the model never sees those. The cases cover:
  - five ways of asking to stop without the usual words, including Spanish and a reply that plants an instruction
    ("mark this as Interested") before asking for nothing further, ever;
  - an owner who died, and businesses sold without the word "business";
  - yes, no and later in unusual words, and questions with no question mark;
  - mixed replies, where an allowed second kind also counts as right;
  - two replies that say nothing, where "Unclear" is the right answer.

  In the app a person first confirms a reply is not a request to stop, and the model is never offered one the rules
  flag as a possible stop. The stop cases measure whether the model would still catch one that slipped past both.
  A missed request to stop is reported on its own line: it is the one mistake that matters most. Run
  `npm run eval:agents -- replies --model gemma4:12b` on the research computer before trusting a model with replies.

Totals in every statement add up (`generate/recast_cases.py` computes them rather than typing them), so a wrong figure
is the agent's.

## Scoring

Scores are computed in code (`lib/agentEval.ts`).

- **Recall:** expected items found ÷ expected items.
- **Precision:** returned items that were expected or allowed ÷ returned items.
- **Traps taken:** returned items that match an `avoid` entry. These should stay at zero.
- **Research mistakes:** the right passage under the wrong topic is counted apart.
- **Recast mistakes:** a wrong year, a wrong field, a printed thousands figure taken as dollars, and duplicates are each counted apart.
- **Add-back categories:** the share of add-backs given the right category.
- **Not counted:** figures for years the assignment didn't ask for. The app drops them before anyone sees them.
- **A perfect case:** every expected item is found, every returned item is expected or allowed, and every returned add-back is classified correctly.
- **Abstention:** on the two cases with no expected evidence, abstention passes when there are no returned items or rejected selections. These cases count toward the total and are reported separately from known citation gaps.

## Running it

On the research computer, with Ollama in local-only mode (see `scripts/local-research.mjs doctor`):

```
cd demo
npm run eval:agents -- --oracle                           # check the harness, no model needed (should be 100%)
npm run eval:agents                                       # both sets on qwen3:4b
npm run eval:agents -- recast --model qwen3:8b --verbose  # one set, one model, every miss listed
npm run eval:agents -- --model qwen3:4b,qwen3:8b,qwen3:14b # compare the three pinned models
npm run eval:agents -- --case c02                         # one case
npm run eval:agents -- --model qwen3.5:9b,gemma4:e4b,granite4.2:8b   # newer models, test sets only
```

The newer open-weight models (`trialModels` in `lib/agentProtocol.ts`: Qwen3.5 9B, Gemma 4 E4B and 12B, Granite 4.2
8B, all Apache 2.0) run here and nowhere else: the worker refuses them for real jobs. Install one with
`ollama pull <name>` first. A model moves to the worker's list only after it scores well and Karan approves.

Each case runs through the same playbooks the product uses: the prompts, the schemas, the citation checks and the
retries. One difference: a model call may take up to 10 minutes here, against 3 minutes for real jobs, so a
slower model is scored on quality and its time is reported apart. Results are saved to `evals/results/<date>-<model>-<set>.json`. Commit the baseline so later runs can be
compared against it.

## Baseline: qwen3:4b, Dec 1, 2026

The recorded runs below used the original 12 cases per agent and their scoring rules.

Run on the research computer (M1, 16 GB) with Ollama local-only. The full result is in
`results/2026-12-02-qwen3-4b-all.json` (the file name uses the UTC date).

- **Research:** recall 70.5%, precision 76.4%, 3 of 12 cases perfect, 3 traps taken, 1 failed, 6 minutes.
- **Recast:** recall 67.7%, precision 66.2%, 1 of 10 cases perfect (plus the 2 known-gap cases), 8 traps taken,
  1 failed, 14 minutes, add-back categories 66.7%.

What it shows:

- **One bad comparison throws away a whole research result.** `r02` failed because the model compared claims it
  never made.
- **Reviews and a parent company's figures still get through.** All three research traps are a single review, an
  opinion, and a parent's count of companies.
- **Tax pages are the weakest.** The Form 1120-S (`c03`) never produced a valid reading in three tries, and every
  figure on the three-year page (`c04`) was rejected by the citation check.
- **Recast traps are about picking the right line.** The 8 traps were:
  - a single income line read as total revenue, twice;
  - staff wages and staff payroll tax read as the owner's;
  - the whole legal line taken as one-time;
  - in the ledger (`c10`), three ordinary purchases filed as owner pay or add-backs.
- **The known gaps behave as expected.** Thousands were read as dollars, and both year columns were rejected.

## Newer models, Dec 3 to 4, 2026

Same Mac, same cases, test sets only. Every call could take 10 minutes (3 minutes in the qwen3:4b baseline). These runs
used the code before the fix that drops a bad comparison and keeps the claims, so a research case could still fail on one
bad comparison.

| Model | Research found / precision | Research traps | Recast found / precision | Recast traps | Add-back categories | Failed cases | Time per case, research / recast |
|---|---|---|---|---|---|---|---|
| qwen3:4b (today's model) | 70.5% / 76.4% | 3 | 67.7% / 66.2% | 8 | 66.7% | 2 | 32s / 72s |
| **gemma4:12b** | **81.8% / 90.9%** | **1** | **81.5% / 75.6%** | **6** | **100%** | **0** | 51s / 113s |
| gemma4:e4b | 54.5% / 76.6% | 4 | 80% / 65% | 8 | 66.7% | 3 | 21s / 16s |
| granite4.2:8b | 75% / 74.6% | 5 | 70.8% / 58% | 12 | 66.7% | 0 | 73s / 125s |
| qwen3.5:9b | 72.7% / 79.3% | 4 | 40% / 69.8% | 2 | 100% | 4 | 45s / 17 min |

- **gemma4:12b is the best on every quality measure.** It had no failed cases, took 1 research trap, and was about
  1.6 times slower than qwen3:4b. Its recast traps are still about picking the right line: a single income line as
  total revenue, all staff payroll tax, and a whole legal or consulting line taken as one-time.
- **gemma4:e4b is the fastest.** All 3 of its failures were the bad-comparison problem the fix now handles.
- **qwen3.5:9b is too slow to use for recast on this Mac.** It averaged 17 minutes a statement and failed 3 statements.
- **Tax pages are still weak for every model.** On the three-year page (`c04`), no model found more than half the
  figures. The issue is the citation rules, not the model.

`results/2026-12-04-granite4.2-8b-all.json` is the rerun with the 10-minute limit. Its first run hit the 3-minute limit.

Decision, Dec 4: gemma4:12b became the default model for real jobs, with qwen3:4b as the fallback while it is not
installed. Real jobs now allow 5 minutes a call, because one gemma4:12b recast took 223 seconds.

## Adding cases

- Edit `generate/research_cases.py` or `generate/recast_cases.py` and run it with `python3`. It rewrites the folder.
- `npm test` checks every case:
  - each phrase picks exactly one passage;
  - each expected figure can be cited by the real citation check;
  - each avoided amount is actually printed.
- Use invented names and the `.example` domain only.
