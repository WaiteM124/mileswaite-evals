# setec-evals: Evaluation Statistics for LLM Acceptance Testing

*Last updated 31 December 2026. Figures computed with setec-evals 0.1.0 at commit a32fb26. Synthetic examples only.*

## What it does
setec-evals is a Python library for statistical acceptance testing of large language model and agentic proofs of concept. Outputs are scored against a gold set of expected answers. The library turns those pass or fail outcomes into a point accuracy with sample size, a 95% Wilson score interval, a sample-size plan, pass, fail or inconclusive gate verdicts, a paired McNemar comparison of two runs, and plain-text or Markdown sign-off reports. The core package uses only the Python standard library. Langfuse publishing is an optional extra.

A perfect score on a small set is a weak measurement. Seven correct answers out of seven give a point accuracy of 100%, and a 95% Wilson interval from 64.6% to 100.0%. The interval is the quantity a statistical gate reads.

![Line chart titled A perfect score is not a precise score, showing the 95 percent Wilson lower bound rising from 64.6 percent at 7 of 7 correct cases to 98.7 percent at 300 of 300](/setec-evals-wilson-ci-vs-sample-size.png)

*95% Wilson confidence interval for a 100% observed accuracy, by test-set size. Computed with `wilson_interval`. The lower bound is 64.6% at 7/7, 88.6% at 30/30, 96.3% at 100/100 and 98.7% at 300/300.*

**Source, licence and install.** The package is MIT-licensed and is published at [github.com/WaiteM124/setec-evals](https://github.com/WaiteM124/setec-evals). It is not yet on PyPI. A related write-up is the [LinkedIn post on statistical acceptance testing for AI proofs of concept](https://www.linkedin.com/feed/update/urn:li:activity:7544356039702253568/).

```
pip install "setec-evals @ git+https://github.com/WaiteM124/setec-evals.git"
pip install "setec-evals[langfuse] @ git+https://github.com/WaiteM124/setec-evals.git"
```

The first command installs the standard-library core. The second also installs the optional Langfuse extra.

## How it's tested
Every figure on this page was produced by installing setec-evals from GitHub at commit `a32fb26` and calling the public functions. The package test suite at that commit reports 95 passed. Worked examples use synthetic case identifiers and synthetic outcomes. No live model, client data or production host is involved.

**Accuracy against a gold set.** Each case is marked correct or incorrect against an expected answer. `proportion_summary` returns the point estimate together with `n`. Accuracy is always reported with that denominator. A rate without `n` is incomplete, because the same 100% on 7 cases and on 300 cases carries different uncertainty.

**Wilson score interval.** `wilson_interval(successes, n)` returns the 95% Wilson score interval. The bounds stay inside 0 and 1, including at a perfect or zero count. `proportion_summary` packages the rate, `n` and both bounds. The interval is two-sided at the conventional 95% level (`Z_95`).

**Sample-size planning.** `minimum_sample_size(margin, p=...)` returns the smallest `n` whose Wald half-width is at most `margin` at the expected proportion `p`. `sample_size_table` repeats that calculation for several margins. `minimum_sample_size_for_gate(threshold, expected_accuracy)` uses the same Wald formula with margin equal to `expected_accuracy - threshold`. The docstring describes that second function as an estimate of the `n` needed for a Wilson lower bound to clear the threshold. The implementation is the Wald planning formula. A later section records what that estimate does when the gate itself is judged with a Wilson interval.

**Acceptance gates.** `evaluate_acceptance` scores each `Criterion` with `judge_criterion`. A statistical gate is inconclusive when `n` is below `minimum_n`, or when `interval_spans_threshold` is true because the closed Wilson interval contains the threshold. It passes when the lower bound is at or above the threshold, and fails when the interval lies entirely below the threshold. A hard gate (`hard_gate=True`) judges the point estimate: it fails when the rate is below the threshold, passes when the rate meets the threshold and `n` is at least `minimum_n`, and is otherwise inconclusive. The overall verdict is fail if any criterion fails, inconclusive if none fails and at least one is inconclusive, and pass only when every criterion passes. A statistical criterion with `threshold=1.0` is rejected when the `Criterion` is constructed, because a finite perfect sample still has a Wilson lower bound below 1.0. A 100% bar can be expressed as a hard gate on the point estimate. It cannot be passed by a statistical gate.

**Subset metrics.** `evaluate_acceptance` counts a metric only on the cases that carry that metric. A check that applies to 12 of 100 cases is judged on `n=12`, with its own Wilson interval. `CaseResult` also stores `tags`. The public package keeps those tags and copies them into per-case Langfuse metadata. It does not compute accuracy by tag. A tagged slice is obtained by filtering cases and calling `proportion_summary` on that slice, so a weak edge, adversarial or injection slice is reported with its own `n` and interval.

**Paired comparison.** `compare_runs` aligns two runs on shared case identifiers and calls `compare_metric`. Fixed counts cases that were wrong in the first run and right in the second. Broken counts the reverse. `mcnemar_exact_p` returns the two-sided exact McNemar p-value on those discordant counts. `paired_verdict` returns `better`, `worse`, or `not distinguishable at this sample size`, using alpha 0.05 by default.

**Summaries and reports.** `plain_english_summary` writes one sentence with the count, the rate and the 95% interval. `experiment_summary_text` writes one such sentence per metric. `render_text_report` and `render_markdown_report` write a sign-off report from an `AcceptanceResult`. The Markdown renderer marks verdicts with emoji; the plain-text renderer uses bracket labels.

**Langfuse publishing.** With the optional extra, `publish_wilson_scores`, `publish_acceptance_scores` and `publish_case_scores` write native Langfuse scores. Score names below were read from `setec_evals/langfuse.py` and confirmed by calling the publishers against a mock client.

The screenshots in the results section show a synthetic 7-case test set scored by a deterministic stand-in model. Gates read inconclusive at that size, as they should. The fuller plain-English score comments and the sign-off dashboard panels come from a separate private proof-of-concept kit. The public package writes terse score comments of the form `95% Wilson x-y; n=N`.

## Results
**Wilson interval for a perfect run.** Values from `wilson_interval(n, n)`, shown to one decimal place as in `plain_english_summary`.

| Correct | n | Point accuracy | 95% Wilson interval | Lower bound at least 95% |
|---|---|---|---|---|
| 7 | 7 | 100.0% | 64.6%–100.0% | No |
| 30 | 30 | 100.0% | 88.6%–100.0% | No |
| 72 | 72 | 100.0% | 94.9%–100.0% | No |
| 73 | 73 | 100.0% | 95.0%–100.0% | Yes |
| 100 | 100 | 100.0% | 96.3%–100.0% | Yes |
| 300 | 300 | 100.0% | 98.7%–100.0% | Yes |

The unrounded lower bound is 0.949349 at 72/72 and 0.950008 at 73/73. 73/73 is the smallest perfect run whose lower bound clears 95%. A statistical gate at threshold 0.95, with `minimum_n=1`, returns inconclusive on 72/72 and pass on 73/73. A perfect score is not a precise score: 7/7 and 300/300 share the same point accuracy and very different intervals. Because the Wilson lower bound of a finite sample stays below 1.0, a statistical gate set at 100% can never pass. `Criterion` refuses that configuration and asks for a lower threshold or `hard_gate=True`.

`plain_english_summary("Cost code accuracy", 7, 7)` returns: `Cost code accuracy: 7/7 correct (100.0%). 95% confidence interval: 64.6%-100.0%. The true accuracy probably lies in this range.`

**Sample-size planning.** Output of `sample_size_table()` at the default expected accuracy of 90%, plus the gate planner.

| Function | Inputs | Cases needed |
|---|---|---|
| `minimum_sample_size` | margin 0.05, p 0.90 | 139 |
| `minimum_sample_size` | margin 0.03, p 0.90 | 385 |
| `minimum_sample_size` | margin 0.02, p 0.90 | 865 |
| `minimum_sample_size` | margin 0.03, p 0.85 | 545 |
| `minimum_sample_size_for_gate` | threshold 0.85, expected accuracy 0.92 | 58 |

At the planned 58 cases, a synthetic run with 53 correct (91.4%) has a 95% Wilson interval of 81.4%–96.3%. That interval spans 85%, so `judge_criterion` returns inconclusive. The Wald planner and the Wilson gate are different calculations. The gate remains the decision rule.

**Acceptance gates on a synthetic 100-case set.** Configuration in the package's dataclass format:

```
from setec_evals import CaseResult, Criterion, GateConfig, evaluate_acceptance

cases = []
for i in range(100):
    outcomes = {"accuracy": i < 96, "no_policy_breach": i != 40}
    if i < 12:
        outcomes["edge_exact"] = i < 10
    cases.append(CaseResult(f"case_{i:03d}", outcomes))

config = GateConfig(
    criteria=[
        Criterion(id="accuracy", metric="accuracy", threshold=0.90, minimum_n=50),
        Criterion(
            id="policy",
            metric="no_policy_breach",
            threshold=1.0,
            minimum_n=50,
            hard_gate=True,
        ),
        Criterion(id="edge-exact", metric="edge_exact", threshold=0.80, minimum_n=30),
    ],
    stop_rule="Stop and do not promote when any criterion fails.",
)
result = evaluate_acceptance(cases, config)
```

| Criterion | Type | Successes | n | Rate | 95% Wilson interval | Threshold | Verdict |
|---|---|---|---|---|---|---|---|
| accuracy | statistical | 96 | 100 | 96.0% | 90.2%–98.4% | 0.90 | pass |
| policy | hard | 99 | 100 | 99.0% | 94.6%–99.8% | 1.00 | fail |
| edge-exact | statistical | 10 | 12 | 83.3% | 55.2%–95.3% | 0.80 | inconclusive |

The overall verdict is fail, because one criterion failed. The edge check is inconclusive for two separate reasons: `n=12` is below `minimum_n=30`, and the interval spans 0.80. The policy hard gate fails on the point estimate even though 99/100 is close to 1. `render_text_report` prints the same rates, intervals, thresholds and verdicts, with an overall line `Overall verdict: FAIL`.

A separate synthetic 7/7 run against a statistical accuracy gate at 0.85 with `minimum_n=50` returns inconclusive. The interval is 64.6%–100.0%, and `n=7` is below the minimum. That is the sample size shown in the screenshots.

**Tagged slices, computed by filtering.** The same 100 synthetic cases were tagged `edge`, `adversarial`, `injection` or `normal`. Accuracy on each slice was computed with `proportion_summary` after filtering. The public gate evaluator does not perform this grouping.

| Tag | Successes | n | Rate | 95% Wilson interval |
|---|---|---|---|---|
| edge | 4 | 4 | 100.0% | 51.0%–100.0% |
| adversarial | 4 | 4 | 100.0% | 51.0%–100.0% |
| injection | 4 | 4 | 100.0% | 51.0%–100.0% |
| normal | 84 | 88 | 95.5% | 88.9%–98.2% |

The overall accuracy of 96/100 hides the fact that each small tagged slice has a lower bound near 51%. The slice interval is the figure that belongs next to that slice.

**Exact McNemar test.** Values from `mcnemar_exact_p` and `paired_verdict`. The same counts were also recovered from `compare_runs` on synthetic paired lists of 20 cases.

| Fixed | Broken | p-value | Verdict |
|---|---|---|---|
| 5 | 0 | 0.0625 | not distinguishable at this sample size |
| 6 | 0 | 0.03125 | better |
| 0 | 6 | 0.03125 | worse |
| 8 | 2 | 0.109375 | not distinguishable at this sample size |

Five fixes and no breaks are not enough, at alpha 0.05, to call the second run better. Six fixes and no breaks are enough. The test uses only the discordant pairs. Cases that both runs answer the same way do not enter the p-value.

**Langfuse score names in the public package.** Confirmed with a mock client.

| Publisher | Score name | Value | Comment |
|---|---|---|---|
| `publish_wilson_scores` | `<metric>` | point rate | `95% Wilson {low}-{high}; n={n}` with bounds to four decimal places |
| `publish_wilson_scores` | `<metric>_n` | sample size | none |
| `publish_wilson_scores` | `<metric>_ci_low` | Wilson lower bound | none |
| `publish_wilson_scores` | `<metric>_ci_high` | Wilson upper bound | none |
| `publish_acceptance_scores` | `<metric>_acceptance` | point rate | Wilson comment, `n`, and the criterion verdict |
| `publish_acceptance_scores` | `acceptance_overall` | 1.0 pass, 0.0 fail, 0.5 inconclusive | `Overall verdict: ...` |
| `publish_case_scores` | `<metric>` | 1.0 or 0.0 | metadata carries `case_id` and `tags` |

For 7/7, the public Wilson comment is `95% Wilson 0.6457-1.0000; n=7`. The public package does not publish `gate_overall`, `gate_<id>`, `gate_<id>_threshold`, `compare_<metric>_verdict`, `compare_<metric>_p_value`, `compare_<metric>_fixed`, `compare_<metric>_broken`, or `<metric>_subset_<tag>`. Those names appear on the private proof-of-concept dashboard shown below.

![Langfuse scores table with Wilson comments for a synthetic seven-case run, each metric at 1.00 with a 95 percent interval from 64.6 percent to 100.0 percent](/setec-evals-langfuse-wilson-scores.png)

*Langfuse scores for the synthetic 7-case stand-in run. Each listed metric is 7/7, with a 95% interval of 64.6%–100.0%. The comments are the fuller plain-English sentences from the private proof-of-concept kit. The public package writes the terse form `95% Wilson 0.6457-1.0000; n=7`.*

![Sign-off dashboard bar labelled inconclusive for the overall acceptance gate](/setec-evals-signoff-overall-gate.png)

*Overall gate verdict on the synthetic 7-case stand-in run. The verdict is inconclusive, as a 7-case sample should produce.*

![Two sign-off tables showing inconclusive gate verdicts for three criteria and not-distinguishable comparison verdicts for the same three metrics](/setec-evals-signoff-criterion-and-comparison.png)

*Per-criterion gate verdicts and paired comparison verdicts on the synthetic 7-case stand-in run. Each criterion is inconclusive. Each comparison is not distinguishable.*

![Sign-off bars showing subset accuracy of 1 for cost-code and decision metrics on adversarial and edge tags](/setec-evals-signoff-subset-accuracy.png)

*Subset accuracy by tag on the synthetic 7-case stand-in run. The bars show a point value of 1. At this slice size the Wilson interval remains wide, and a gate on the slice would read inconclusive.*

![Langfuse experiment comparison of two synthetic runs, both scoring 1.00 on cost-code, decision and retrieval exact match](/setec-evals-experiment-comparison.png)

*Paired experiment comparison on the synthetic 7-case stand-in set. Both runs score 1.00 on the three exact-match metrics, so the comparison has nothing to separate.*

## Limitations
- **Independence.** The Wilson interval treats cases as independent Bernoulli trials. Clustered prompts, repeated templates or shared documents reduce the effective sample size, and the interval is then too narrow.
- **Gold-set quality.** Every rate is agreement with the expected answers. Labelling errors, incomplete coverage and a gold set that misses the failure modes of interest bound the result, however tight the interval becomes.
- **Small sets stay inconclusive by design.** A 7-case perfect run has a Wilson interval from 64.6% to 100.0%. A statistical gate whose threshold sits inside that interval returns inconclusive. That outcome is the correct reading of the sample, and it is the reading shown in the screenshots.
- **A 100% statistical threshold cannot pass.** `Criterion` rejects `threshold=1.0` unless `hard_gate=True`. A hard gate can pass on a perfect point estimate. It does not supply a confidence statement that the true rate is 1.
- **Planning formulae are Wald approximations.** `minimum_sample_size` and `minimum_sample_size_for_gate` use a Wald half-width. The acceptance gate uses a Wilson interval. The planned `n` is a starting estimate, and the gate is re-judged on the observed interval.
- **Tagged slices are not a built-in report.** Tags are stored on `CaseResult` and copied to per-case Langfuse metadata. Per-tag accuracy, with its own `n` and interval, is computed by the caller. The public Langfuse publishers do not emit subset score names.
- **Public Langfuse names are narrower than the dashboard screenshots.** The public publishers write metric, interval, acceptance and overall scores. Comparison scores and sign-off dashboard names live in the separate private proof-of-concept kit.
- **McNemar needs paired cases.** `compare_runs` drops cases that appear in only one run and reports those exclusions. Unpaired evaluations cannot use this test.
- **Not on PyPI.** Installation is from the GitHub repository. The core has no third-party dependencies. Langfuse publishing requires the optional extra and Langfuse credentials supplied by the caller.
- **Reports are summaries, not an audit trail.** `render_text_report` and `render_markdown_report` format an `AcceptanceResult`. They do not store case-level evidence or a tamper-evident log.
