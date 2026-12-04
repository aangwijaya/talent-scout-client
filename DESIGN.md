# DESIGN.md — Talent Scout UI (v2, "Harbor")

> Read this file before building any UI. The tokens here are the visual contract. If you need a new color, size, or radius, add it here first, then to `src/app.css`, in the same PR.
> Labels: **[src]** means the value comes straight from the v2 style reference. **[adapted]** means it was changed for Talent Scout (accessibility, statuses, dense dashboard), and the reason is written next to it. **[added]** means the reference had no such role and the value is ours.
> v2 replaces the v1 "Relate" system (2026-11). The approved mockups for each revamp node are on the canvas "Talent Scout v2 mockups" and in each node's issue.

## 1. Chosen Style: **Harbor**: deep navy, one harbor blue, soft rounded surfaces

- Source: the product owner's style reference, kept unmodified in `docs/design-refs/cord-DESIGN.source.md`. It describes the visual language of a public job board.
- The v1 Relate references stay in `docs/design-refs/relate-*` as history. They are no longer used.

**What we take from the reference:**
- A near-black navy (`#0b3658`) for every word of weight, instead of black.
- One bright blue (`#4e9ad9`) for the logo, selection and graphics.
- Figtree, with heavy display headings (800) over a quiet 400 body.
- Generous radii, and shadows tinted with navy instead of grey.
- Calm, centered applicant pages; one dark navy moment per page at most.

**What the reference lacks, and we add:**
- A status palette (graph nodes and application statuses).
- An "AI said this" color for advisory signals.
- A highlight marker for evidence quotes.
- AA-safe text partners for every color.

The palette below uses the product owner's six colors: `#2ec08b`, `#f0624f`, `#ffdadc`, `#f8da9d`, `#ab9ff2` and `#ffffc4`.

Don't copy the reference site's logo, name, imagery or copy. Only its visual language is borrowed.

## 2. Design Tokens

### 2.1 Colors

Contrast is WCAG 2.x, against `card` (#ffffff) unless another background is named. `tests` means the pair is asserted by `src/lib/tokens.test.ts` (§2.6).

**Neutrals and brand**

| Token (Tailwind) | Hex | Role | Origin |
|---|---|---|---|
| `canvas` | `#f7fafc` | Page background | [adapted] the reference uses white; a faint cool canvas lets white cards read on the dense dashboard |
| `card` | `#ffffff` | Cards, tables, panels, inputs | [src] Canvas White |
| `wash` | `#e6f1fa` | Tinted band (apply header), selected rows, running node fill, applicant chat bubble, info Notice | [src] Ice Tint |
| `subtle` | `#eef4f8` | Table header, segmented-control track, idle/neutral badge, disabled fill | [adapted] between Ice Tint and Sea Fog |
| `line` | `#dde7ee` | Hairline borders and dividers | [src] Sea Fog |
| `line-strong` | `#7a93aa` | Input, textarea and dropzone borders; untaken graph edges (3.19:1, WCAG 1.4.11) | [adapted] the reference uses `#dde7ee` on inputs, which is 1.3:1 |
| `ink` | `#0b3658` | Headings, primary text, the landing's dark surfaces (12.48:1) | [src] Midnight Harbor |
| `body` | `#1c3d5a` | Long reading text: transcript, chat, descriptions (11.26:1) | [adapted] a softer navy for long text |
| `muted` | `#486984` | Secondary text, nav, table headers, captions on tints (5.79:1; 5.05 on `wash`) | [src] Slate Channel |
| `helper` | `#557591` | Metadata, timestamps, placeholders. **Only on `card` or `canvas`** (4.84 / 4.62). On `wash`/`subtle` use `muted` | [adapted] the reference's Pale Steel `#688dac` is 3.50:1 and fails AA |
| `brand` | `#4e9ad9` | Logo mark, selected states, taken graph edges, progress fill, decorative graphics. **Never text, never under white text** (white on it is 3.02:1) | [src] Signal Blue |
| `brand-strong` | `#2b6cb0` | Primary button fill (white text 5.42:1), links, brand text, running node border and label, focus ring | [adapted] Signal Blue is too light for text or for white text on it |
| `focus` | `#2b6cb0` | Focus ring (same value as `brand-strong`) | [adapted] |

**Status, AI and highlight roles.** Each role has three steps:
- **base:** dots, borders and graphics only. It is never text and never an icon colour.
- **tint:** the background of a badge, a Notice or a node.
- **text:** the label and the icon. It passes AA on `card`, `canvas` and its own tint.

| Role | Base | Tint | Text | Used for | Origin |
|---|---|---|---|---|---|
| success | `#2ec08b` | `#d9f5e9` | `#0e7a55` (5.34; 4.62 on tint) | passed, shortlisted, saved | base [user]; tint and text [added] |
| danger | `#f0624f` | `#ffdadc` | `#b8321f` (5.98; 4.64 on tint) | failed, rejected, errors, destructive button border | base and tint [user]; text [added] |
| warning | `#e9a23b` | `#f8da9d` | `#8a5300` (6.33; 4.67 on tint) | retry, needs review, scoring, timer under 2 minutes | tint [user]; base and text [added]. `#f8da9d` is 1.35:1 on white, too light for a dot |
| ai | `#ab9ff2` | `#efecfd` | `#5b47c8` (6.60; 5.69 on tint) | anything the AI produced that a human decides on: Suggest with AI, authenticity and fluency (advisory), interviewer avatar, LLM node type chip | base [user]; tint and text [added] |
| highlight | — | `#ffffc4` | `ink` (12.09) | evidence marker in the transcript, the jump-to-message flash | [user] |

**Rules:**
- **Never color alone.** A status always has an icon and a word as well (§2.2).
- **Base colors are graphics only.** `success`, `warning` and `ai` are 2.2–2.3:1 and `danger` is 3.20:1, so they are fine for dots and borders, never for text or icons.
- **Not allowed:** `muted` on `warning-tint` (4.27) or `danger-tint` (4.50, a rounding pass), and `helper` on any tint. Text on a tint is `ink`, `body` or that role's `-text`.
- **Dropped:** the reference's Active Teal `#42b3b1`, so the app has one green. v1's `brand-soft` is dropped too; its uses become `brand`.

### 2.2 Graph Node Status Colors & Domain Statuses

| Status | Used for | Border | Fill | Label (text color) | Icon (lucide) | Effect |
|---|---|---|---|---|---|---|
| **idle** (`pending`) | node not yet run | `line` 1px | `card` | "Idle" (`helper`) | `circle` | — |
| **running** | node `running` | `brand-strong` 2px | `wash` | "Running" (`brand-strong`) | `loader` (spin) | `shadow-glow`; pulse off under `prefers-reduced-motion` |
| **passed** (`succeeded`, `check.passed`) | node finished/valid | `success` | `success-tint` | "Passed" (`success-text`) | `check` | — |
| **failed** (`failed`, `check.failed`) | node failed | `danger` | `danger-tint` | "Failed" (`danger-text`) | `x` | — |
| **retry** (`loop.retry`) | node retried | `warning` 2px dashed | `warning-tint` | "Retry 2/3" (`warning-text`) | `rotate-ccw` | attempt badge |
| **skipped** | node `skipped` | `line-strong` 1px dashed | `subtle` | "Skipped" (`muted`) | `minus` | — |

The same label is used everywhere: a node that succeeded is **"Passed"** in the graph, the run header and NodeDetail, never "Succeeded" in one place and "Passed" in another.

**Domain statuses**, all through `StatusBadge` (§3):

| Status | Badge | Label |
|---|---|---|
| `applied`, `invited` | idle (`subtle` / `muted`) | "Applied", "Invited" |
| `in_session` | brand (`wash` / `brand-strong`) | "In interview" |
| `scoring` | warning | "Scoring" |
| `review` | brand | "Ready to review" |
| `shortlisted` | success | "Shortlisted" |
| `rejected`, `failed` | danger | "Rejected", "Failed" |
| score `needs_manual` | warning | "Needs your review" |
| advisory signals | ai | "Advisory · …" |

Status icons use the role's `-text` color (`brand-strong` for running).

### 2.3 Typography

- **Sans:** **Figtree** [src], weights 400 / 600 / 700 / 800, loaded with `@fontsource-variable/figtree`. It replaces Inter.
  - 400: body.
  - 600: labels and buttons.
  - 700: section titles.
  - 800: page and hero titles only.
- **Mono:** **Roboto Mono** 500 [kept from v1] for machine data only: IDs, model names, token counts, cost, event `seq`, the countdown.
- **Icons:** `@lucide/svelte`, stroke 2.

| Token | Size / line-height / tracking | Weight | Used for | Origin |
|---|---|---|---|---|
| `text-caption` | 12px / 1.5 / 0 | 500–600 | metadata, badges, table headers | [adapted] the reference's 10px is too small to read |
| `text-body-sm` | 14px / 1.45 / -0.07px | 400–600 | dashboard text, table cells, buttons | [src] |
| `text-base` | 16px / 1.6 / -0.08px | 400 | chat, transcript, apply form, descriptions | [src] |
| `text-subheading` | 18px / 1.4 / -0.09px | 700 | card and section titles | [src] |
| `text-heading-sm` | 24px / 1.3 / -0.12px | 800 | dashboard page titles | [src] |
| `text-heading` | 32px / 1.15 / -0.4px | 800 | applicant screen titles (intro, done), the apply title on phones | [src] heading-lg |
| `text-display` | 48px / 1.1 / -0.8px | 800 | the apply title on desktop, landing sections | [src] |
| `text-hero` | 72px / 1.0 / -1.4px | 800 | landing hero only (≥ 1024px; `text-display` below that) | [adapted] the reference's 100px is too large for our content width |

`text-body` is the **color** token. The 16px size is `text-base`: with both, Tailwind v4 emits only the color and silently drops the size.

### 2.4 Spacing, Radius, Shadow

- **Spacing:** 4px base, Tailwind's default scale. Typical values:
  - element gap 8–12px;
  - card padding 16–20px (dashboard), 18–28px (applicant);
  - section gap 24–32px (dashboard), 40–64px (landing);
  - content max-width 1120px (applicant), 1200px (dashboard) [src].
- **Radius:**

| Token | Value | Used for | Origin |
|---|---|---|---|
| `rounded-badge` | 6px | badges, status chips, code chips | [adapted] reference 5px |
| `rounded-card` | 12px | inner cards, rows, Notice, ScoreCard, swatches | [adapted] |
| `rounded-input` | 16px | inputs, textareas, dropzone, selected file | [adapted] reference 24px; 24px looks wrong on multi-line fields |
| `rounded-panel` | 20px | main panels, page cards, graph nodes, the apply form card | [src] cards 20px |
| `rounded-full` | — | buttons, segmented controls, avatars, progress pills | [src] pills |

No 0px corners on cards or buttons.

- **Chat bubbles** keep their tail through one small corner: `rounded-panel` with the speaker-side top corner at 6px (`rounded-tl-[6px]` for the AI, `rounded-tr-[6px]` for the applicant). This is the only arbitrary radius allowed, and it lives in `MessageBubble` and `TypingIndicator`.
- **Shadow** [src], always navy-tinted, never grey:

| Token | Value | Used for |
|---|---|---|
| `shadow-card` | `rgba(11,54,88,0.08) 0px 4px 32px 0px` | cards and panels |
| `shadow-card-strong` | `rgba(11,54,88,0.12) 0px 8px 32px 0px` | card hover |
| `shadow-panel` | `rgba(11,54,88,0.08) 0px 12px 48px 0px` | the one main panel per screen (the apply form, the done card) |
| `shadow-hover` | `rgba(11,54,88,0.04) 0px 4px 12px 0px` | small elevated chips (apply steps), button hover |
| `shadow-glow` | `rgba(43,108,176,0.18) 0px 0px 0px 4px` | running graph node |

### 2.5 Tailwind v4 Theme (contract, in `src/app.css`)

```css
@import 'tailwindcss';
@theme {
  --font-sans: 'Figtree Variable', ui-sans-serif, system-ui, sans-serif;
  --font-mono: 'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  --color-canvas: #f7fafc;  --color-card: #ffffff;  --color-wash: #e6f1fa;  --color-subtle: #eef4f8;
  --color-line: #dde7ee;    --color-line-strong: #7a93aa;
  --color-ink: #0b3658;     --color-body: #1c3d5a;  --color-muted: #486984; --color-helper: #557591;
  --color-brand: #4e9ad9;   --color-brand-strong: #2b6cb0;  --color-focus: #2b6cb0;
  --color-success: #2ec08b; --color-success-tint: #d9f5e9; --color-success-text: #0e7a55;
  --color-danger: #f0624f;  --color-danger-tint: #ffdadc;  --color-danger-text: #b8321f;
  --color-warning: #e9a23b; --color-warning-tint: #f8da9d; --color-warning-text: #8a5300;
  --color-ai: #ab9ff2;      --color-ai-tint: #efecfd;      --color-ai-text: #5b47c8;
  --color-highlight: #ffffc4;

  --text-caption: 12px;    --text-caption--line-height: 1.5;
  --text-body-sm: 14px;    --text-body-sm--line-height: 1.45;  --text-body-sm--letter-spacing: -0.07px;
  --text-base: 16px;       --text-base--line-height: 1.6;      --text-base--letter-spacing: -0.08px;
  --text-subheading: 18px; --text-subheading--line-height: 1.4; --text-subheading--letter-spacing: -0.09px;
  --text-heading-sm: 24px; --text-heading-sm--line-height: 1.3; --text-heading-sm--letter-spacing: -0.12px;
  --text-heading: 32px;    --text-heading--line-height: 1.15;  --text-heading--letter-spacing: -0.4px;
  --text-display: 48px;    --text-display--line-height: 1.1;   --text-display--letter-spacing: -0.8px;
  --text-hero: 72px;       --text-hero--line-height: 1;        --text-hero--letter-spacing: -1.4px;

  --radius-badge: 6px; --radius-card: 12px; --radius-input: 16px; --radius-panel: 20px;

  --shadow-card: rgba(11, 54, 88, 0.08) 0px 4px 32px 0px;
  --shadow-card-strong: rgba(11, 54, 88, 0.12) 0px 8px 32px 0px;
  --shadow-panel: rgba(11, 54, 88, 0.08) 0px 12px 48px 0px;
  --shadow-hover: rgba(11, 54, 88, 0.04) 0px 4px 12px 0px;
  --shadow-glow: rgba(43, 108, 176, 0.18) 0px 0px 0px 4px;
}
```

Don't use Tailwind's default palette colors (`blue-500`, `gray-*`, …), raw hex, or opacity variants of status colors (`bg-success/10`) in components. Use the tokens above; tints are tokens now.

### 2.6 Contrast pairs (asserted by `src/lib/tokens.test.ts`)

The test parses the `@theme` block of `src/app.css` and checks each pair with the WCAG 2.x formula. A token edit that breaks a pair fails CI. Values today in parentheses.

- **Text ≥ 4.5:1:**
  - `ink` on `card` (12.48), `canvas`, `wash`, `subtle`, `highlight`, and every `*-tint`;
  - `body` on `card`, `canvas`, `wash`, `subtle`, `highlight`;
  - `muted` on `card` (5.79), `canvas`, `wash` (5.05), `subtle`, `success-tint`, `ai-tint`, `highlight`;
  - `helper` on `card` (4.84) and `canvas` (4.62);
  - `brand-strong` on `card` (5.42), `canvas`, `wash` (4.73), `subtle`;
  - `card` on `brand-strong` (5.42, white on the primary button);
  - each `*-text` on `card`, `canvas` and its own `*-tint`, the lowest being success 4.62.
- **UI graphics ≥ 3:1:**
  - `line-strong` on `card` (3.19) and `canvas` (3.04);
  - `focus` on `card` (5.42);
  - `danger` on `card` (3.20).
- **Documented exceptions:** these are below 3:1 and are allowed only as dots or borders next to an icon and a label:
  - `success` (2.33), `warning` (2.17), `ai` (2.34);
  - `brand` (3.02 on `card`, 2.88 on `canvas`).

## 3. Components

Shared components live in `src/lib/components`. A page never rebuilds one by hand; if a variant is missing, add it to the component.

- **Button.** Pill (`rounded-full`). Text is `text-body-sm`, 600. Height:
  - 40px on desktop;
  - 44px on touch (`touch:`);
  - 52px for the main applicant action, with 16px 700 text.

  Variants:
  - **Primary:** `brand-strong` fill, white text. At most 1 per screen.
  - **Secondary:** `card`, 1px `brand-strong` border, `brand-strong` text.
  - **Neutral:** `card`, 1px `line` border, `ink` text.
  - **Destructive** (Reject): `card`, 1px `danger` border, `danger-text` text.
  - **AI** (Suggest with AI): `ai-tint` fill, `ai-text` text and `sparkles` icon. Only for actions that call a model.
  - **Ghost:** no border, `brand-strong` or `muted` text (Type instead, Log out).
  - **Disabled:** `subtle` fill, `muted` text.
  - **Loading:** inline spinner, the label stays.

  A button label never wraps (`whitespace-nowrap`); shorten the label instead.
- **Input / Textarea.**
  - `card` fill, 1px `line-strong` border, `rounded-input`, 12–14px padding, 16px text.
  - Label always visible above (`text-body-sm` 600 `ink`); `helper` placeholder; never a placeholder as the label.
  - Focus: `ring-2 ring-focus ring-offset-2`.
  - Error: `danger` border, 12px `danger-text` message below, `aria-invalid` and `aria-describedby`.
- **File dropzone (CV).** A `<label>` wrapping a visually hidden `<input type="file">`.
  - **Empty:** a dashed 1.5px `line-strong` border on `canvas`, `rounded-input`, an upload icon, "Drop your CV here or choose a file" and "PDF, up to 2 MB". Drag-over: `brand-strong` border on `wash`.
  - **Chosen:** a row with a file icon on `wash`, the file name (truncated), size and type, and a ghost "Remove" button in `danger-text`.
- **Notice** (replaces every hand-made banner). `rounded-card`, 12–14px padding, a leading icon in the role's `-text`, and `ink` text.

  | Variant | Fill | Icon |
  |---|---|---|
  | info | `wash` | `info` |
  | success | `success-tint` | `check` |
  | warning | `warning-tint` | `clock` / `alert-triangle` |
  | danger | `danger-tint` | `alert-triangle` |
  | neutral | `subtle` | `info` in `muted` |
  | ai | `ai-tint` | `sparkles` |

  - An optional action button sits at the end; while its work runs it shows `loading` (spinner, `aria-busy`, disabled).
  - Errors use `role="alert"`; the others use `role="status"`. A warning that needs attention now (connection lost) can be `role="alert"` too. One live region per message: never wrap a Notice in another.
  - A closed job is a **neutral** Notice, not an error.
- **SegmentedControl** (replaces Write/Preview, the review tabs, Live/Replay and the rubric weight).
  - `subtle` pill track with 4px padding.
  - Selected segment: `card` fill, `ink` 700, `shadow-hover`. Others: `muted` 600.
  - Tabs use `role="tablist"`; single choices use `role="radiogroup"`.
- **PageHeader** (dashboard).
  - A breadcrumb with **one** separator style (`/` in `muted`, links in `brand-strong` 600).
  - `text-heading-sm` title, one `muted` meta line.
  - Actions on the right, wrapping below the title on phones.
- **StatusBadge** (replaces every one-off pill).
  - `rounded-badge`, `text-caption` 600, 4px 10px padding.
  - Role tint fill, role `-text` label, and an optional 12px icon.
  - Variants: idle, brand, success, danger, warning, ai, plus `skipped` (dashed `line-strong`, `card` fill).
- **Card.** `card`, `rounded-panel`, `shadow-card`, 16–24px padding. Used on the dashboard too. Dense lists inside a card use `line` dividers, not nested cards.
- **Table** (jobs, applicants).
  - Container: a Card.
  - Header: `text-caption` 600 `muted` on `subtle`. Rows: 48px, `text-body-sm`, `line` dividers, `wash` hover.
  - Numeric columns (score, cost) right-aligned, in mono.
  - Wide tables scroll inside the card on phones, or become a row list.
- **Chat bubble.**
  - **AI:** left, `card` with a 1px `line` border, and the interviewer avatar (30px circle, `ai-tint` with an `ai-text` message icon).
  - **Applicant:** right, `wash` fill, `ink` text.
  - Both: `text-base`, max-width 85%, tail per §2.4.
  - Streaming: a blinking caret, and a typing indicator with `aria-live="polite"`.
- **ScoreCard + EvidenceQuote.** A `rounded-card` card, 16px padding.
  - **Header:** criterion label (`text-subheading`), score `3/5` (mono, `ink`), and a 5-segment `brand` bar.
  - **Rationale:** `text-body-sm` in `muted`.
  - **Evidence:** a `<blockquote>` on `highlight` with `ink` text, no italics, ending in "Jump to message →". Jumping scrolls to the message and flashes it `highlight` with a 2px `warning` outline for 2 s.
  - **`needs_manual`:** a warning badge "Needs your review", and the score is shown as "—".
- **Advisory card** (Authenticity, Spoken English).
  - Card with an `ai-tint` header strip, a `sparkles` icon, and the badge "Advisory · doesn't change the score".
  - Plain-language reasons. Machine numbers stay in sans, except durations and costs.
- **Graph node** (`@xyflow/svelte` custom node).
  - 200×64px, `rounded-panel`, colors per §2.2, `shadow-card`; code nodes have a dashed border. Fixed positions; the whole graph scales (below).
  - **Plain names** (`src/lib/components/graph-copy.ts`), used everywhere: nodes, NodeDetail, event sentences, Notices, the screen-reader announcements. Plan interview (`planner`), Check plan (`plan_check`), Ask questions (`interviewer`), Judge answer (`judge`), Pick next step (`guard`), Score answers (`scorer`), Check evidence (`evidence_check`), Check authenticity (`authenticity`), Spoken English (`fluency`), Your decision (`recruiter_gate`).
  - **Tag** on the top edge (top −10px, left 12px, 18px tall, 12px 600, radius 6): "AI step" (`ai-tint` fill, `ai` border, `ai-text`), "Code check" (`card` fill, `line-strong` border, `muted`), "Your step" (`wash` fill, `brand-strong` border and text).
  - **Row 1:** the 16px status icon in the role's `-text`, then the plain name (`text-body-sm` 600 `ink`, truncated).
  - **Row 2** (12px): the status label (600, role `-text`), " · ", then the id in mono (`body` on tints, `muted` on idle). The model is shown in NodeDetail only.
  - The retry badge `×2` sits top right. `aria-label`: "Plain name, Tag, Status".
- **Graph edge.**
  - Untaken: `line-strong` 1.5px. Taken: `brand-strong` 2px. Latest `edge.traversed`: `brand-strong` 3px with the 600ms dash animation (off under reduced motion).
  - Retry paths: dashed 6 4, `warning` until taken.
  - Labels: `text-caption` chips on `card`.
  - The graph canvas is `canvas` (not `wash`), so edges keep 3:1.
- **Dialog** (`Dialog.svelte`), a native `<dialog>` opened with `showModal()`, so the page behind is inert and doesn't scroll.
  - `::backdrop` in `ink` at 55%. The panel: `card`, `rounded-panel`, shadow `0 24px 64px` `ink` at 24%, width 100% up to 440px, 32px padding (24px/20px on phones), 16px between blocks.
  - Centered from 640px; on phones at the top, 24px from the edge with 16px gutters, so the keyboard doesn't cover the field.
  - Title row: an h2 (24px 800 `ink`, the dialog's `aria-labelledby`) and an optional 14px `muted` line, 40px clear on the right for Close.
  - Close: a 44px round ghost button 12px in from the corner (8px on phones), a 20px `x` in `muted`, `aria-label="Close"`.
  - Esc, Close and a click on the backdrop close it. Focus goes to `[data-autofocus]` (else Close) on open and back to the opener on close.
- **Login form** (`LoginForm.svelte`): the password field (48px, Show/Hide inside), its error, the 48px primary "Sign in" with its loading state, and "You stay signed in for 12 hours on this browser.". Shared by the sign-in page and the sign-in dialog; **Demo access** (`DemoAccess.svelte`) is the `wash` Notice with the password pill and Copy.
- **Empty state.**
  - 32px lucide icon in `muted` on a `wash` circle, a `text-subheading` title, one `muted` sentence and one action.
  - Phrased as an invitation: "Share the apply link to get your first applicant".
- **Loading state.**
  - `subtle` skeletons with a pulse (off under reduced motion), sized like the final layout.
  - Inline spinners in buttons.
  - SSE reconnecting: an info Notice "Reconnecting… your draft is kept."
- **Error state.** A danger Notice with the API's `error.message` and "Try again". Error pages show the Logo, a heading, one sentence and one action.
- **Logo.**
  - A 26–32px `brand` circle with a white `user-check` icon, plus "Talent Scout" in Figtree 800 `ink`.
  - The applicant pages and the error pages show the Logo too.

## 4. Layout per Page

The approved mockups for each node are the visual reference; this section is the written contract.

- **Landing (`/`)** (node K-R6). A portfolio page for people looking at the project and its live demo, not a SaaS marketing page.
  - **Demo-mode rule:** the landing renders only on the public demo (`DEMO_PASSWORD` set). A signed-in recruiter gets a 303 to `/dashboard/jobs`; every other visitor gets a 303 to `/dashboard/login` when `DEMO_PASSWORD` is empty. Signing out (`/dashboard/logout`) returns to `/`. The demo password is never on the page itself, only in the sign-in dialog and on the sign-in page.
  - **Sign-in dialog** (node K-R7): both "Sign in" links keep `href="/dashboard/login"`; a plain left click opens a `Dialog` instead (modified clicks follow the link). Content: the title "Sign in" and "Recruiter dashboard. Enter the team password.", the demo access box (`DemoAccess`, an h3 here) **above** the field, then the shared `LoginForm`, posting to `/dashboard/login`. A failure shows the action's error inline; an error or network failure shows "Could not sign in right now. Please try again."; the redirect is applied and goes to Jobs. Closing clears the field and the error.
  - **Layout** (node K-R10, option B "asymmetric"; the full spec is the "Approved visual reference" comment on client#142): `canvas` page, content max 1120px (≥ 40px gutters, 16px on phones). The page grid (`.landing-grid` in `+page.svelte`) is `[margin] [overhang] [12 content columns] [overhang] [margin]`; the overhang is `clamp(gutter, (100% - 1120px) / 2, 120px)`.
  - **120px overhang rule** (node K-R10c): an asymmetric block (the hero player, the demo block, the run panel) bleeds by spanning into one overhang track, never with `100vw`, so it hangs **at most 120px** past the content edge (less when the gutter is narrower). Up to 1360px wide the overhang is the whole gutter and the block touches the viewport edge (that corner stays square); above it only the outer margins grow, and the block's outer corners are rounded. The player, the demo block, the run panel and its ticker share one breakpoint value, 1361px (`min-[1361px]:` to round, `max-[1361px]:` to keep square), so they round off the edge together. The composition at 1920 and 2560 is the one at 1280. The hero player is at most 560px wide and ends at the overhang edge; the applicant-steps stack ends where the player ends; the run ticker ends at the run panel's right edge.
  - Desktop layouts start at `lg`. Section gaps 104 / 112 / 112 / 80 / 56px (phones 56 / 64 / 56 / 48 / 40px). The samples are static demo content, never real data. No middle-dot meta strings, no arrows in link labels.
  - **Top bar:** 64px (60px phones) on `wash`, flowing into the hero with no border: Logo, the pill chip "Portfolio project, live demo" (moves to the top of the hero on phones), and "Sign in" (primary) on the right.
  - **Hero** (`wash` band, `7fr / 5fr` of the 1120px content; the player column runs on into the right overhang track): the h1 "A first interview for every applicant." (800, line-height 0.98; desktop 80px with -2px tracking, three lines at every desktop width: "A first interview / for every / applicant."; phones 48px), the indented lede, "Try the demo" (primary 48px, `#demo`) and "Watch a run" (ghost `brand-strong`, `#run`), both through `hashLink`. Right: `HeroPlayer`, a white panel at most 560px wide that ends at most 120px past the content's right edge (touching the viewport edge only up to 1360px) and hangs past the band. It plays one interview turn once (question, typing dots, typed answer, quote highlight sweep, dashed code-check chip, `ink` score card) and stops; Replay restarts it. The server renders the last frame; `app.html` sets `html.js` before paint so the player hides that frame only when JS will play it. Reduced motion shows the last frame without playing. The moving parts are `aria-hidden`; a visually hidden `figcaption` carries the exchange as text.
  - **Try the demo** (`#demo`): an `ink` block from the left overhang (at most 120px before the content's left edge) to 8 of 12 columns, its text starting at the content's left edge (28px right radius, left corners rounded once it leaves the viewport edge; full width on phones). Left: "Sit the interview yourself.", the public-demo sentence and a white "Apply to the demo job"; right, behind a `wash` rule: "Or be the recruiter" and an outline "Sign in"; then the one-job line. `ApplicantSteps` (decorative): three tilted cards hanging off the block's right edge on desktop, their stack ending where the hero player ends, a horizontal snap strip on phones. Without `DEMO_JOB_ID` the applicant part and the steps are not rendered and "Or be the recruiter" becomes the h2.
  - **Watch one interview run** (`#run`): `RunLine`, a white panel from the content's left edge to the right overhang (at most 120px past the content; the ticker ends at the panel's right edge) with a cast row (4 AI agents, 2 advisory AI, 3 code checks, 1 person) and the ten steps as a metro line (horizontal on desktop, vertical on phones) with the "next question" and "retry" arcs. Station states use the §2.2 colours (`brand-strong` running, `success` passed, `warning` retry, `danger` failed, `ink` waiting for you). An `ink` ticker plays the 14 events (Play/Pause/Resume/Replay, Step, `n/14`, progress bar). It loads at the end of the run; the sentence is `aria-live="polite"`, the drawing is `aria-hidden` and a visually hidden `<ol>` lists the ten steps with their type.
  - **Every score points at a line:** `ReviewSample`, a transcript on `subtle` and an overlapping review card (Raka Aditya, 3.6). Each criterion is an `aria-pressed` button; the picked one's quote is a `highlight` `<mark>` with a `warning` ring; Ownership has no quote and shows "Needs your review". Phones: card first, criteria as 44px chips with a one-line quote, then the transcript full bleed.
  - **Models produce. Code decides. You choose.** A 2px `ink` top rule, the h2 ("You choose." in `brand-strong`), `BuiltTabs` (Loop, Graph, Multi-agent, Multi-model: an ARIA tablist with arrow keys, the selected tab `ink`), and "The last step is yours." behind a 3px `brand-strong` rule.
  - **Read the code:** one `subtle` box with the two repo links (new tab, `rel="noopener noreferrer"`).
  - **Footer:** `line` top border, "**Talent Scout**" and "An AI first-interview demo" (stacked on phones), and a 44px "GitHub" link.
  - **Motion:** animate only `transform`, `opacity` and SVG `stroke-dashoffset`, never `transition: all`; every animation sits behind `motion-safe:`. Only the step-2 waveform and float loop; everything else plays once or on demand.
- **Dashboard shell** (`/dashboard/*`).
  - A 56px `card` top bar with a `line` bottom border: Logo on the left (it links to Jobs; no separate Jobs pill), Log out (ghost) on the right.
  - Content max 1200px, 24px padding, PageHeader, then content cards.
- **Jobs.**
  - PageHeader with New job (primary) and the "3 of 20 jobs" meta.
  - The table: Job and criteria count, StatusBadge, Applicants, Apply link with a Copy button, Created, and Edit as a neutral small button.
  - At the 20-job limit, a neutral Notice replaces the New job action.
- **Job editor** (new and edit).
  - PageHeader, then a Details card and a Rubric card, with a sticky Cancel / Save bar (a fixed bar on phones).
  - A criterion row: Label, Description, and Weight as a SegmentedControl "Low / Normal / High" (×1–3, with a one-line hint).
  - The criterion **Key** is generated from the Label. It is shown under "Advanced" and can be edited there (the contract still receives `key`).
  - Move up / move down buttons per row.
  - Replacing criteria with an AI suggestion asks inline (a Notice with Replace / Keep mine), never `confirm()`.
  - At the job limit, `/jobs/new` shows the Notice instead of the form.
- **Applicant list** (`/dashboard/jobs/[jobId]`).
  - PageHeader: title, meta "N applicants · N ready to review · Open", Copy apply link (primary) and Edit job (neutral).
  - The applicant table first: Applicant, Status (one merged column), Overall score (sortable), Applied.
  - The status filter is a SegmentedControl, with counts when the loaded data allows.
  - "About this job" (description and rubric) is a collapsible card below.
- **Review page** (`/dashboard/applications/[id]`).
  - **PageHeader:**
    - Name, StatusBadge, and a meta line (email · applied · "Interview finished · 6 questions · 15 min" · cost in mono).
    - Shortlist (primary), Reject (destructive).
    - A quieter row of links: CV, Graph run, Get invite link.
  - **Notices:** at most one region under the header; a new result replaces the previous one.
  - **Desktop layout:** a 7/5 grid. Transcript on the left, page-scrolled with no nested scroll box. On the right a sticky column:
    - OverallScore;
    - the advisory cards;
    - a ScoreCard per criterion.
  - **Below 1024px:** a SegmentedControl "Transcript | Scores (1 needs review / 2 need review)".
  - **While `in_session` or `scoring`:** the page refreshes its data every 15 s and stops when the status changes, with a warning Notice "Scoring is running. This page updates by itself."
  - **Transcript:**
    - Topic dividers, a Spoken/Typed StatusBadge, and highlighted quotes.
    - The AnswerPlayer has a 44px play button.
    - Typing signals read in plain words: "Mostly pasted: 120 characters pasted, 30 typed, in 12 s".
- **Live graph** (`/dashboard/runs/[runId]`).
  - Full width, on a `canvas` background.
  - **Header band** (`card`, `line` bottom border): the back link, then PageHeader with "Graph run", the short run id in mono and the run StatusBadge; one sentence on how to read the graph (a shorter one on phones); the meta line "Session · started · Cost · Tokens" with the values in mono.
  - **Toolbar:** a Live / Replay SegmentedControl (radio, "View mode"; Live has an 8px `brand` dot and is disabled once the run has ended) and the replay controls (44px on touch and phones).
  - **Notices:** connection lost is a warning Notice with Reconnect; a failed run is a danger Notice. In NodeDetail, a retry or a defaulted verdict is a warning Notice using the plain names.
  - **Scale to fit:** the graph keeps its fixed layout and scales by `min(1, column width / 1072)`, at any width. The page never scrolls sideways.
  - **Desktop:** the graph column, then the 360px right panel with NodeDetail (plain name, StatusBadge, mono "id · type · model", a one-sentence description, the fields) and "What happened". Each event is a plain sentence ("Ask questions started", "Interviewer asked question 3") with the raw event name, node id and `#seq` in mono `muted` below it; the EventList is the text alternative to the graph.
  - **Phones (< 640px):** three cards on `canvas`, no nested scroll box.
    - "Overview": the graph scaled to the card width, decorative (`aria-hidden`).
    - "Steps": one button row per step in run order, ≥ 56px, with the status icon, plain name, "tag · id", StatusBadge and a chevron; `aria-expanded`; tapping expands that step's NodeDetail inline.
    - "What happened": the 5 newest events and a full-width 44px "Show all N events" button.
- **Apply form** (`/apply/[jobId]`).
  - **Header band (`wash`):** the Logo, "You're applying for", and the title (`text-display` on desktop, `text-heading` on phones).
  - **Voice notice:** for spoken-English jobs, an ai Notice "The interview is spoken, in English…".
  - **"What happens next":** four steps (Apply with your CV · Get your interview link · Talk for about 15 minutes · A person reviews it) as `shadow-hover` chips on desktop and a compact list on phones.
  - **Body:** max 1120px. The description card (`rounded-panel`) and the form card (`shadow-panel`) sit side by side on desktop and stack on phones, where the description is a collapsible "About the role".
  - **Form:** the public demo info Notice, Full name, Email, the CV dropzone, Submit application (primary, full width), and "Next, you'll receive a link to start your interview."
  - **Closed job:** a neutral Notice replaces the form.
  - **Success:** a card with a `check` icon showing the API's `message` as is.
- **Applicant session** (`/s/[token]`). Single column, max 720px, calm, no dashboard chrome.
  - **Header:** a white bar with "Talent Scout interview" and the job title.
  - **During the interview, the header adds:**
    - 4px topic progress pills (`brand-strong` done, `brand` current, `line` to come) and "Topic 2 of 4";
    - the countdown in a mono pill, turning `warning-tint` / `warning-text` under 2 minutes.
  - **Intro:**
    - `text-heading` "Before you start", then the four rules as an icon list in a card. The rules are identical in text and voice mode.
    - Voice adds an `ai-tint` card "About your recordings" with the FR-16 consent text word for word, plus the FR-15 note.
    - Buttons: the primary "Start with voice" or "Start screening" (52px, full width on phones), and the neutral "Answer in text instead".
  - **Text chat:** the message log, then a composer with a labelled textarea and a 48px round Send button, locked until `message.completed`.
  - **Voice:**
    - A question card (the interviewer label, the question at 19px 600, and a "Replay question" neutral pill).
    - An answer card (the status line, a play button, waveform and duration, and "What we heard (you can't edit it)").
    - The dock: Send answer (primary, full width), then Re-record (neutral) and Type instead (ghost) side by side.
    - One main action at a time. The recording budget shows only when less than 5 minutes are left.
  - **Done:** a `success-tint` check, "Thank you", the done text, and a "What happens next" list (a person reads your answers; the recruiter contacts you; you can close this page).
  - **Failed:** the same card with a `danger-tint` icon and the failed copy.
  - Mobile-first, with touch targets ≥ 44px.

## 5. Dark Mode

Light only. Every color goes through tokens, so a dark theme can be added later by overriding the token values.

## 6. Accessibility (mandatory)

- WCAG AA contrast per §2.6, enforced by `tokens.test.ts`. Normal text ≥ 4.5:1; large text and meaningful UI graphics ≥ 3:1.
- Base role colors (`success`, `warning`, `danger`, `ai`, `brand`) are never text or icon colors. Use the `-text` variants or `brand-strong`.
- Statuses always have an icon and text, never color alone.
- Focus is visible on every interactive element (`focus-visible:ring-2 ring-focus ring-offset-2`), in a logical tab order.
- Graph: every node is keyboard-focusable with an `aria-label` (e.g. "Scorer, AI step, retry attempt 2 of 3"). The event list (`<ol>`) is the text alternative.
- Chat: the message list is `role="log"` with `aria-live="polite"`. A streaming reply stays `aria-hidden` until `message.completed`. The countdown is announced only at 5 minutes and 1 minute left.
- Animations (pulse, edge dash, typing caret, spinners) are off under `prefers-reduced-motion: reduce`.
- Forms: an explicit `<label>`, errors announced (`aria-invalid`, `aria-describedby`), and the 2 MB limit stated before upload.
- UI language: English, `<html lang="en">`.

## 7. Do / Don't

**Do**
- Use `ink` for headings and primary text: navy is the voice, never black.
- Keep `brand` for the logo, selection and graphics, and `brand-strong` for anything you click or read.
- Use `ai` only for what the AI produced or does, so "advisory" always looks the same.
- Use pill buttons, 12/20px card radii, and navy-tinted shadows.
- Use mono for machine data only.
- Keep compact density on the dashboard, and give the applicant pages more air.

**Don't**
- Don't use more than one primary button per screen.
- Don't use `ink` as a surface anywhere but the landing page, and there only for the demo block, the hero score card, the run ticker and the "Your decision" station.
- Don't use gradients, glassmorphism, `backdrop-blur`, or grey shadows.
- Don't use Figtree 800 for body text or labels, or below 24px. The one exception is the Logo wordmark.
- Don't put body text below 14px, except 12px captions.
- Don't show scores, assessments or advisory signals on the applicant pages.
- Don't copy the reference site's logo, name, imagery or copy.
