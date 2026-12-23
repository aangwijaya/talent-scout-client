# Talent Scout · Swiss Paper

Swiss Paper replaces Harbor for the redesign. Use this contract and the approved [desktop](docs/design-refs/swiss-paper/desktop.html) and [mobile](docs/design-refs/swiss-paper/mobile.html) prototypes. Open the HTML locally. The [previous contract](docs/design-refs/harbor-v2.md) documents legacy surfaces during migration. Retain existing API, accessibility, privacy and session behavior. Never import prototype JS, sample credentials, synthetic audio or CVs into production.

## Colour and material

[tokens.css](docs/design-refs/swiss-paper/tokens.css) defines the literal palette. Keep semantic aliases in src/app.css. Introduce aliases alongside existing names during migration.

| Role | Treatment |
| --- | --- |
| Canvas, paper, hairlines | Fog #f7f7f8, Paper #ffffff, Ash #d1d1db |
| Ink, primary buttons, candidate audio and graph | Obsidian #121217 with Paper text on dark surfaces |
| Selected text, focus, icon strokes and meters | Royal Violet #5423e7 and Electric Iris #7047eb |
| Evidence, current graph step and active time | Lemon Zest #ffc233 with Obsidian text |
| Muted text | Slate #6c6c89 mixed 87% with 13% Obsidian on Fog |
| Success, warning and danger | Emerald mixed 85% with 15% ink, Ember mixed 65% with 35% ink, Crimson #d50b3e |
| Layer edges and access ticket | Blush, Lilac Mist and Orchid in small areas |

Use a subtle grain and thin offset sheets only for paper objects. Keep forms and tables flat. Pair statuses with text or shape. Preserve a visible focus ring, AA contrast (4.5 for normal text, 3 for large text and essential controls), reduced motion and keyboard operation.

## Layout and interaction

Use Figtree with heavy, tightly spaced headings, regular body copy, tabular scores and restrained monospace metadata. Follow the HTML at 1440 and 390 pixels for exact spacing and weights. Reflow naturally down to 320 pixels. The prototype phone frame is for preview only. Give touch actions 44px targets, align icon and text centers and reserve space for sticky controls.

| Surface | Reference and behavior |
| --- | --- |
| Home | Asymmetric headline and supporting copy, interview paper and score slip. Keep Sign in and Try the demo as dark primary actions. Omit arrows on Try the demo, Replay the check and See the recruiter’s view. |
| Access | Sign in opens a focus-managed modal with demo credentials only in demo mode. Support copy, reveal, errors, Escape and focus return. |
| Jobs | #jobs, #job/5, #new and #edit/0. Table on desktop, readable list on phones. Label the action Create. Preserve filters, form errors and empty states. |
| Review | #review/5/0 and #review/0/0. Keep CV, duration, cost, decision, weighted scores, authenticity and spoken English. Distinguish interviewer and candidate, show quote links with return, expose real playback only when audio exists. Use mobile Transcript, Scores and Insights tabs. |
| Replay | #run/5/0. Preserve desktop graph geometry and legibility of steps 8–10. Mobile has swipe, buttons and All events sheet. Show current event, pause, restart, retries and human decision. Keep illustrative data separate from live events. |
| Applicant | #apply/0, #received/0, #intro/0, #chat/0, #done/0 and #timeout/0. Support voice, text, permissions, errors and resuming where allowed. |

Append the fragments to [desktop-pages](docs/design-refs/swiss-paper/desktop-pages.html) or [mobile-pages](docs/design-refs/swiss-paper/mobile-pages.html). Preserve real loading, error, unavailable, expired and empty states. Do not hardcode sample scores, times or outcomes.

## Acceptance

Compare matching states with deterministic fixture data at 1440×900, 390×844 and 320×568. Inspect full pages, modals, keyboard focus, long content, sticky bars, scrolling and playback. Record changes and visual approval on the PR before merge. Keep private applicant data out of screenshots.

Run `node docs/design-refs/swiss-paper/compare.mjs home http://localhost:5173/` against a local fixture server. Replace home with a fragment such as review/5/0 and supply the corresponding local URL. An optional third argument is a trusted local module exporting an async default function (page, side, state) for fixture setup after navigation. Inspect test-results/swiss-paper. Overflow fails the command. Pixel counts are diagnostic because content can differ. Require a human visual decision on the PR even when the images match.
