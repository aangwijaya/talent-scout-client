# Swiss Paper · client design handoff

Claude coordinates implementation and dispatch. Codex reviews design after implementation. The client source is the local branch design/swiss-paper based on dev. Include this document and [DESIGN.md](../../../DESIGN.md) in the reviewed client baseline before launching work in fresh clones. Confirm that the worker can open all four HTML files from its checkout. Preserve the approved references during implementation.

## Reference index

Open [desktop home](desktop.html) and [mobile home](mobile.html) for the landing page and Sign in overlay. Use [desktop pages](desktop-pages.html) and [mobile pages](mobile-pages.html) with the fragments below. The credentials and applicant data are local examples.

| Work | Fragments or controls | Inspect |
| --- | --- | --- |
| Pilot | Home and #jobs | Token contrast, icon and label alignment, focus, disabled and loading states |
| Homepage and access | Home, Sign in, #login | Two primary actions, text-only replay and demo links, password copy and reveal, focus return |
| Recruiter | #jobs, #job/5, #new, #edit/0 | Create, filters, table-to-list behavior, criteria and validation |
| Applicant | #apply/0, #received/0, #intro/0, #chat/0, #done/0, #timeout/0 | CV, interview link, input, countdown, completion and recovery |
| Review | #review/5/0, #review/0/0 | Spoken and typed cases, CV, duration, cost, score, audio, evidence return, authenticity and English insights |
| Graph | #run/5/0 and home replay | Steps 8–10, retry order, pause and restart, swipe and All events on phones |

## Return to Codex for design audit

Send the client PR or commit, changed routes, local fixture instructions and known deviations. Include screenshots or a reproducible preview at 1440×900, 390×844 and 320×568. Use only synthetic fixtures. For interactive changes include the state after interaction, such as the open sheet or the answer highlighted from a score. Keep screenshots outside the approved reference directory.

Codex will compare matching states, inspect keyboard and touch behavior, check accessibility and report findings by severity with a reproduction, expected behavior and affected viewport. The control plane owns remediation and merge. The design reference check alone does not approve the implementation.
