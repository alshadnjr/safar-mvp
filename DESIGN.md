# Safar MVP UI redesign

Status: proposal for approval. No client code has been changed yet.

Scope: `client/` only, plus the Safar logo assets and the README sections that
describe the UI. Server, API contracts, SIH and Jain logos, `LICENSE` and the
connection sentence are untouched.

## 1. Goals

1. Make the day-by-day itinerary the centre of the page, not a card grid below
   a form.
2. Feel calm and professional: one accent, neutral surfaces, 1px borders, no
   gradients, no shadows, no emoji.
3. Keep every claim honest. The UI shows only data the API actually returns.
4. Meet WCAG 2.2 AA at 1440px and 390px, with full keyboard access.

Non-goals: new product features, new endpoints, maps, accounts, weather,
bookings, editing, export. See section 11 for the ideas that were dropped
because the backend cannot support them.

## 2. Principles and UX laws

| Principle | How it shows up |
| --- | --- |
| Calm by default | One accent (deep teal) used only for the primary action, focus, and active state. Everything else is neutral. |
| Timeline first | The itinerary occupies the widest column and the visual top of the results area. The form is a compact rail. |
| Plain text | Short sentences, sentence case, no exclamation marks, no marketing adjectives. |
| Honest states | Loading, empty, error and success are explicit. The UI never claims AI output when the API may have returned the deterministic fallback. |

UX laws used, with the concrete decision each one drives:

- **Hick's law.** Five inputs and five interest checkboxes, no more. Interests
  stay a fixed five-item set that mirrors the client constant.
- **Miller's law.** Inputs are grouped into "Trip brief" (destination, days,
  people, budget) and "Interests", so the form reads as two chunks.
- **Jakob's law.** Standard labelled inputs, a native number input, a native
  checkbox group, and one primary button. No custom widgets for basic input.
- **Fitts's law.** Primary and secondary buttons are 44px high. Icon buttons are
  44x44px. Inline links have a 24x24px minimum target.
- **Law of proximity.** Budget summary sits directly above the timeline it
  describes. Load-a-trip and local experiences are separate panels in the rail.
- **Von Restorff.** Exactly one filled button per view (Generate). Save, load and
  search are outlined.
- **Peak-end rule.** The save result ends with the itinerary ID in a success
  notice plus a copy action, because the ID is the only way back to the trip.
- **Doherty threshold.** Every submit flips the button label and shows a status
  line within one frame; no spinner-only feedback.
- **Tesler's law.** Validation limits (1 to 30 days, 1 to 50 people, budget
  >= 0, 100-character destination, 10 interests) are enforced in the inputs so
  the user does not have to learn them from a 400 response.
- **Aesthetic-usability effect.** Consistent spacing, one type family, one
  accent, and quiet borders do the visual work instead of decoration.

## 3. Colour tokens

Two themes, both defined as CSS custom properties on `:root` and
`[data-theme="dark"]`. Light is the default. The theme follows
`prefers-color-scheme` until the user picks one with the header toggle, which is
stored in `localStorage` under `safar-theme`.

### 3.1 Light

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#F6F7F5` | Page background |
| `--surface` | `#FFFFFF` | Panels, inputs, timeline rows |
| `--surface-muted` | `#EFF2EF` | Day header bands, skeleton blocks |
| `--text` | `#18211E` | Body and headings |
| `--text-muted` | `#59645F` | Hints, secondary labels, addresses |
| `--border` | `#D5DBD6` | 1px dividers and panel borders |
| `--border-strong` | `#6F7B75` | Input borders on hover, timeline spine |
| `--accent` | `#0F6E63` | Primary button, links, active day marker |
| `--accent-hover` | `#0B5A51` | Primary button hover |
| `--accent-soft` | `#E3F1EE` | Selected interest chip, active nav tint |
| `--on-accent` | `#FFFFFF` | Text on accent fills |
| `--focus` | `#0F6E63` | Focus ring |
| `--success` / `--success-soft` | `#17643F` / `#E8F4ED` | Saved notice |
| `--warning` / `--warning-soft` | `#7A4E00` / `#FBF1DA` | Rate limit, cache notes |
| `--danger` / `--danger-soft` | `#A1261E` / `#FBEAE8` | Validation and request errors |

### 3.2 Dark

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0D1412` | Page background |
| `--surface` | `#121B18` | Panels, inputs, timeline rows |
| `--surface-muted` | `#16211D` | Day header bands, skeleton blocks |
| `--text` | `#EDF3F0` | Body and headings |
| `--text-muted` | `#A7B5AE` | Hints, secondary labels, addresses |
| `--border` | `#2A3933` | 1px dividers and panel borders |
| `--border-strong` | `#74857D` | Input borders on hover, timeline spine |
| `--accent` | `#0F6E63` | Primary button fill |
| `--accent-hover` | `#138577` | Primary button hover |
| `--accent-ink` | `#6FD3C1` | Accent-coloured text and icons on dark |
| `--accent-soft` | `#123B35` | Selected interest chip |
| `--on-accent` | `#FFFFFF` | Text on accent fills |
| `--focus` | `#6FD3C1` | Focus ring |
| `--success` / `--success-soft` | `#86D6A8` / `#163025` | Saved notice |
| `--warning` / `--warning-soft` | `#F2C66D` / `#33270F` | Rate limit, cache notes |
| `--danger` / `--danger-soft` | `#FFB4AB` / `#3A1D1A` | Validation and request errors |

Rule: on dark surfaces, teal text uses `--accent-ink`, never `--accent`, because
`#0F6E63` on `#0D1412` is only 3.05:1.

### 3.3 Measured contrast (WCAG 2.x formula)

| Pair | Ratio | AA text | AA large / UI |
| --- | --- | --- | --- |
| Light text on bg | 15.33:1 | Pass | Pass |
| Light text on surface | 16.47:1 | Pass | Pass |
| Light muted on bg | 5.73:1 | Pass | Pass |
| Light muted on surface | 6.15:1 | Pass | Pass |
| Light accent on bg | 5.70:1 | Pass | Pass |
| Light accent on surface | 6.12:1 | Pass | Pass |
| White on light accent | 6.12:1 | Pass | Pass |
| Light accent on accent-soft | 5.27:1 | Pass | Pass |
| Light border-strong on surface | 4.41:1 | n/a | Pass (input boundary) |
| Light danger on surface | 7.47:1 | Pass | Pass |
| Light danger on danger-soft | 6.42:1 | Pass | Pass |
| Light success on surface | 7.16:1 | Pass | Pass |
| Light success on success-soft | 6.34:1 | Pass | Pass |
| Light warning on surface | 7.20:1 | Pass | Pass |
| Light warning on warning-soft | 6.41:1 | Pass | Pass |
| Dark text on bg | 16.59:1 | Pass | Pass |
| Dark text on surface | 15.62:1 | Pass | Pass |
| Dark muted on bg | 8.76:1 | Pass | Pass |
| Dark muted on surface | 8.25:1 | Pass | Pass |
| Dark accent-ink on surface | 9.84:1 | Pass | Pass |
| Dark accent-ink on accent-soft | 6.91:1 | Pass | Pass |
| White on dark accent fill | 6.12:1 | Pass | Pass |
| Dark border-strong on surface | 4.51:1 | n/a | Pass (input boundary) |
| Dark danger on surface | 10.34:1 | Pass | Pass |
| Dark success on surface | 10.20:1 | Pass | Pass |
| Dark warning on surface | 10.93:1 | Pass | Pass |

`--border` (`#D5DBD6`, 1.41:1; `#2A3933`, 1.45:1) is a decorative divider only.
Any boundary that carries meaning (input edge, focus, selected chip) uses
`--border-strong`, `--accent` or `--focus`, all above 3:1.

### 3.4 Budget category tints

Category identity is carried by the legend text (name, amount, percent), not by
colour. The bar uses four teal tints plus a neutral fallback for unknown keys:

| Key | Light | Dark |
| --- | --- | --- |
| `food` | `#0F6E63` | `#6FD3C1` |
| `activities` | `#3E8C82` | `#4FA99A` |
| `transport` | `#7DB0A7` | `#357F75` |
| `misc` | `#B9D2CD` | `#245A53` |
| any other key | `#8A948F` | `#5A6660` |

Segments are separated by a 1px gap in `--surface` so adjacent tints stay
distinguishable without relying on hue. Unknown keys are shown as-is in the
legend (the API is the source of truth for category names).

## 4. Typography

Families, self-hosted through npm packages that ship woff2 files, bundled by Vite
with no runtime CDN. Package names and versions were checked against the
registry: `@fontsource-variable/ibm-plex-sans` 5.3.1 (variable) and
`@fontsource/ibm-plex-mono` 5.3.2 (static 400/500/600, because Fontsource has no
variable Plex Mono package).

- `--font-sans: "IBM Plex Sans Variable", "IBM Plex Sans", system-ui, sans-serif`
- `--font-mono: "IBM Plex Mono", ui-monospace, monospace`

Plex Mono is used only for times (`09:00`), money, percentages, day numbers and
itinerary IDs, with `font-variant-numeric: tabular-nums`. Everything else is
Plex Sans.

Scale (rem, 16px root, line heights tuned per role):

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `--text-xs` | 0.75rem / 1.4 (12/17) | 500 | Meta labels, badges, table headers |
| `--text-sm` | 0.8125rem / 1.5 (13/19.5) | 400 | Hints, addresses, footnotes |
| `--text-base` | 0.875rem / 1.6 (14/22.4) | 400 | Inputs, buttons, body in panels |
| `--text-md` | 1rem / 1.6 (16/25.6) | 400 | Activity descriptions, default body |
| `--text-lg` | 1.125rem / 1.4 (18/25.2) | 600 | Panel titles, day headings |
| `--text-xl` | 1.375rem / 1.3 (22/28.6) | 600 | Itinerary destination heading |
| `--text-2xl` | 1.75rem / 1.2 (28/33.6) | 600 | Page title, desktop |
| `--text-3xl` | 2.25rem / 1.15 (36/41.4) | 600 | Page title, wide desktop only |

Rules: max 72 characters per line for prose (`max-width: 65ch`), headings
`text-wrap: balance`, no text below 12px, no all-caps except 12px meta labels
with `letter-spacing: 0.04em`, `font-weight` never below 400.

## 5. Space, shape, borders, icons

- Spacing scale (px): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Only these values.
- Radii: `--radius-sm: 4px` (badges), `--radius-md: 6px` (inputs, buttons),
  `--radius-lg: 8px` (panels, notices), `--radius-pill: 999px` (chips).
- Borders: `1px solid var(--border)` on every panel, input and divider. No
  shadows anywhere, including focus (focus is an outline, not a shadow).
- Icon size: 16px inline with 14px text, 20px in buttons, 24px in empty states.
  Stroke style comes from Phosphor's default regular weight; no duotone, no fill
  variants except the active theme icon.
- Icons never carry meaning alone: each icon button has `aria-label`, each
  status icon is paired with text.

## 6. Layout

Grid: 12 columns, 24px gutter, content max width 1200px, page padding 40px at
>= 1280px, 24px at 768 to 1279px, 16px below 768px.

Breakpoints: 390 (mobile reference), 768 (tablet), 1200 (desktop reference),
1440 (wide reference). Layout is fluid between them, no fixed pixel widths for
text blocks.

### 6.1 Desktop, 1440 x 900

```
+----------------------------------------------------------------------------+
| [S] Safar            No login required                    [Sun/Moon]        |  header 64
+----------------------------------------------------------------------------+
|                                                                            |
|  Plan a trip, day by day.                                    72ch max      |  page title
|  Enter a destination, days, people and a budget.                             |
|  Saved trips are readable by anyone with the ID.                            |
|                                                                            |
|  +---------------------------+  +---------------------------------------+  |
|  | TRIP BRIEF                |  | ITINERARY                             |  |
|  |                           |  |                                       |  |
|  | Destination               |  | Lisbon                2 days, 2 people |  |
|  | [ Lisbon              ]   |  | $200 total  $100 per day              |  |
|  |                           |  |                                       |  |
|  | Days        People        |  | [====food====][==activities==][=t..=] |  |
|  | [ 3 ]       [ 1 ]         |  | food $50 25%  activities $70 35% ...  |  |
|  |                           |  |---------------------------------------|  |
|  | Budget per person         |  | Day 1                                 |  |
|  | [ 100                 ]   |  | 09:00  City tour              $22     |  |
|  |                           |  |        description text               |  |
|  | Interests                 |  | 14:00  Local food experience  $32     |  |
|  | [x] food [ ] culture ...  |  |        description text               |  |
|  |                           |  | Day 2                                 |  |
|  | [ Generate ] [ Save ]     |  | 09:00  ...                            |  |
|  |                           |  |                                       |  |
|  | +-----------------------+ |  |                                       |  |
|  | | LOCAL EXPERIENCES     | |  |                                       |  |
|  | | [ Lisbon          ][Q]| |  |                                       |  |
|  | | Sample Cafe Alpha     | |  |                                       |  |
|  | | catering.restaurant   | |  |                                       |  |
|  | | 1 Avenida Demo        | |  |                                       |  |
|  | +-----------------------+ |  |                                       |  |
|  |                           |  |                                       |  |
|  | +-----------------------+ |  |                                       |  |
|  | | LOAD SAVED TRIP       | |  |                                       |  |
|  | | [ itinerary id    ]   | |  |                                       |  |
|  | | [ Load itinerary ]    | |  |                                       |  |
|  | +-----------------------+ |  |                                       |  |
|  +---------------------------+  +---------------------------------------+  |
|                           rail 360                     main, minmax(0,1fr) |
+----------------------------------------------------------------------------+
| Built by a team from Jain University for Smart India Hackathon 2026.       |
+----------------------------------------------------------------------------+
```

- Shell: `grid-template-columns: 360px minmax(0, 1fr)`, 32px gap, rail first.
- The rail is `position: sticky; top: 88px; align-self: start` so the form stays
  reachable while the timeline scrolls. It stops being sticky below 1200px.
- The page title block sits above the grid, full width.
- Budget summary is the first block of the itinerary column, directly under the
  destination heading. It is not in the rail, because it describes the timeline.
- The rail panels stack in this order: Trip brief, Local experiences, Load saved
  trip. The order matches the likely task sequence and keeps "Save" next to
  "Generate".
- Empty state (no itinerary yet) fills the itinerary column with a short
  three-line explanation and no fake data.

### 6.2 Mobile, 390 x 844

```
+----------------------------------+
| [S] Safar              [Sun]     |  header 56
+----------------------------------+
| Plan a trip, day by day.         |
| Enter a destination, days,       |
| people and a budget.             |
| Saved trips are readable by      |
| anyone with the ID.              |
|                                  |
| +------------------------------+ |
| | TRIP BRIEF          [Collapse]| |
| | Destination                  | |
| | [ Lisbon                   ] | |
| | Days         People          | |
| | [ 3 ]        [ 1 ]           | |
| | Budget per person            | |
| | [ 100                      ] | |
| | Interests                    | |
| | [x] food  [ ] culture        | |
| | [ ] adventure [ ] relax      | |
| | [ ] nature                   | |
| | [ Generate ]  [ Save ]       | |
| +------------------------------+ |
|                                  |
| +------------------------------+ |
| | ITINERARY                    | |
| | Lisbon                       | |
| | 2 days, 2 people             | |
| | $200 total  $100 per day     | |
| | [===bar segments===]         | |
| | food $50 25%                 | |
| | activities $70 35%           | |
| | transport $40 20%            | |
| | misc $40 20%                 | |
| |------------------------------| |
| | Day 1                        | |
| | | 09:00  City tour     $22   | |
| | |        description         | |
| | | 14:00  Local food    $32   | |
| |------------------------------| |
| | Day 2                        | |
| | | ...                        | |
| +------------------------------+ |
|                                  |
| +------------------------------+ |
| | LOCAL EXPERIENCES            | |
| | [ Lisbon            ] [Find] | |
| | ...                          | |
| +------------------------------+ |
|                                  |
| +------------------------------+ |
| | LOAD SAVED TRIP              | |
| | [ itinerary id             ] | |
| | [ Load itinerary ]           | |
| +------------------------------+ |
| Built by a team from Jain ...    |
+----------------------------------+
```

- Single column, 16px page padding, panels full width, 8px panel radius.
- Days and People share a two-column row at 390px; below 360px they stack.
- Buttons go full width in the form, primary first, with 8px gap.
- Timeline spine moves from a 56px time column to a 48px time column; time stays
  in Plex Mono so rows align.
- After a successful generate on mobile, the "Trip brief" panel collapses to a
  one-line summary (`Lisbon, 2 days, 2 people, $100 per person` plus an "Edit"
  button) and focus moves to the itinerary heading. This is client state only.
- No fixed or sticky bottom bar, so the mobile browser chrome never covers
  content. The theme toggle stays in the header.

## 7. Components

| Component | Variants and states |
| --- | --- |
| `SiteHeader` | Logo, optional "No login required" text, theme toggle. Static, 1px bottom border. |
| `Logo` | Flat mark plus wordmark. 28px mark in header, 40px in the page title on mobile. |
| `ThemeToggle` | Icon button, `aria-label` "Switch to dark theme" / "Switch to light theme", `aria-pressed`, 44x44px. |
| `PageIntro` | Title, one-line description, saved-trip privacy note. |
| `TripBriefForm` | default, focused, invalid (per field), submitting (generate), saving, collapsed (mobile only). |
| `Field` | Label, optional hint, input, inline error with `aria-describedby`, `aria-invalid`. |
| `NumberField` | Native `type="number"` with min/max/step 1, unit suffix text ("days", "people", "$"). |
| `InterestChip` | Unchecked, checked, focus. Native checkbox visually restyled, label text always visible. |
| `Button` | primary, secondary, ghost, icon. States: default, hover, active, focus-visible, disabled, busy (label changes, `aria-busy` on form). |
| `Panel` | Title, optional description, body, 1px border, 8px radius. |
| `Notice` | info, success, warning, error. Icon plus text. `role="status"` for info/success, `role="alert"` for error. |
| `Timeline` | Ordered list of `DaySection`, 2px spine in `--border-strong`, 12px node per day. |
| `DaySection` | Day number in Plex Mono, day total, activity list. Sticky subheader on desktop only. |
| `ActivityRow` | Time, title, description, estimated cost, type icon. Optional local-pick chip is not used (section 11, gap 6). |
| `BudgetSummary` | Total, per day, stacked bar, legend list. Empty state when total is 0. Warning text when activity costs and total disagree. |
| `LocalExperiences` | idle, loading, success (1 to 15 items), empty, error, rate limited. |
| `ExperienceItem` | Name, humanised category, address. No photo, rating or distance. |
| `LoadTrip` | idle, loading, invalid id (client check), not found, error. |
| `EmptyState` | Short heading, one sentence, optional primary action ("Generate a trip"). |
| `TimelineSkeleton` | Three neutral blocks, `aria-hidden`, paired with a live status line. |
| `CopyId` | Ghost icon button with "Copy ID" label, switches to "Copied" for 2 seconds. |
| `SiteFooter` | Connection sentence exactly as provided, plus "MIT License" link. |

Content rules for every component:

- Sentence case. No emoji, no em dashes, no exclamation marks.
- Buttons are verbs: Generate, Save, Load itinerary, Find experiences, Copy ID.
- Errors say what happened and what to do: "That ID is not valid. Check the 24
  character ID and try again."
- Empty states say what will appear: "Your day-by-day plan will appear here."
- No invented counts, ratings, prices or distances.

## 8. Interaction and states

### 8.1 Generate

1. Submit validates the form natively and focuses the first invalid field.
2. Form gets `aria-busy="true"`, Generate becomes "Generating", a status line
   reads "Generating your itinerary". The timeline column shows the skeleton.
3. Success: skeleton is replaced by the timeline, the status line is removed,
   and a success notice is not shown (the timeline itself is the confirmation).
   On mobile the form collapses and focus moves to the itinerary heading.
4. Error: skeleton is removed, the previous itinerary (if any) stays visible, and
   an error notice appears above the form with the server message when present.

### 8.2 Save

Save is available only with a non-empty destination. On success, the notice
reads "Saved. ID: <id>" with a copy button, and the timeline switches to the
saved document. On error, the notice keeps the previous itinerary intact.

### 8.3 Load

Client checks the ID shape (24 hex characters) before calling the API and shows
"That ID is not valid" without a request. Server 404 shows "No trip found for
that ID". A successful load replaces the timeline and scrolls to its heading.

### 8.4 Local experiences

Submit searches. Results replace the previous list. Empty, 404 and 429 states
are distinct: "No places found for that destination", "That destination could
not be located", "Too many requests. Wait a minute and try again."

### 8.5 State matrix

| Area | Empty | Loading | Success | Error |
| --- | --- | --- | --- | --- |
| Itinerary | Intro copy, no fake rows | Skeleton plus status | Timeline plus budget | Notice, previous data kept |
| Save | Button disabled until destination | "Saving" plus status | ID notice with copy | Notice, no data loss |
| Load | Hint with ID format | "Loading" plus status | Timeline replaces view | Inline error under input |
| Experiences | Short hint | "Searching" plus status | List of 1 to 15 | Inline error under form |

## 9. Motion

Tokens: `--dur-1: 120ms`, `--dur-2: 160ms`, `--dur-3: 200ms`,
`--dur-4: 250ms`, `--ease-out: cubic-bezier(0.2, 0, 0, 1)`,
`--ease-in: cubic-bezier(0.4, 0, 1, 1)`.

| Element | Motion | Duration |
| --- | --- | --- |
| Button, input, chip hover and focus | background, border, outline colour | 120ms |
| Notice enter | opacity 0 to 1, translateY 4px to 0 | 160ms ease-out |
| Panel collapse/expand (mobile) | grid-template-rows 0fr to 1fr, opacity | 200ms |
| Timeline replace | opacity 0 to 1 | 160ms |
| Day marker | background colour change | 160ms |
| Copy ID confirmation | text swap, no animation | instant |

No entrance stagger, no shimmer, no parallax, no auto-playing motion, no
transitions on `height` or `width` for layout-critical elements. Under
`prefers-reduced-motion: reduce`, all durations collapse to 1ms and transforms
are removed, leaving only instant state changes.

## 10. Accessibility (WCAG 2.2 AA)

- **Structure.** One `h1`, section `h2`s, day `h3`s, activity `h4`s. Header,
  nav-free `main`, `footer` landmarks. Skip link "Skip to itinerary" as the first
  focusable element.
- **Keyboard.** All controls reachable in DOM order. No traps. Timeline rows are
  not focusable because they are not interactive; the copy button and form
  controls are. Visible `:focus-visible` outline: 2px `--focus` with 2px offset
  and 2px radius. `scroll-margin-top: 88px` on headings so sticky headers never
  obscure focused or targeted content (2.4.11).
- **Target size.** 44x44px for buttons and icon buttons, 24x24px minimum for
  links and checkbox targets (2.5.8).
- **Forms.** Every input has a visible label. Hints and errors are wired with
  `aria-describedby`; invalid fields get `aria-invalid="true"`. The error notice
  is `role="alert"` and the first invalid field receives focus on submit.
- **Status messages.** `role="status"` for progress and success, `role="alert"`
  for errors, both in the same DOM position so they are announced reliably.
- **No colour-only meaning.** Selected chips add a check icon and a 2px border.
  Budget segments are paired with a text legend. Error and success notices have
  icons and explicit words. Day markers use text labels.
- **Contrast.** All text pairs meet 4.5:1, all meaningful boundaries meet 3:1
  (section 3.3).
- **Reflow and zoom.** No horizontal scroll at 320px, usable at 200% zoom,
  text spacing overrides do not clip content (1.4.12).
- **Reduced motion.** Section 9.
- **Language and titles.** `<html lang="en">`, document title "Safar, trip
  planner". Theme changes set `color-scheme` so native controls match.
- **Consistency.** Help text, error placement and button order are identical in
  every panel. Destination typed in the trip brief prefills the local
  experiences field when empty, to avoid redundant entry (3.3.7).
- **Copy.** Plain language, no jargon, no time-limited actions.

Verification: axe-core scan at 1440x900 and 390x844, keyboard-only pass, 200%
zoom pass, and `prefers-reduced-motion` pass. Any violation is fixed before the
screenshots are taken.

## 11. Gaps: design ideas the backend cannot support

These were considered for the redesign and are excluded, or adjusted, because
the current API cannot support them. No server changes are proposed.

1. **Trip dates and a date picker.** The API accepts `days` (1 to 30) only. There
   is no start date, end date or calendar field, and no timezone. The UI shows
   "2 days" and never a date range.
2. **Weather and weather-aware replanning.** No weather endpoint exists and the
   README lists replanning as not implemented. No weather chip, forecast or
   "indoor alternative" is shown.
3. **Currency selection and locale money formatting.** `budget`, `totalBudget`
   and `estimatedCost` are unitless numbers with no currency code. The current
   product already renders `$`, so the redesign keeps a single `$` presentation
   and documents it as an assumption. No currency switcher.
4. **Destination and place imagery.** Itinerary responses have no images. Local
   experiences return only `name`, `address`, `category`, `lat`, `lon`. No
   photos, thumbnails or hero images.
5. **Ratings, reviews, price level, opening hours, booking links.** None of these
   fields are returned by Geoapify extraction or stored by the API. The place
   rows show name, category and address only.
6. **A "local pick" badge on activities.** The Gemini prompt asks for
   `localPick: true`, but `ActivitySchema` in `server/src/models/Itinerary.js`
   does not declare the field, so it is dropped when a trip is saved. Unsaved AI
   responses would show the badge and loaded trips would not. To keep saved and
   unsaved views identical, the badge is not used. Fixing this needs a server
   schema change.
7. **Distance from the destination centre or walking time.** `lat` and `lon` are
   returned per place, but the geocoded centre is not returned and there is no
   routing service. No distance or travel time is displayed.
8. **Map view.** Coordinates exist, but there is no tile provider, API key or map
   dependency, and adding one would be a new feature and a new external
   dependency. No map.
9. **Trip library, history or accounts.** There is no list endpoint and no auth.
   Only load-by-ID is possible, and the UI repeats the README warning that
   anyone with an ID can read that trip.
10. **Editing, reordering, deleting or duplicating activities and trips.** No
    PATCH or DELETE routes exist. The timeline is read-only.
11. **Sharing links, PDF export, print layout, calendar export.** No share or
    export endpoint. A print stylesheet alone would be a new, unverified surface,
    so it is out of scope.
12. **Filtering, sorting or paginating local experiences.** The endpoint accepts
    only `destination`, returns at most 15 items and caches for 24 hours. No
    filter chips, sort control or "load more".
13. **Labelling output as AI or sample fallback.** The response has no flag that
    distinguishes Gemini output from the deterministic fallback. The UI
    therefore makes no claim about how a plan was produced.
14. **Activity duration, travel time between stops, or timezone-aware times.**
    `time` is a plain `HH:MM` string. No end time or duration is shown.
15. **Regenerating a single day.** No per-day endpoint.
16. **Budget consistency guarantees.** Activity costs are not guaranteed to sum
    to `totalBudget`, and AI output is not schema-validated. The budget summary
    shows the API totals, and when the summed activity costs differ from the
    reported total it says so in plain text instead of silently reconciling.
17. **Per-person versus total clarity.** `budget` is per person, `totalBudget` is
    budget times people. The UI labels both explicitly and never mixes them.

## 12. Assets and implementation notes

- **Logo.** Redraw `docs/logos/safar.svg` and `client/public/favicon.svg` as one
  flat mark: a solid teal square with a white route line and pin, no gradient, no
  shadow, 32px grid. The wordmark is live text in Plex Sans 600, not an image.
  SIH and Jain logos are not touched.
- **Icons.** `@phosphor-icons/react`, regular weight, 16/20/24px. Initial set:
  MapTrifold, MapPin, Clock, Wallet, Users, Sun, Moon, Warning, CheckCircle,
  MagnifyingGlass, FloppyDisk, FolderOpen, Copy, ArrowClockwise, CaretDown.
- **Files.** `client/src/styles/{tokens,base,layout,components}.css` imported by
  `client/src/styles/index.css`; components under `client/src/components/` with
  the names in section 7; shared primitives in
  `client/src/components/primitives/`.
- **Dependencies added (client only).** `@fontsource-variable/ibm-plex-sans`,
  `@fontsource/ibm-plex-mono`, `@phosphor-icons/react`. If the registry is
  unreachable during the build, the fonts fall back to vendored woff2 files in
  `client/src/assets/fonts/` and the icons to inline SVG, and this document will
  be updated with the actual choice.
- **Removed.** Inter from the CSS stack, the indigo `#7c5cff` accent, the header
  gradient, and the dark-only theme.
- **README.** Update the UI description, screenshots, demo and tech stack rows
  after the build is verified. The connection sentence, LICENSE and the SIH and
  Jain logos stay as they are.

## 13. Verification plan (after approval)

1. `cd client && npm run lint && npm run build`.
2. `cd server && npm test` and `npm run lint` (unchanged code, regression check).
3. `npm audit --audit-level=moderate` in both packages.
4. Playwright at 1440x900 and 390x844: generate, save, reload, load, local
   experiences, bad input (blank destination, 31 days, malformed ID), empty,
   loading, error states, keyboard tab order, reduced motion.
5. axe-core scan at both viewports; zero violations at `serious` and `critical`.
6. Retake `docs/screenshots/` (generate, save, load, local experiences, mobile),
   `docs/demo.mp4` (20s) and `docs/demo.gif` (20s), each under 10 MB, using a
   temporary MongoDB, fake API keys and seeded sample places, with a visible
   SAMPLE DATA badge in the capture only.
7. Write `REPORT.md` with real command output, measured results, and an
   Unverified section.

## 14. Approval checklist

Please confirm or change these four decisions before I build:

1. **Theme:** light by default, follows the OS, manual toggle in the header,
   choice stored locally.
2. **Desktop layout:** 360px form rail plus flexible timeline column, as drawn in
   6.1, with the rail sticky above 1200px.
3. **Local pick badge:** dropped, because `localPick` is not stored (gap 6). The
   alternative is a small server schema change, which is out of scope.
4. **Currency:** keep a single `$` presentation with no switcher (gap 3).

Also confirm the copy in section 7 and the token values in section 3, in
particular `#0F6E63` as the only accent and the four teal budget tints instead
of multi-hue categories.
