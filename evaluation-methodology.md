# Evaluation Methodology

*How every project on this site is tested, and how to read the results.*

## Why this site exists
Most AI demos show what works. These pages show how each system is tested, what the numbers actually are, and where it still falls short. Every project uses the same format: what it does, how it's tested, results and limitations.

## Principles
**Evaluation comes first.** Each system has a fixed test set and agreed thresholds before results are reported, so numbers can't be tuned after the fact.

**Gates, not just scores.** Where a check matters for safety or correctness, it is a gate: if it fails, the change doesn't ship. Checks that are useful but noisy, such as LLM-judged quality scores, are reported as diagnostics and labelled that way.

**Humans stay in control.** Systems act on their own only when several independent checks agree. Anything uncertain goes to a person, and decisions are logged so they can be audited.

**Weak spots are published.** Every page lists its limitations alongside its results, including metrics that are low and work that isn't built yet.

## How tests are built
- **Fixed, versioned test sets.** Hand-written golden question sets or held-out public data, checked into the repository with the code.
- **Locked holdouts.** Where a holdout set exists, the harness refuses to evaluate on it during development, and tests guard against leakage between sets.
- **Reproducible fast checks.** A cheap, deterministic run on every pull request catches regressions without spending on model calls.
- **Slower live checks.** Separate runs against real models and real data measure answer quality, latency and cost.

## Metrics used
- **RAGAS** for retrieval and answer quality: faithfulness (is the answer supported by the retrieved sources), answer relevancy, context precision and context recall.
- **Custom checks** where a project needs them, such as citation validity, licence compliance, prompt-injection resistance, abstention accuracy and decision precision.
- **Operational measures**: latency percentiles (p50 and p95) and cost per query.

## LLM-as-judge
Some scores are graded by a language model. Where possible the judge comes from a different model family to the system being tested, to reduce self-preference bias. Judge scores are indicative rather than definitive, and are reported with confidence intervals where the sample allows.

## How to read the results
- Every result has a date and says what data it ran on.
- Results from test databases or synthetic stand-ins are labelled as such and never presented as live performance.
- If a result doesn't exist yet, the page says "pending" rather than showing a placeholder.
- All evaluation uses public or openly licensed data. No client data appears on this site.
- Statistical acceptance methods for LLM sign-off, including Wilson intervals, sample-size planning, pass/fail/inconclusive gates and paired McNemar comparisons, are documented on the [setec-evals](/projects/setec-evals/) page.
