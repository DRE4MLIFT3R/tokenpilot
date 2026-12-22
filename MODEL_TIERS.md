# Model quality tiers

The engine maps each model to a task-specific tier in
`src/data/model-tiers.ts`. The scale in `src/lib/pricing-policy.ts` is:

- **1 — Budget:** eligible for the "cheapest that works" requirement.
- **2 — Balanced:** eligible for budget and balanced requirements.
- **3 — Frontier:** eligible for all three quality requirements.

The values below are engineering heuristics, not benchmark scores. They are
used as a transparent planning filter and should be reviewed against current
independent evaluations and provider documentation before launch.

| Provider / model | Chat | Classification | Summarization | Code generation | RAG | Agentic | Reference |
|---|---:|---:|---:|---:|---:|---:|---|
| OpenAI GPT-6.3 Astra | 3 | 3 | 3 | 3 | 3 | 3 | [OpenAI model selection](https://developers.openai.com/api/docs/guides/model-selection) |
| OpenAI GPT-6.2 Sol | 2 | 2 | 2 | 2 | 2 | 2 | [OpenAI model selection](https://developers.openai.com/api/docs/guides/model-selection) |
| OpenAI GPT-6 Luna | 1 | 2 | 1 | 1 | 1 | 1 | [OpenAI model selection](https://developers.openai.com/api/docs/guides/model-selection) |
| Anthropic Claude Fable 5.2 | 3 | 3 | 3 | 3 | 3 | 3 | [Claude model selection](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic Claude Opus 5.5 | 3 | 3 | 3 | 3 | 3 | 3 | [Claude model selection](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic Claude Sonnet 5.5 | 2 | 2 | 2 | 2 | 2 | 2 | [Claude model selection](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic Claude Haiku 5.5 | 1 | 2 | 1 | 1 | 1 | 1 | [Claude model selection](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google Gemini 4 Carbon | 3 | 3 | 3 | 3 | 3 | 3 | [Gemini 4 Carbon](https://aistudio.google.com/models/carbon) |
| Google Gemini 4 Neon | 2 | 2 | 2 | 3 | 2 | 3 | [Gemini 4 Neon](https://aistudio.google.com/models/neon) |
| Google Gemini 3.5 Flash-Lite | 1 | 2 | 2 | 1 | 1 | 1 | [Gemini pricing/model](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) |
| Mistral Large 4 | 2 | 2 | 2 | 3 | 2 | 3 | [Mistral Large 4](https://mistral.ai/news/mistral-large-4-oss/) |
| Mistral 5 Flash | 2 | 2 | 2 | 2 | 2 | 2 | [Mistral 5](https://mistral.ai/news/mistral-5/) |
| Mistral 5 Nano | 1 | 2 | 1 | 1 | 1 | 1 | [Mistral 5](https://mistral.ai/news/mistral-5/) |
| DeepSeek V4 Pro | 2 | 2 | 2 | 3 | 2 | 3 | [DeepSeek news](https://api-docs.deepseek.com/news/news260813/) |
| DeepSeek V4.1 Flash | 2 | 2 | 2 | 2 | 2 | 2 | [DeepSeek news](https://api-docs.deepseek.com/news/news260813/) |
| Together Kimi K3.1 Pro | 2 | 2 | 2 | 3 | 2 | 3 | [Together Kimi K3.1 Pro](https://www.together.ai/blog/kimi-k3-1-pro-api) |
| Together GLM 5.3 | 2 | 2 | 2 | 3 | 2 | 3 | [Together GLM 5.3](https://www.together.ai/models/glm-5-3) |
| Together MiniMax M3.1 Flash | 1 | 1 | 1 | 2 | 1 | 2 | [Together MiniMax M3.1 Flash](https://www.together.ai/models/minimax-m3-1-flash) |

## Judgment and limitations

- A provider's model-selection guide informs the profile but does not
  independently prove each of the six tier assignments.
- The current tier values are manually authored and should be validated with
  benchmark/task data relevant to the target use case.
- Routing and model downgrade decisions only use candidates that meet the
  selected tier. If a candidate has no profile entry, it is not eligible.
- Do not describe these tiers as objective or universally comparable model
  rankings.
