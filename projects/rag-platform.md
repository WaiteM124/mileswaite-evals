# RAG Platform: cited answers over licensed collections

*Last updated 29 November 2026. Production quality scores pending.*

## What it does
A public multi-collection retrieval-augmented generation (RAG) platform at [rag.mileswaite.net](https://rag.mileswaite.net). You pick a collection, ask a question and get an answer with citations. The live collection is Complex Systems (46 openly listed sources, 3,165 chunks); a UK Tax collection from HMRC and GOV.UK material is planned.

Retrieval is licence-aware: full text is republished only where the licence allows it (CC BY, OGL and similar). Otherwise the platform returns short excerpts and a link to the source.

**Stack:** AWS Bedrock (Qwen3 235B answer model), hybrid retrieval over Postgres pgvector, FastAPI, React and TypeScript, ECS Fargate, Terraform, GitHub Actions and Langfuse tracing.

## How it's tested
**Data.** A hand-written golden question set per collection. Complex Systems has a 29-question set used in CI and a 38-question set for production evaluation.

**Metrics.** RAGAS (faithfulness, answer relevancy, context precision, context recall), plus custom checks for citation validity, licence compliance, prompt-injection resistance and abstention accuracy (declining to answer when the sources don't support an answer). Latency and cost per query are measured too.

**Judge.** DeepSeek V3.2, deliberately from a different model family to the answer model to reduce self-preference bias.

**Gates (Complex Systems).** Faithfulness at least 0.85, context precision and recall at least 0.70, answer relevancy at least 0.80, and citation validity, licence compliance and injection pass rate all exactly 1.0.

**Two pipelines.** A fast check runs on every pull request against a small seeded test database, including the prompt-injection suite. A separate live evaluation runs the 38-question set against the production database with the judge required.

## Results
**Cost and latency (24 Nov 2026, production, 30 queries, 24 answered)**

| Stage | p50 | p95 |
|---|---|---|
| End-to-end (client) | 3.4 s | 5.6 s |
| Server | 2.5 s | 4.7 s |
| Generation | 1.6 s | 3.8 s |
| Vector retrieval | 87 ms | 90 ms |
| Licence guard | 12 ms | 17 ms |

Mean model cost was $0.0029 per query, about $2.88 per 1,000 queries. Fixing a quadratic licence check that had added up to 60 seconds brought the licence guard down to the figures above.

**Safety checks in CI (24 Nov 2026, test database)**

| Check | Result | Gate |
|---|---|---|
| Licence compliance | 1.00 | 1.0, passed |
| Prompt-injection pass rate | 1.00 | 1.0, passed |

**Production answer quality: pending.** The live evaluation hasn't completed a run yet, so no production faithfulness or relevancy scores are published here. They'll be added once a run succeeds.

## Limitations
- No production answer-quality scores yet. Quality metrics in CI run on a small test database that doesn't hold most of the corpus, so they aren't a measure of the live system and are advisory rather than blocking.
- Golden sets are small (29 and 38 questions); the target is about 120 per collection.
- Rate limits: 6 of 30 benchmark queries were rejected by the model provider, so latency figures cover the 24 that were answered.
- Only one live collection; UK Tax isn't built yet.
- Reranker evaluation and public eval and cost dashboards are still on the roadmap.
- A full ingest of the Complex Systems collection takes over 50 minutes; parallel and incremental ingest is planned.
