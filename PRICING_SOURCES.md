# Pricing sources

All prices below are copied from `src/data/models.ts`. The source code sets
`PRICING_DATE = 2026-12-18`. Values are USD per 1 million tokens. This document
records the code's sources and values; it does not assert that the providers
still charge these rates on the date you submit. Recheck each official source
before public launch or a hiring submission.

| Provider | Model | Input | Output | Cache read | Cache write | Notes |
|---|---|---:|---:|---:|---:|---|
| OpenAI | GPT-6.3 Astra | $8.00 | $40.00 | $0.40 | $10.00 | Short-context standard pricing |
| OpenAI | GPT-6.2 Sol | $2.00 | $10.00 | $0.10 | $2.50 | Short-context standard pricing |
| OpenAI | GPT-6 Luna | $0.10 | $0.50 | $0.01 | $0.125 | Short-context standard pricing |
| Anthropic | Claude Fable 5.2 | $8.00 | $40.00 | $0.20 | $10.00 | |
| Anthropic | Claude Opus 5.5 | $4.00 | $20.00 | $0.20 | $5.00 | |
| Anthropic | Claude Sonnet 5.5 | $2.00 | $10.00 | $0.10 | $2.50 | |
| Anthropic | Claude Haiku 5.5 | $0.10 | $0.50 | $0.01 | $0.125 | Base rates apply up to 100k input tokens |
| Google | Gemini 4 Carbon | $4.00 | $20.00 | $0.20 | — | |
| Google | Gemini 4 Neon | $3.00 | $15.00 | $0.15 | — | |
| Google | Gemini 3.5 Flash-Lite | $0.30 | $2.50 | $0.03 | — | Explicit cache storage may incur additional charges |
| Mistral | Mistral Large 4 | $0.70 | $2.10 | $0.07 | — | |
| Mistral | Mistral 5 Flash | $0.21 | $0.60 | $0.025 | — | |
| Mistral | Mistral 5 Nano | $0.105 | $0.30 | $0.0125 | — | |
| DeepSeek | DeepSeek V4 Pro | $1.32 | $3.96 | $0.044 | — | Peak pricing in source data |
| DeepSeek | DeepSeek V4.1 Flash | $0.30 | $1.20 | $0.006 | — | Peak pricing in source data |
| Together AI | Kimi K3.1 Pro | $2.00 | $10.00 | $0.20 | — | |
| Together AI | GLM 5.3 | $1.26 | $3.96 | $0.234 | — | |
| Together AI | MiniMax M3.1 Flash | $0.15 | $0.60 | $0.015 | — | |

## Official provider pricing URLs

- OpenAI: https://platform.openai.com/pricing
- Anthropic: https://platform.claude.com/docs/en/about-claude/pricing
- Google: https://aistudio.google.com/docs/pricing
- Mistral: https://docs.mistral.ai/inference/pricing
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing/
- Together AI: https://www.together.ai/pricing

## Interpretation notes

- The engine uses the numeric values in `src/data/models.ts`, not this
  Markdown table, as its executable pricing catalogue.
- Cache-read/write values are not present for every provider/model. A dash
  means no write price is represented in the current model catalogue; it is
  not proof that the provider offers no caching feature.
- DeepSeek's source rows are marked "Peak pricing"; the pricing policy applies
  its peak/off-peak assumptions separately.
- Confirm context-window tiers, regional differences, batch discounts,
  caching eligibility and any minimum charges on the provider's current
  official page before relying on an estimate.
