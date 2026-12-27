# Talent Scout · Swiss Paper

Swiss Paper replaces Harbor for the redesign. Use this contract and the approved [desktop](docs/design-refs/swiss-flow/desktop.html) and [mobile](docs/design-refs/swiss-flow/mobile.html) prototypes of the Swiss Paper Flow (27 December 2026). The [first Swiss Paper prototypes](docs/design-refs/swiss-paper/desktop.html) stay as history. Open the HTML locally. The [previous contract](docs/design-refs/harbor-v2.md) documents legacy surfaces during migration. Retain existing API, accessibility, privacy and session behavior. Never import prototype JS, sample credentials, synthetic audio or CVs into production.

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

Append the fragments to [desktop-pages](docs/design-refs/swiss-flow/desktop-pages.html) or [mobile-pages](docs/design-refs/swiss-flow/mobile-pages.html). Preserve real loading, error, unavailable, expired and empty states. Do not hardcode sample scores, times or outcomes.

## Swiss Paper Flow

These rules win over older text in this file. The [handoff](docs/design-refs/swiss-flow/HANDOFF.md) and the [audit](docs/design-refs/swiss-flow/AUDIT.md) give the reasons.

| Element | Rule |
| --- | --- |
| Tickets | Navigation and filters are notched tickets with a dashed perforation: lilac #eedaff, blush #ffdff6, yellow #ffe398. The active ticket and Sign in on the desktop homepage are Obsidian with white text. In a long status list the inactive tickets are a calm grey #ebe9f1. Add these as tokens in src/app.css. |
| Ticket motion | On hover and keyboard focus a ticket lifts about 4px and tilts at most 1.8° in about 200ms. On touch it moves down while pressed. With reduced motion nothing moves, but state and focus still show. The focus ring is never cut off by the ticket mask. |
| Phone homepage | First row: logo and an underlined Sign in of at least 44×44px. Below it three tickets: Review, How it works, Code. App pages may keep Menu. |
| Buttons | Primary actions stay Obsidian pills. Try the demo, Replay the check and See the recruiter’s view are text without an arrow. |
| Paper | Clips, grain and lifted sheets only on sheets that show them in the reference. Inputs, decision buttons and static cards never lift. |

Leave out the prototype-only parts: “Demo · Sample data”, “Applicant view”, “Use sample”, “Local preview” notices, the simulated replay frame and synthetic audio.

## Acceptance

Compare matching states with deterministic fixture data at 1440×900, 390×844 and 320×568. Inspect full pages, modals, keyboard focus, long content, sticky bars, scrolling and playback. Record changes and visual approval on the PR before merge. Keep private applicant data out of screenshots.

Run `node docs/design-refs/swiss-flow/compare.mjs home http://localhost:5173/` against a local fixture server. Replace home with a fragment such as review/5/0 and supply the corresponding local URL. An optional third argument is a trusted local module exporting an async default function (page, side, state) for fixture setup after navigation. Inspect test-results/swiss-paper. Overflow fails the command. Pixel counts are diagnostic because content can differ. Require a human visual decision on the PR even when the images match.

## Migration notes for the client worker

The older use-design-tokens and new-page-with-mock instructions refer to Harbor section numbers. For §§2, 2.2 and 2.5 use Colour and material plus the roles below. For §§3 and 4 use Layout and interaction and the linked prototypes. For §§6 and 7 use the accessibility requirements above and Acceptance. Keep the existing Tailwind v4 naming, shared component reuse and keyboard behavior. The archived Harbor palette and radii apply only to legacy surfaces.

| Existing semantic role | Swiss Paper target |
| --- | --- |
| canvas, card, line, line-strong | Fog, Paper, Ash, Slate |
| ink, body, brand-strong | Obsidian for text and primary surfaces, Paper for text on Obsidian |
| brand, focus | Royal Violet for logo and focus, Electric Iris for secondary strokes and filled score segments |
| wash, subtle | 24% Lilac Mist mixed with Paper, Fog |
| muted, helper | Darkened Slate as specified above |
| highlight | Lemon Zest with ink text |
| success, warning, danger, ai | Emerald, Ember, Crimson, Royal Violet. Use the darker text partners above on light surfaces. Advisory styling must never imply a score change. |

Use tokens for shape and elevation. Keep pills for primary actions, crisp edges for paper sheets and rounded conversational bubbles. Distinguish idle, visited and active graph steps with outline, fill and a labelled current step. Reserve Lemon Zest for emphasis on the Obsidian plot. Keep live failure, retry, skipped and completion labels explicit. Keep the existing status semantics even where a sample omits a state.

See the [first implementation and audit handoff](docs/design-refs/swiss-paper/HANDOFF.md).
