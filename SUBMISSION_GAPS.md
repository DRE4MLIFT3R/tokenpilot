# Submission gaps — honest status

This file tracks assignment items that are not evidenced by the current source
archive. Do not treat this project as submission-complete until these are
resolved and verified.

## Required evidence still needed

- [ ] `RETRO.md`: write this from the developer's actual experience. The brief
  requires five detailed answers; do not invent personal reflection.
- [ ] `CUSTOMER_CONVERSATIONS.md`: conduct and document three real 10–15 minute
  conversations with people who pay for LLM APIs. Do not fabricate names,
  quotes, spend or interviews.
- [ ] `GTM.md`: target role/stage, acquisition channel, first 100 users and
  week-one metrics.
- [ ] `UNIT_ECONOMICS.md`: state assumptions and show customer value, CAC,
  conversion and ARR math.
- [ ] `LANDING_COPY.md`: headline, subheadline, CTA, labelled mock social proof
  and five FAQs.
- [ ] `METRICS.md`: North Star metric, input metrics, instrumentation and
  decision threshold.
- [ ] `BUILD_LOG.md`: currently has a Day 1 entry only. Add the remaining days
  honestly from actual work records; never backdate or invent hours.
- [ ] README: add the final deployed URL and a demo-video link when available.
- [ ] Verify Lighthouse mobile thresholds on the deployed site: Performance
  >=85, Accessibility >=90, Best Practices >=90.
- [ ] Verify email lead capture and transactional email. The current report
  sharing documentation explicitly states that email capture is not included.
- [ ] Revalidate every provider price and quality-tier source against official
  pages before submission. `PRICING_SOURCES.md` records source URLs and the
  source-code check date; it is not a claim that prices were rechecked today.
- [ ] Run the complete CI workflow on GitHub and confirm green checks.
- [ ] Verify the hosted Supabase migrations and public report preview after
  deployment.

## Already present in this source tree

- Multi-workload form and model catalogue for six providers.
- Plain-English Gemini intake, schema validation, inferred-field review and
  manual fallback.
- Deterministic cost, optimization, routing and recommendation engines.
- Public report routes and restricted storage implementation.
- AI usage guard, per-IP controls and daily budget migration.
- Existing automated unit/regression tests plus this cleanup's intake-prompt
  regression tests.
- Pricing sync workflow and manual sync scripts.

The assignment is explicit that all six MVP features and the named root
deliverables are required. This gap list is intentionally candid so the
remaining work can be prioritized without manufacturing evidence.
