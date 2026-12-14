# AssetFlow Design

AssetFlow reuses the visual language of my portfolio so my side projects look like one body of work. The brand values below come from the portfolio's design system and must not change. Sections 4 to 7 are AssetFlow-specific decisions for a data-heavy app.

**In one line:** a quiet, near-black workspace with a cold blue cast, one teal accent family, a grotesque sans for words and a mono for labels, numbers and code. Surfaces are separated by hairline borders, not shadows.

## 1. Principles

1. Dark only for the MVP (light mode is a Parking Lot item). Near-black blue-tinted backgrounds, soft white text. Never pure `#000` or `#fff`.
2. One brand accent: teal. Mint is its light tone for text, icons, and focus. No new decorative hues.
3. Hairlines, not shadows. Cards and inputs use a 1px inset border: `box-shadow: inset 0 0 0 1px ...`. Shadows only as a teal glow on an active item.
4. Mono means data: labels, IDs, counts, domains, timestamps, and code. Prose and headings never use mono.
5. Muted by default, bright on purpose. Descriptions use `--muted`; headings, key values, and active items use `--text` or `--mint`.
6. Motion is optional and always behind `prefers-reduced-motion: no-preference`.

## 2. Tokens (global CSS)

```css
:root {
  --canvas: #05080c;
  --ink: #0a0e14;
  --raised: #111820;
  --raised-2: #18212b;
  --sidebar: #111827;
  --text: #e6edf0;
  --muted: #8a96a2;
  --text-rgb: 230 237 240;
  --ink-rgb: 10 14 20;
  --line: rgb(var(--text-rgb) / 0.07);
  --line-2: rgb(var(--text-rgb) / 0.13);

  --teal: #0d9488;
  --teal-deep: #0f766e;
  --accent-hover: #0e7f76;
  --on-accent: #f0fdfa;
  --mint: #5eead4;
  --accent-rgb: 13 148 136;
  --mint-rgb: 94 234 212;
  --amber: #e8b04a;
  --info: #7fa8c9;
  --info-text: #a9c7de;
  --error: #f87171;
  --error-text: #fca5a5;

  --font: "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif;
  --mono: "JetBrains Mono", ui-monospace, Consolas, monospace;

  --fs-xs: 0.8125rem;
  --fs-sm: 0.875rem;
  --fs-base: 1rem;
  --fs-md: 1.125rem;
  --fs-lg: 1.5rem;
  --fs-xl: 2.125rem;

  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
}
```

Also set `<meta name="theme-color" content="#0A0E14">`.

## 3. Typography

- `--font`: Bricolage Grotesque (variable, optical size on) for everything readable.
- `--mono`: JetBrains Mono 400 for labels, numbers, domains, timestamps, code.
- Load both with `next/font/google` (`Bricolage_Grotesque` with `axes: ["opsz"]`, `JetBrains_Mono` weight 400), keeping the CSS variable names `--font` and `--mono`.
- Body: `font: 400 1rem/1.6 var(--font)`, antialiased, optical sizing auto.
- Headings: weight 600 to 650, tight negative tracking (about -0.02em for small headings, -0.04em for page titles).
- Kicker (above a heading): `--mint`, `--fs-xs`, weight 600, `letter-spacing: .14em`, uppercase.
- Mono label (table headers, definition terms): `--muted`, mono, `--fs-xs`, weight 500, `letter-spacing: .08em`, uppercase.
- Numbers in mono with `font-variant-numeric: tabular-nums`.
- Keep prose lines at most 60ch.

## 4. Mapping to shadcn/ui

shadcn components read CSS variables. Map them once in the global stylesheet so every component inherits the brand. Check the installed shadcn and Tailwind versions for the exact variable and config syntax; do not guess.

| shadcn variable | Brand token |
| --- | --- |
| `--background` | `--ink` |
| `--foreground` | `--text` |
| `--card`, `--popover` | `--raised` |
| `--card-foreground`, `--popover-foreground` | `--text` |
| `--primary` | `--teal-deep` |
| `--primary-foreground` | `--on-accent` |
| `--secondary`, `--accent` (hover surface) | `--raised-2` |
| `--muted` | `--raised` |
| `--muted-foreground` | `--muted` |
| `--border` | `--line` |
| `--input` | `--line-2` |
| `--ring` | `--mint` |
| `--destructive` | `--error` |
| `--sidebar` (if used) | `--sidebar` |
| `--radius` | `0.75rem` (cards 12px; buttons and inputs 10px) |

Rules:
- Style through theme tokens and shadcn components only. No hardcoded hex values or arbitrary Tailwind colors like `bg-[#...]` in components.
- If a new color is needed, ask first and add it to this file.
- One filled teal button per view; everything else is the quiet (outlined) variant.
- Inputs: `--raised` background, `--line-2` inset border, teal border plus `0 0 0 3px rgb(var(--accent-rgb) / .2)` ring on focus, red inset border when `aria-invalid="true"`, error text in `--error-text` linked via `aria-describedby`.
- Focus: `:focus-visible { outline: 2px solid var(--mint); outline-offset: 3px; border-radius: 6px; }`.
- Touch targets at least 40px tall (46px for full-width buttons and inputs).

## 5. Status colors (AssetFlow-specific)

Statuses are functional, not decorative, so they use the existing palette. Every status shows a text label; color is never the only signal. Pills: `border-radius: 999px`, `--fs-xs`, `padding: .1rem .55rem`, tinted background at about 10 to 14% of the text color.

| Status meaning | Pill text | Pill tint |
| --- | --- | --- |
| Active / healthy | `--mint` | `rgb(var(--accent-rgb) / 0.12)` |
| Pending / not yet live | `--info-text` | `rgb(127 168 201 / 0.14)` |
| Needs attention / expiring soon | `--amber` | `rgba(251, 191, 36, 0.1)` |
| Expired / problem | `--error-text` | `rgb(248 113 113 / 0.12)` |
| Archived (separate from status) | `--muted` | `rgb(var(--text-rgb) / 0.07)` |

Mapping of the `AssetStatus` enum (Theme setup, `src/components/status-pill.tsx`):

| Enum value | Label | Pill row |
| --- | --- | --- |
| `ACTIVE` | Active | Active / healthy |
| `PENDING` | Pending | Pending / not yet live |
| `NEEDS_ATTENTION` | Needs attention | Needs attention |
| `INACTIVE` | Inactive | Archived style (grey): inactive is not necessarily a problem |
| `archivedAt` set | Archived | Archived |

Every pill starts with a small dot in its own text color (Task 7.3); the label stays, so color is still not the only signal.

The red "Expired / problem" row is unused until a status needs it.

## 6. Application layout and data display

The portfolio's pinned scroll sections, reveal-on-scroll animations, and profile column are portfolio-specific and are NOT used here.

- **App shell:** a left sidebar (`--sidebar` background, right border `--line`) with navigation, and a main area on `--ink`. Below 1024px the sidebar becomes a slide-in drawer (focus trapped, closes on Escape, focus returns to the opener). Sidebar order: wordmark, workspace name and role (mono label), the Main navigation (icon and label; the current page on `--raised` in `--mint` with a 2px teal left edge), then the user's name and email and a quiet Sign out at the bottom.
- **Page area:** every app page uses the same centered area (`max-w-6xl`, `px-4 py-10`, `sm:px-8`), so page titles line up from screen to screen. Narrower content (forms, the assistant) sits in a left-aligned `max-w-4xl` column inside it, never in a narrower centered page. Not-found and error states use the same area, aligned like a page title.
- **Page header:** optional mint kicker, page title, one-line `--muted` description, primary action on the right.
- **Cards and panels:** `--raised`, radius 12px, 1px inset `--line` border. Active or selected items get a teal edge (`inset 0 0 0 1px var(--teal)`).
- **Tables (asset list):**
  - Header row: mono uppercase label style in `--muted`.
  - Rows separated by 1px `--line` rules; row hover `--raised-2`; no zebra striping.
  - Domains, IDs, counts, and dates in mono with tabular numbers; names and notes in the sans.
  - Wide tables scroll inside their own container, never the page body.
  - Empty, loading, and error states are designed, not left blank: a calm `--muted` message and one clear action.
- **Key/value lists** (asset detail page): the portfolio's `.kv` pattern, with a `--muted` term column and hairline rules.
- **Activity history:** mono timestamps, a hairline vertical rule, actor and change in the sans, old to new values in mono.
- **Dashboard counts:** large mono tabular numbers (`--fs-xl`) on `--raised` cards, with `--muted` labels. Simple bars only, in `--teal`. A counts strip (Total, then one tile per status with its pill) leads the dashboard; every tile links to the list with that filter.
- **Attention panel:** a `--raised` panel with a mono-label header and an optional "View all N" link in `--mint`; rows separated by `--line` rules (name in the sans, domain in mono below it; assignee and date on the right), whole row a link with `--raised-2` hover. When empty, one calm `--muted` line.
- **Filter bar:** one row from 1024px (search, then selects with screen-reader-only labels), wrapping below. It stays a GET form with a visible quiet Apply; with JavaScript a select applies on change and search on Enter.
- **People and categories in rows:** assignee initials in a small round `--raised-2` chip with a `--line` hairline (mono, about 0.65rem) next to the name; a category line icon next to the category label. Both are decorative next to the text, never instead of it.
- **Activity timeline:** one small round icon per action (created, edited, archived, restored) on the hairline rule.
- **Icons:** inline SVG line icons, `stroke: currentColor`, stroke width 1.8, round caps and joins. `--muted` normally, `--mint` when active.

## 7. Motion and accessibility

- Easing `--ease`; `.2s` for color, background, and border changes; `.25 to .3s` for drawers.
- No decorative animation in data screens. All motion sits behind `@media (prefers-reduced-motion: no-preference)`, and content never depends on animation or JavaScript to be visible.
- Keep text on `--ink` at `--muted` or brighter. Put only `--on-accent` on `--teal-deep`.
- Do not use the "faint" text tier (22 to 35% opacity) for anything a user must read. It is for decorative line numbers only.
- Provide a skip link. Announce success and copy actions through a polite `aria-live` region.
- Check layouts at 375, 768, 1366, and 1440 wide.

## 8. Checklist for each new screen

- [ ] Uses theme tokens and shadcn components only; no hardcoded colors
- [ ] Background `--ink`, cards `--raised` with a `--line` inset border
- [ ] One filled teal button per view
- [ ] Data (IDs, domains, dates, counts) in mono; prose in the sans
- [ ] Statuses use the pill mapping, with text labels
- [ ] Loading, empty, success, and error states are styled
- [ ] Mint focus outline visible on every interactive element
- [ ] Checked at the four widths above
