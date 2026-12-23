# AP Automation: GL Embedding Fine-Tuning (Stage 1)

*Last updated 23 December 2026. Evaluated on public data only. Stage 1 of 3 in the AP fine-tuning progression.*

## What it does
A domain-adapted, open-weight embedding model (`bge-small-checkbook-la-gl`) fine-tuned to retrieve historically coded general-ledger (GL) invoice lines for the accounts-payable automation platform. It is exported to ONNX and served in-process on CPU, replacing hosted embedding API calls while keeping the platform's governed decision engine and tamper-evident audit trail unchanged.

This is Stage 1 of a three-stage fine-tuning progression for AP automation, ahead of a fine-tuned ONNX cross-encoder reranker (Stage 2) and a QLoRA 7B AP coder (Stage 3).

**Companion write-up:** [Fine-tuning a GL embedding model with £0 training compute and CPU ONNX serving](https://www.linkedin.com/pulse/fine-tuning-gl-embedding-model-0-training-compute-serving-waite-xr2le/)

**Model & runtime:** `BAAI/bge-small-en-v1.5` base (33M parameters, 384 dimensions, `max_seq_length: 128`, CLS pooling with L2 normalisation), exported to ONNX (`model.onnx`, 133.82 MB bundle, SHA256 `6e1f9cd6df80cf207c46217491816e54740d94f26029cf7ab011f2f6819d2db0`), registered in Model Lab as `local/bge-small-checkbook-la-gl` (`runtime: onnx`, `stage: lab`, `endpoint_status: ready`).

## How it's tested
**Training & validation split.** Fine-tuned with hard-negative `MultipleNegativesRankingLoss` on 4,181 triplets constructed from City of Los Angeles Checkbook public spend lines (July–November 2025). Epoch 2 was selected strictly on the December 2025 validation split. Training took approximately 4 minutes on a free Colab T4 GPU (£0 in training compute; this figure applies strictly to training compute, not engineering time, infrastructure, or ongoing operations).

**Holdout discipline.** All reported metrics are evaluated on the January–February 2026 development split (4,449 invoice lines against a 14,433-line corpus) with holdout access disabled in the evaluation harness (`holdout_read: false`). The sealed post-June holdout remains untouched until the full fine-tuning stack is complete.

**Evaluation layers.**
- **Offline kNN retrieval lift:** Compares the base model and the fine-tuned model on the same 4,449-line development split using weighted kNN Top-1, weighted kNN Top-5, Recall@10, and MRR@10.
- **ONNX numerical parity & CPU latency:** Verifies numerical equivalence between PyTorch and ONNX outputs over 512 development lines, and benchmarks single-item and batch-32 inference latency on an 8-core Linux CPU.
- **Model Lab stored retrieval suite:** Runs the full 4,449-query / 14,433-corpus retrieval evaluation through the live Model Lab runtime and records raw unweighted retrieval metrics and drift (PSI) to Grafana telemetry.

## Results
**Offline DEV retrieval lift (4,449 invoice lines, 14,433 corpus)**

| Metric | Base (`bge-small-en-v1.5`) | Fine-tuned (`bge-small-checkbook-la-gl`) | Change |
|---|---|---|---|
| kNN weighted Top-1 | 80.85% | 83.01% | +2.16 pp |
| kNN weighted Top-5 | 80.87% | 83.52% | +2.65 pp |
| Recall@10 | 95.01% | 95.71% | +0.70 pp |
| MRR@10 | 0.8585 | 0.8750 | +0.0165 |

**ONNX export parity & 8-core Linux CPU serving**

| Check | Result | Notes |
|---|---|---|
| Max absolute difference (PyTorch vs ONNX, 512 DEV lines) | `2.09e-7` | Numerical parity verified |
| Min cosine similarity (PyTorch vs ONNX, 512 DEV lines) | `0.99999988` | Numerical parity verified |
| Single-item CPU latency (ONNX) | 3.86 ms | vs 8.04 ms PyTorch (2.1× faster) |
| Batch-32 CPU latency (ONNX) | 105.7 ms | 3.30 ms per item |

**Model Lab stored retrieval evaluation (23 December 2026, raw unweighted, 4,449 queries / 14,433 corpus)**

- **Model ID:** `lab.3441fcbf219a27bd` (`local/bge-small-checkbook-la-gl`)
- **Eval Run ID:** `9a616f0ad5add9b6bec90833dfcf5b74` (`suite: retrieval`, `status: completed`, `passed: true`, `max_psi_dev: 0.0`, elapsed `488.9 s`)

| Metric | Score |
|---|---|
| Top-1 (`recall@1` / `precision@1`) | 0.8036 (80.36%) |
| `recall@5` | 0.9359 |
| `precision@5` | 0.7857 |
| `recall@10` | 0.9564 |
| `precision@10` | 0.7640 |
| `mrr` | 0.8603 |
| `ndcg@10` | 0.8807 |

![Model Lab Grafana telemetry showing the Model Leaderboard, Evaluation Runs, Model Drift vs Committed Baseline, PSI by drift source, Promotion Lifecycle, and Requested stage counts](/ap-gl-embedding-grafana.png)

*Live Model Lab Grafana telemetry for evaluation run `9a616f0ad5add9b6bec90833dfcf5b74` (`passed: true`, `max_psi_dev: 0`).*

## Limitations
- **Public development split only.** All metrics come from the City of Los Angeles Checkbook January–February 2026 development split. The sealed post-June holdout has not been read, and no live production invoice traffic has been scored with this model yet.
- **Tenant-specific adaptation required.** Charts of accounts, vendor naming conventions, and coding policies vary by organisation; each tenant still requires domain-specific fine-tuning on its own historical ledger data.
- **Compute cost scope.** The £0 figure applies strictly to training compute on a free Colab T4 GPU. It excludes engineering time, evaluation infrastructure, Phase 1 ERP connector work, and ongoing operational costs.
- **Stage 1 of 3.** This evaluation covers dense retrieval only. End-to-end auto-post precision and coverage will be re-evaluated once the fine-tuned ONNX cross-encoder reranker (Stage 2) and QLoRA 7B AP coder (Stage 3) are integrated.
- **Lab stage only.** The model is registered in `lab` stage and has not been promoted to production routing (`decides_route: false`).
