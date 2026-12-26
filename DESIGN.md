# SAFAR design

## Subject, reader, job

SAFAR plans a trip and keeps it workable when it rains. The reader is a traveller in India, often on a phone, often outdoors, often with family waiting. The product's one job: show which part of today is about to get wet and what to do instead.

## The one bold thing: the day strip

Every day is drawn as one horizontal strip of hours. Rain sits on the same axis as the stops, so a clash is something you see, not something you read. The strip is the hero of the landing page (you can drag the rain), the header of each day in a trip, and the weather page. Everything around it stays quiet.

    rain   ............######............      height = chance of rain, by hour
    stops  [Palace   ][Lunch][Lake  !!][Market ]
    hours  08    10    12    14    16    18

## Tokens

The palette comes from the SAFAR mark: teal pin, navy wordmark.

| Token | Light | Dark | Use |
|---|---|---|---|
| ground | #F3F5F5 | #131B22 | page |
| panel | #FFFFFF | #1A242D | working surfaces |
| ink | #1E2833 | #E9EEF0 | text (logo navy) |
| ink-2 | #52606C | #A3B1BB | secondary text, 4.5:1 or better |
| line | #D5DCDF | #2E3B46 | borders, the only depth cue |
| teal | #006F66 | #2CC5B6 | the single accent: action, selection, route |
| rain | #3E5FA8 | #8FAEE8 | data colour, rain only, never a button |
| alert | #A3440F | #F0A070 | at risk or over budget only |

Rain and alert are data colours. They are always paired with text or an icon, never colour alone.

## Type

IBM Plex Sans for everything, IBM Plex Mono only for clock times and money in columns, where digits must line up. Scale: 13, 14, 16, 20, 28, 44, 72. Display sizes are weight 600, tracking -0.03em. Text is never below 13px. Headings are sentence case. No capitals as decoration, no small label above every heading.

## Space, shape, layout

- 4px base: 4, 8, 12, 16, 24, 32, 48, 80.
- Radius says what a thing is: 0 for page regions and lists, 4px for controls, full for the route pins. Lists are ruled rows, not cards.
- Content is left aligned. The trip page is a list with a map beside it on wide screens; on a phone it is one column with a bottom tab bar.

## Motion

120 to 250 ms, ease-out, transform and opacity. Motion only answers an action: a stop swapping, a panel opening, a toast. Nothing animates in on scroll except the landing walkthrough, which steps with the reader. `prefers-reduced-motion` removes all of it and shows the final state.

## House rules

No gradients, shadows, emojis or em dashes. Phosphor icons. No Inter, no Lucide.

## UX laws applied

| Law | Where |
|---|---|
| Hick | Planner asks one question per screen, five in total |
| Fitts | Touch targets are 44px on phones; the primary action sits at the bottom edge |
| Jakob | Map, list and date patterns behave the way people expect |
| Doherty | Swaps are computed in the browser, so feedback is immediate |
| Peak-end | Every swap ends with a clear before and after, and an undo |
| Tesler | Travel time, rain and budget checks run by themselves |
| Postel | Accepts "Coorg", "Kodagu" or "Madikeri" |

## Honesty rules

These are product rules, not copy notes.

1. Never invent a place, a coordinate, a forecast or a traffic level.
2. Every estimate says it is an estimate. Every result says where it came from.
3. If a service is down, say which one and what still works.
4. The rain rehearsal is always labelled as a rehearsal.

## Reference patterns used

| Reference | Pattern taken |
|---|---|
| Apple | One idea per step in the landing walkthrough |
| Duolingo | One decision per screen, visible progress, skippable steps |
| Linear | Command palette, j/k navigation, dense ruled lists, status chips |
| Pentagram | Large type against small, text as the main visual |
| Muji | One accent, no decoration, useful empty states |
| Airbnb | Faceted filters with live counts and one-step reset |
| Aesop | Muted palette, slow pacing on the landing page |
| Notion | Table-like budget with inline editing |
| Stripe | The product shown working in the hero |
| Framer | Tactile press states, restrained transitions |
