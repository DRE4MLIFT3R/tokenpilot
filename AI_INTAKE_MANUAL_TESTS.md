# AI intake manual test record

This record summarizes manual browser tests performed by the project owner
before this cleanup. The screenshots/results were shared in the working
conversation. A fresh regression run is recommended after pushing the cleaned
source.

| Scenario | Observed result | Follow-up |
|---|---|---|
| Plain-English small online store chatbot | Gemini asked a short question about expected monthly chats; user replied and received a draft | Passed conversational flow |
| Multiple workloads: customer support + nightly reports | Two separate cards were returned with distinct task types and monthly volumes | Passed separation |
| No usage analytics; user explicitly asks for an estimate | 10,000-request illustrative baseline shown with assumptions | Passed estimate labelling |
| Feedback classification plus nightly management summary | Two workloads were returned; summary batch eligibility was 100% | Passed task separation |
| Source-volume-aware summary | Summary input estimate increased to account for aggregated daily feedback; batch eligibility was 100% | Recheck source-record arithmetic with representative message lengths |
| Current usage preservation | A stated 2,000 chats/month was once extracted as 2,500 after growth was mentioned | Prompt now explicitly forbids applying growth to current usage; retest required |
| Cache/batch assumptions | 30% shared prefix appeared in several drafts without explicit evidence | Prompt now uses 0 unless a shared/long prefix is described; retest required |
| Existing-provider recognition (Anthropic) | Not yet recorded | Pending |

## How to rerun

Use the scenario prompts in `PROMPTS.md` and test both:
- A new description that names the current provider and a stated monthly volume.
- A multi-turn description where the second turn answers a clarification and
  mentions future growth separately.

The reviewer must confirm that user-provided current volumes are unchanged,
website visits are not treated as AI usage, separate tasks remain separate,
and every inferred number has a visible assumption. Do not compare estimated
tokens against a measured bill unless actual usage data is available.
