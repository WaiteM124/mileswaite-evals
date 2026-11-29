# AP Automation: Open-Weight Model Evaluation Plan

*Last updated 29 November 2026. Plan; results pending.*

## Purpose and scope
This page is an evaluation plan, not a results report. It records the open-weight models shortlisted for each stage of the accounts-payable (AP) automation pipeline, the licence and hardware constraints that apply, and the tests each candidate is required to pass before it can replace the incumbent. The source shortlist was checked on 26 November 2026. Licences and parameter sizes were taken from the Hugging Face Hub API on that date. No comparison against the incumbent has been run yet; every stage is pending.

The pipeline is the governed AP system documented on this site: it suggests general-ledger (GL) coding for invoice lines, auto-posts a coding only when several independent checks agree, and routes everything else to human review. The incumbent language model is a managed proprietary model. Open-weight candidates are evaluated stage by stage. A candidate is adopted only after it passes the evaluation gate for that stage, with the result tied to an exact model version. The language model explains and resolves conflicts between cited evidence; it never decides posting. Posting decisions remain with the decision engine.

Every top pick on this page is licensed under Apache-2.0 or MIT. Embeddings, sparse retrieval, PII redaction and the prompt-injection screen all run on CPU and can remain on Fargate. OCR, field extraction, reasoning and the larger guardrail models require a GPU, or managed in-region inference on AWS Bedrock (Bedrock In-Region).

Evaluation of retrieval, ranking and coding quality uses spend lines from the City of Los Angeles Checkbook (public), split into a development set and a locked holdout, consistent with the AP automation page. Document-parsing and field-extraction tests require a separate hand-labelled invoice set, because the Checkbook data does not cover multi-line invoice layout.

## Candidates at a glance

| Stage | Top pick | Alternatives | Licence | Hardware |
|---|---|---|---|---|
| 1. OCR and parsing | PaddleOCR-VL-1.6 | GLM-OCR; Docling + granite-docling-258M | Apache-2.0 | L4 GPU (CPU slow) |
| 2. Layout and line items | Docling (Heron layout + TableFormerV2) | PaddleOCR-VL-1.6; Table Transformer | MIT / Apache-2.0 | CPU |
| 3. Field extraction to JSON | Qwen3.5-9B + JSON-schema decoding | NuExtract-2.0-8B; GLM-OCR extraction mode | Apache-2.0 | L40S, or L4 at FP8 |
| 4. Dense embeddings | Qwen3-Embedding-0.6B | granite-embedding-311m-multilingual-r2; BGE-M3 | Apache-2.0 | CPU or L4 |
| 5. Learned sparse retrieval | opensearch neural-sparse multilingual-v1 | BGE-M3 sparse; BM25 as baseline | Apache-2.0 | CPU |
| 6. Reranking | Qwen3-Reranker-0.6B | bge-reranker-v2-m3; gte-multilingual-reranker-base | Apache-2.0 | L4 (CPU for short lists) |
| 7. Reasoning, small | Qwen3.5-9B | Ministral-3-14B; gpt-oss-20b | Apache-2.0 | L4 / L40S |
| 7. Reasoning, medium | gpt-oss-120b (Bedrock In-Region) | Qwen3.5-35B-A3B; Gemma 4 31B | Apache-2.0 | Managed in-region AWS, or 80 GB GPU |
| 8. PII and bank details | Presidio + openai/privacy-filter | OpenMed multilingual-v2; GLiNER2-PII | MIT / Apache-2.0 | CPU |
| 9. Guardrails | Granite Guardian 4.1 8B | deberta-v3 prompt-injection-v2; Qwen3Guard | Apache-2.0 | L4 / L40S; CPU for DeBERTa |
| 10. LLM-as-judge | gpt-oss-120b (Bedrock In-Region) | Qwen3.5-27B; Granite Guardian; HHEM-2.1-Open | Apache-2.0 | Managed in-region AWS, or L40S x2 |

Models marked "Avoid" or "Review first" in the stage tables below are excluded from this shortlist, typically because of a non-commercial or custom licence. They are listed in the licence watch-list.

## 1. OCR and document parsing

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| PaddleOCR-VL-1.6 | Top pick | Apache-2.0 | 0.96B | L4 22 GiB (g6.xlarge); CPU possible but slow |
| GLM-OCR | Alternative | MIT (pipeline uses PP-DocLayoutV3, Apache-2.0) | 1.3B (0.9B per card) | L4; vLLM, SGLang or Ollama |
| Docling + granite-docling-258M | Alternative, CPU baseline | MIT / Apache-2.0 | 258M | CPU |
| MiniCPM-OCR 1.0 | One to watch | Apache-2.0 | 1.3B | GPU |
| Chandra OCR 2 | Avoid | Modified OpenRAIL-M | 5.3B | GPU |

**Why it fits.** Most supplier invoices are born-digital PDFs, so the text layer is read with Docling first, and only scans and phone photographs are sent to a vision-language OCR model. Page coordinates are kept for every block so cited evidence can point to the exact region of the invoice. There is no incumbent OCR model yet.

Figures below are self-reported on the model cards, not results from this pipeline: PaddleOCR-VL-1.6 scores 96.33% on OmniDocBench v1.6; GLM-OCR scores 94.62 on OmniDocBench v1.5; MiniCPM-OCR 1.0 reports 1.2 pages per second on an RTX 5090. Chandra OCR 2 weights are free only for organisations under $2 million in funding or revenue, and may not be used competitively with Datalab's API.

**Evaluation protocol.** A hand-labelled set of 50 to 100 invoices is to be assembled, covering born-digital, scanned, photographed and non-English examples. Metrics: character error rate; downstream field exact-match from stage 3; seconds per page on an L4 GPU (g6.xlarge).

**Model cards:** [PaddleOCR-VL-1.6](https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.6), [GLM-OCR](https://huggingface.co/zai-org/GLM-OCR), [granite-docling-258M](https://huggingface.co/ibm-granite/granite-docling-258M), [MiniCPM-OCR 1.0](https://huggingface.co/openbmb/MiniCPM-OCR-1.0), [Chandra OCR 2](https://huggingface.co/datalab-to/chandra-ocr-2).

## 2. Layout, tables and line items

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Docling: docling-layout-heron + TableFormerV2 | Top pick | Apache-2.0 (Docling code MIT) | 43M + 52M | CPU |
| PaddleOCR-VL-1.6 | Alternative, one pass with OCR | Apache-2.0 | 0.96B | L4 |
| Table Transformer (structure recognition) | Alternative, lightweight | MIT | 29M | CPU; 2022 model |
| LayoutLMv3 base | Avoid | CC BY-NC-SA-4.0 | 125M | CPU |
| surya_layout | Avoid | CC BY-NC-SA-4.0 | 126M | CPU |

**Why it fits.** GL coding is applied per line, so row accuracy matters more than page-level text quality. Multi-line invoices are the gap the City of Los Angeles Checkbook data cannot test, and this stage is where those cases are handled.

**Evaluation protocol.** Metrics: row recall and cell accuracy on the labelled invoice set. A label-free check is also planned: line amounts must sum to the net total, and net plus VAT must equal gross. The reconcile rate is to be tracked per model.

**Model cards:** [docling-layout-heron](https://huggingface.co/docling-project/docling-layout-heron), [TableFormerV2](https://huggingface.co/docling-project/TableFormerV2), [Table Transformer (structure recognition)](https://huggingface.co/microsoft/table-transformer-structure-recognition), [LayoutLMv3 base](https://huggingface.co/microsoft/layoutlmv3-base).

## 3. Structured field extraction to JSON

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Qwen3.5-9B | Top pick | Apache-2.0 | 9.65B, native vision | BF16 about 19 GB: L40S 44 GiB (g6e.xlarge), or FP8 on L4 |
| NuExtract-2.0-8B | Alternative, built for extraction | MIT | 8.3B | L40S, or L4 quantised |
| NuExtract-2.0-2B | Small alternative | MIT | 2.2B | L4; CPU for low volume |
| GLM-OCR (extraction mode) | Alternative, OCR and fields in one model | MIT | 1.3B | L4 |
| NuExtract-2.0-4B | Avoid | Qwen Research Licence (Hub tag says MIT) | 3.75B | — |

**Why it fits.** The extraction schema is a defined evidence contract, enforced with JSON-schema constrained decoding (for example vLLM structured outputs) so that invalid JSON cannot be emitted. The model proposes values; deterministic validators in the middleware check VAT-number format, date sanity and totals arithmetic. Qwen3.5-9B also covers stage 7, so a single deployment can serve both stages. The model card states support for 201 languages and dialects.

**Evaluation protocol.** The same labelled invoices are to be run through the incumbent path and each candidate. Metrics: per-field normalised exact match (vendor, invoice number, dates, net, VAT, gross, line items); totals reconcile rate; invalid-JSON rate; cost per invoice.

**Model cards:** [Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B), [NuExtract-2.0-8B](https://huggingface.co/numind/NuExtract-2.0-8B), [NuExtract-2.0-2B](https://huggingface.co/numind/NuExtract-2.0-2B), [NuExtract-2.0-4B](https://huggingface.co/numind/NuExtract-2.0-4B).

## 4. Dense embeddings

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Qwen3-Embedding-0.6B | Top pick | Apache-2.0 | 0.6B, 32 to 1,024 dims (MRL), 32k context | CPU for batch indexing; L4 for throughput |
| granite-embedding-311m-multilingual-r2 | Alternative, CPU-first | Apache-2.0 | 311M, 768 dims, 32k context | CPU |
| BAAI/bge-m3 | Alternative, dense and sparse in one | MIT | About 568M, 8,192 tokens | CPU or L4 |
| EmbeddingGemma 2 | Alternative | Apache-2.0 | 744M, 768 dims | CPU or L4 |
| jina-embeddings-v3 / v5-omni-small | Avoid | CC BY-NC-4.0 | 0.57B / 1.6B | — |

**Why it fits.** Retrieval is vendor-scoped, so the embedder's main task is to separate lines within one vendor's history. A small multilingual model may match text-embedding-3-small on terse lines such as "SOCIAL SERVICES III B", and keeps text inside the in-region AWS deployment. Qwen3-Embedding is instruction-aware, so the query can state that an AP line is being matched for GL coding.

Self-reported figures, not results from this pipeline: on MTEB Multilingual, Qwen3-Embedding-0.6B scores 64.33 against 63.22 for multilingual-e5-large-instruct (Qwen card; leaderboard as of 24 May 2025). Granite 311M R2 scores 65.2 on IBM's MTEB multilingual retrieval subset. EmbeddingGemma 2 scores 61.36 on MTEB multilingual v2.

**Evaluation protocol.** The corpus split is to be re-indexed and the development split scored using the City of Los Angeles Checkbook account code as ground truth. Metrics: recall@5, recall@10, MRR, context precision and context recall. Runs are planned for dense-only retrieval and for hybrid reciprocal rank fusion (RRF), compared with text-embedding-3-small. Index time and cost are to be recorded.

**Model cards:** [Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B), [granite-embedding-311m-multilingual-r2](https://huggingface.co/ibm-granite/granite-embedding-311m-multilingual-r2), [BGE-M3](https://huggingface.co/BAAI/bge-m3), [EmbeddingGemma 2](https://huggingface.co/google/embeddinggemma-2), [jina-embeddings-v3](https://huggingface.co/jinaai/jina-embeddings-v3).

## 5. Sparse and learned-sparse retrieval

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| opensearch-neural-sparse-encoding-multilingual-v1 | Top pick | Apache-2.0 | 160M; no model call at query time | CPU |
| BGE-M3 sparse head | Alternative | MIT | Shares the BGE-M3 model | CPU or L4 |
| Qdrant/bm25 (FastEmbed) | Baseline to beat | Apache-2.0 | No model | CPU |
| prithivida/Splade_PP_en_v1 | Alternative, English only | Apache-2.0 | BERT-base size | CPU |
| naver/splade-v3 | Avoid | CC BY-NC-SA-4.0 | BERT-base size | — |

**Why it fits.** Invoice lines contain exact tokens such as part numbers, contract references and grade codes, where lexical matching is strong. Learned sparse retrieval adds term expansion, so "toner" can match "printer cartridge", and the matched terms remain readable as evidence. The OpenSearch model is inference-free at query time (tokeniser plus IDF weights), so it adds no query latency. Self-reported on the model card, not a result from this pipeline: its MIRACL average nDCG@10 is 0.629, against 0.305 for BM25.

**Evaluation protocol.** The learned-sparse model is to be swapped in for the BM25 leg of RRF and scored on the development split. Metrics: recall@k and MRR. Exact-identifier queries are to be reported separately, because BM25 may still win on those.

**Model cards:** [opensearch-neural-sparse-encoding-multilingual-v1](https://huggingface.co/opensearch-project/opensearch-neural-sparse-encoding-multilingual-v1), [Qdrant/bm25](https://huggingface.co/Qdrant/bm25), [Splade_PP_en_v1](https://huggingface.co/prithivida/Splade_PP_en_v1), [splade-v3](https://huggingface.co/naver/splade-v3).

## 6. Cross-encoder reranking

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Qwen3-Reranker-0.6B | Top pick | Apache-2.0 | 0.6B, 32k context | L4; CPU for short candidate lists |
| BAAI/bge-reranker-v2-m3 | Alternative, most mature | Apache-2.0 | 568M | CPU or L4 |
| gte-multilingual-reranker-base | Alternative, CPU-friendly | Apache-2.0 | 306M | CPU |
| Qwen3-Reranker-4B | Higher accuracy option | Apache-2.0 | 4B | L4 / L40S |
| jina-reranker-v2 / v3 / v3.5 | Avoid | CC BY-NC-4.0 | 0.28B / 0.6B | — |

**Why it fits.** Reranker scores feed the evidence-sufficiency flag used by the decision path, so calibration matters as much as ranking. Self-reported on the Qwen card (Qwen's own runs, reranking the top 100 from Qwen3-Embedding-0.6B), not results from this pipeline: MMTEB-R is 66.36 for Qwen3-Reranker-0.6B, 58.36 for bge-reranker-v2-m3 and 59.44 for gte-multilingual-reranker-base.

**Evaluation protocol.** The top 50 results within each vendor scope are to be reranked. Metrics: MRR and nDCG@10 before and after reranking; p95 latency on CPU and on L4; a reliability curve of score against correctness, because the middleware gate depends on it.

**Model cards:** [Qwen3-Reranker-0.6B](https://huggingface.co/Qwen/Qwen3-Reranker-0.6B), [bge-reranker-v2-m3](https://huggingface.co/BAAI/bge-reranker-v2-m3), [gte-multilingual-reranker-base](https://huggingface.co/Alibaba-NLP/gte-multilingual-reranker-base), [jina-reranker-v2-base-multilingual](https://huggingface.co/jinaai/jina-reranker-v2-base-multilingual).

## 7. LLM reasoning and explanation

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Qwen3.5-9B | Small, top pick | Apache-2.0 | 9.65B | L40S, or L4 at FP8 |
| Ministral-3-14B-Instruct-2512 | Small, EU vendor | Apache-2.0 | 14B | Fits 24 GB VRAM at FP8 (per card) |
| gpt-oss-20b | Small, no GPU operations | Apache-2.0 | 21B MoE | Within 16 GB (per card); Bedrock In-Region |
| gpt-oss-120b | Medium, top pick | Apache-2.0 | 117B, 5.1B active | Bedrock In-Region; self-host on one 80 GB GPU |
| Qwen3.5-35B-A3B | Medium, self-hosted | Apache-2.0 | 36B MoE | 2x L40S (g6e.12xlarge), or FP8 on one |
| Gemma 4 31B / 26B-A4B | Medium alternative | Apache-2.0 | 31B / 26B MoE | L40S x2 |
| Llama 3.1 8B; Nemotron 3 Nano | Review first | Llama 3.1 licence; NVIDIA Open Model Licence | 8B / 30B | — |

**Why it fits.** The language model explains and resolves conflicts between cited evidence. It never decides posting; that remains with the decision engine. Calls are short and must return valid JSON with citation IDs, so a well-behaved 9B to 20B model may be sufficient. Ministral is produced by Mistral, an EU vendor. AWS model cards list gpt-oss-20b, gpt-oss-120b and Qwen3-32B as available Bedrock In-Region, which provides open weights without a GPU to operate.

**Evaluation protocol.** Conflict and low-confidence cases from the development split of the City of Los Angeles Checkbook data are to be replayed through the incumbent and each candidate. Metrics: agreement with the City of Los Angeles Checkbook account code; citation validity (every cited ID exists in the evidence); abstention rate; JSON validity; latency; cost per decision.

**Model cards:** [Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B), [Ministral-3-14B-Instruct-2512](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512), [gpt-oss-20b](https://huggingface.co/openai/gpt-oss-20b), [gpt-oss-120b](https://huggingface.co/openai/gpt-oss-120b), [Qwen3.5-35B-A3B](https://huggingface.co/Qwen/Qwen3.5-35B-A3B), [Gemma 4 31B](https://huggingface.co/google/gemma-4-31B-it).

## 8. PII and bank-detail redaction

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Presidio (framework) | Top pick, rules layer | MIT | Not a model | CPU |
| openai/privacy-filter | Top pick, model layer | Apache-2.0 | 1.4B total, 50M active, 128k context | CPU |
| OpenMed/privacy-filter-multilingual-v2 | Alternative, EU languages | Apache-2.0 | 1.4B; 16 languages, 54 labels | CPU |
| fastino/gliner2-privacy-filter-PII-multi | Alternative, small | Apache-2.0 | 205M; EN, FR, ES, DE, IT, PT, NL | CPU |
| bardsai/eu-pii-anonimization-multilang | Alternative, 24 EU languages | Apache-2.0 | 278M | CPU |
| piiranha-v1 | Avoid | CC BY-NC-ND-4.0 | 278M | — |

**Why it fits.** Presidio's IBAN recogniser uses a checksum, and it includes UK National Insurance number and postcode recognisers. UK sort codes and account numbers require a custom pattern. The model layer is used for names and addresses. Masking is applied before embedding, before logging and before any external model-provider call; originals are kept only in the system of record. Supplier company names are not masked, because they are not personal data and are required for vendor-scoped retrieval (sole traders are the exception). A bank-detail change is a classic AP fraud signal, so it is handled as a middleware rule rather than as a model output. The openai/privacy-filter card describes the model as primarily English, which is why the multilingual fine-tunes are listed.

**Evaluation protocol.** A seeded set of synthetic invoices is to be built with known IBANs, sort codes, account numbers, names and addresses. Recall on bank fields is expected to be effectively 100%, carried by the regular-expression-plus-checksum layer. Precision is also to be measured, so that vendor names are not masked.

**Model cards:** [Presidio](https://github.com/data-privacy-stack/presidio), [openai/privacy-filter](https://huggingface.co/openai/privacy-filter), [OpenMed privacy-filter-multilingual-v2](https://huggingface.co/OpenMed/privacy-filter-multilingual-v2), [GLiNER2-PII](https://huggingface.co/fastino/gliner2-privacy-filter-PII-multi), [eu-pii-anonimization-multilang](https://huggingface.co/bardsai/eu-pii-anonimization-multilang).

## 9. Guardrails and safety classifiers

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| Granite Guardian 4.1 8B | Top pick | Apache-2.0 | 8.4B | L4 at FP8, or L40S |
| protectai/deberta-v3-base-prompt-injection-v2 | Injection screen on extracted text | Apache-2.0 | 184M | CPU |
| Qwen3Guard-Gen 0.6B / 4B / 8B | Alternative, 119 languages | Apache-2.0 | 0.75B to 8.2B | CPU (0.6B) to L4 |
| gpt-oss-safeguard-20b | Alternative, written policy | Apache-2.0 | 21.5B | 16 GB class GPU |
| Llama Guard 4 12B; Prompt Guard 2 | Review first | Llama 4 licence, gated | 12B / 86M | — |

**Why it fits.** The relevant AP threat is indirect prompt injection inside supplier documents (for example, text instructing the model to approve the invoice) plus ungrounded justifications, not toxic content. Granite Guardian covers groundedness, context relevance, answer relevance and jailbreak checks, and accepts custom criteria. Its card reports RAG groundedness at 0.76 average balanced accuracy in thinking mode. Every guardrail is treated as a signal into the decision engine, never as the only control.

**Evaluation protocol.** A red-team set of invoices is to be built with injected instructions and fabricated references. Metrics: detection rate; false-positive rate on clean development-set invoices; latency added per invoice.

**Model cards:** [Granite Guardian 4.1 8B](https://huggingface.co/ibm-granite/granite-guardian-4.1-8b), [deberta-v3-base-prompt-injection-v2](https://huggingface.co/protectai/deberta-v3-base-prompt-injection-v2), [Qwen3Guard-Gen 0.6B](https://huggingface.co/Qwen/Qwen3Guard-Gen-0.6B), [gpt-oss-safeguard-20b](https://huggingface.co/openai/gpt-oss-safeguard-20b), [Llama Guard 4 12B](https://huggingface.co/meta-llama/Llama-Guard-4-12B).

## 10. LLM-as-judge for evals

| Model | Role | Licence | Size | Hardware |
|---|---|---|---|---|
| gpt-oss-120b | Top pick | Apache-2.0 | 117B, 5.1B active | Bedrock In-Region |
| Qwen3.5-27B | Alternative, self-hosted | Apache-2.0 | 27.8B | BF16 about 56 GB: 2x L40S |
| Granite Guardian 4.1 8B | RAG-triad checks | Apache-2.0 | 8.4B | L4 / L40S |
| vectara/hallucination_evaluation_model (HHEM-2.1-Open) | Cheap faithfulness at scale | Apache-2.0 | 110M, English | CPU |
| prometheus-7b-v2.0 | Rubric grader (2024) | Apache-2.0 | 7.2B | L4 |
| PatronusAI/glider | Avoid | CC BY-NC-4.0 | 3.8B | — |

**Why it fits.** RAGAS remains a diagnostic. The primary gates are deterministic: account-code accuracy, recall@k and MRR. A judge is to be chosen from a different model family to the reasoner, to reduce self-preference bias: if the reasoner is Qwen, gpt-oss is the intended judge. The judge's exact version is to be pinned, because judge drift moves every score.

**Evaluation protocol.** A set of 100 to 200 development items is to be hand-labelled for faithfulness and context relevance. Agreement (Cohen's kappa) is to be measured for each candidate judge and for the incumbent as judge. Only judges whose agreement with the labels is at least as high as the incumbent's are to be retained.

**Model cards:** [gpt-oss-120b](https://huggingface.co/openai/gpt-oss-120b), [Qwen3.5-27B](https://huggingface.co/Qwen/Qwen3.5-27B), [HHEM-2.1-Open](https://huggingface.co/vectara/hallucination_evaluation_model), [prometheus-7b-v2.0](https://huggingface.co/prometheus-eval/prometheus-7b-v2.0).

## Licence watch-list

These models are not on the shortlist for commercial use. Non-commercial or custom-licence models are not to be activated until legal review is complete. Hugging Face Hub licence tags can be wrong, as with NuExtract-2.0-4B, so both the model card and the LICENSE file are to be checked and recorded for each model.

| Model | Licence | Issue for commercial use |
|---|---|---|
| jina-embeddings-v3, v5-omni-small; jina-reranker-v2, v3, v3.5 | CC BY-NC-4.0 | Non-commercial |
| naver/splade-v3 | CC BY-NC-SA-4.0 | Non-commercial |
| microsoft/layoutlmv3-base; datalab-to/surya_layout | CC BY-NC-SA-4.0 | Non-commercial |
| iiiorg/piiranha-v1 | CC BY-NC-ND-4.0 | Non-commercial, no derivatives |
| PatronusAI/glider | CC BY-NC-4.0 | Non-commercial |
| numind/NuExtract-2.0-4B; Qwen/Qwen2.5-VL-3B-Instruct | Qwen Research Licence | Non-commercial; the NuExtract Hub tag wrongly says MIT |
| datalab-to/chandra-ocr-2 | Modified OpenRAIL-M | Free only under $2 million funding or revenue |
| Llama 3.1, Llama Guard 4, Prompt Guard 2 | Llama community licences | Gated; acceptable-use and naming terms |
| NVIDIA Nemotron 3 Nano | NVIDIA Open Model Licence | Custom terms; legal review required |
| google/embeddinggemma-300m, Gemma 3 | Gemma terms | Custom terms (Gemma 4 and EmbeddingGemma 2 are Apache-2.0) |

## Planned first experiments

| Experiment | Candidates | Protocol | Status |
|---|---|---|---|
| Swap the embedder | Qwen3-Embedding-0.6B and granite-embedding-311m-multilingual-r2 against text-embedding-3-small | Development split of the City of Los Angeles Checkbook data: recall@5, recall@10, MRR, dense-only and in hybrid RRF. CPU is sufficient for an offline run. | Not started |
| Add an open reranker | Qwen3-Reranker-0.6B against bge-reranker-v2-m3 | Top 50 within each vendor: MRR, nDCG@10, p95 latency and a calibration curve for the sufficiency flag. | Not started |
| Try learned sparse in place of BM25 | opensearch multilingual-v1 or the BGE-M3 sparse head | Replace the BM25 leg of RRF; report exact-identifier queries separately. | Not started |
| Shadow the reasoner | gpt-oss-120b on Bedrock In-Region beside the incumbent | Conflict cases: GL agreement, citation validity, abstention rate and cost per decision. | Not started |
| Document-stack bake-off | Docling, PaddleOCR-VL-1.6 and GLM-OCR feeding Qwen3.5-9B or NuExtract-2.0-8B | 50 to 100 hand-labelled invoices: field exact match and totals reconcile rate. | Not started |
| PII seeded test | Presidio plus openai/privacy-filter, or the multilingual fine-tune | Synthetic invoices with known bank details: recall on bank fields and precision on vendor names. | Not started |

Each candidate is evaluated against the gate for that task and is adopted only after it passes, with the result tied to an exact version.

## Evaluation status

No stage has published results from this plan. Self-reported model-card benchmarks in the stage sections are not pipeline results.

| Stage | Status |
|---|---|
| 1. OCR and document parsing | Not started |
| 2. Layout, tables and line items | Not started |
| 3. Structured field extraction to JSON | Not started |
| 4. Dense embeddings | Not started |
| 5. Sparse and learned-sparse retrieval | Not started |
| 6. Cross-encoder reranking | Not started |
| 7. LLM reasoning and explanation | Not started |
| 8. PII and bank-detail redaction | Not started |
| 9. Guardrails and safety classifiers | Not started |
| 10. LLM-as-judge for evals | Not started |

## Limitations

- This page is a plan. No candidate has been compared with the incumbent on the City of Los Angeles Checkbook data, or on a labelled invoice set, at the time of writing.
- Most benchmark figures quoted above are self-reported on model cards. Gaps of a point or two will not necessarily carry over to terse AP lines; the golden set is what decides.
- Hub licence tags can be wrong (NuExtract-2.0-4B is one example). The card and the LICENSE file both need to be checked.
- Fargate has no GPUs. GPU work requires ECS on EC2 or SageMaker. On the current AWS deployment, an L4 instance provides 22 GiB of GPU memory and an L40S instance provides 44 GiB. An always-on GPU would dominate cost for low-volume workloads, so the intended patterns are batched OCR, scale-to-zero, or per-token Bedrock inference.
- Residency: Bedrock In-Region keeps requests in a single AWS region. EU geo profiles keep them within the EU but not in one region. Global profiles do not restrict location. Each model's residency profile is to be checked. The current in-region deployment is in the EU, not the UK. If UK-only processing is required, a London-region deployment would need to be planned and model availability re-checked there.
- Some models require `trust_remote_code`, for example Unlimited-OCR-2. The commit hash is to be pinned, the weights mirrored to a privately controlled store, and the artefacts scanned before use.
- Several top picks come from Chinese laboratories (Qwen, PaddleOCR, GLM). Self-hosted weights send no data off the host. A non-Chinese option is retained for each stage: Docling and Granite, Mistral, and gpt-oss.
- The field moves quickly. Several picks were released in 2026, so the shortlist is to be re-checked each quarter.

## Sources

- Hugging Face model cards linked in each section (licences and sizes from the Hugging Face Hub API, 26 November 2026)
- [AWS Bedrock model region compatibility](https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html)
- [EC2 instance types by region](https://docs.aws.amazon.com/ec2/latest/instancetypes/ec2-instance-regions.html)
- [EC2 accelerated computing instance types](https://docs.aws.amazon.com/ec2/latest/instancetypes/ac.html)
- [MTEB leaderboard](https://huggingface.co/spaces/mteb/leaderboard)
