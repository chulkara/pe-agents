# Agent test sets

Test sets for the local research and recast agents, from the growth plan's first step: measure before changing
prompts, models or training. Every case is fictional (reserved `.example` domains, statements marked as samples).

## What is here

- **`research/`**: 12 companies with 1 to 3 captured pages each, and 44 claims a careful analyst would pull.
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
    - marketing, reviews and homeowner advice.
- **`recast/`**: 12 statements as the agent sees them after text extraction, with 86 figures.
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
    - dotted leaders with a planted figure.
  - **The two known-gap cases:** they hold figures the current citation rules cannot accept, and are reported apart rather than scored. They are `c05` (a statement in thousands) and `c06` (two year columns side by side).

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
- **A perfect case:** every expected item is found and no trap is taken.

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

## Adding cases

- Edit `generate/research_cases.py` or `generate/recast_cases.py` and run it with `python3`. It rewrites the folder.
- `npm test` checks every case:
  - each phrase picks exactly one passage;
  - each expected figure can be cited by the real citation check;
  - each avoided amount is actually printed.
- Use invented names and the `.example` domain only.
