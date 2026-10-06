Specs/tickets use the `to-spec → to-tickets` flow and live in `.scratch/<feature-slug>/`; details: `docs/agents/issue-tracker.md`.
Triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`; completed implementation awaiting review uses `awaiting-human-review`; details: `docs/agents/triage-labels.md`.
Domain docs: `GLOSSARY.md` and `docs/adr/`; details: `docs/agents/domain.md`.
For `.pen`, pen.dev references, visible frontend UI, or visual contract review, use `$pen-ui-contract`.
When touching tests for any reason, including feature or bugfix work, use `.agents/skills/write-tests/SKILL.md`.
Change test expectations only when the intended behavior changes or the test is demonstrably incorrect.
For API contract or generator changes, follow the Contract Tests section in `docs/testing/guide.md`.
For changes in `apps/web`, read `apps/web/AGENTS.md` first.
New DB migrations: explicitly mention in the final task report that they must be applied.
