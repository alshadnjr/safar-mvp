# SAFAR design

## Subject, reader, job

SAFAR plans a trip and keeps it workable when it rains. The reader is a traveller in India, often on a phone, often outdoors, often with family waiting. The product's one job: show which part of today is about to get wet and what to do instead.

## Two bold things

**The place comes first.** Every page opens on a wide photo of where you are going, with the page's words cut into its lower edge. If rain is forecast there, it falls over the photo. Photos come from Wikimedia, or from above when there are none, and are always credited.

**The day is a landscape.** Left is morning, right is evening, stops stand on the ridge at their time, and rain falls only over the hours it is forecast for. On the home page you can take hold of the cloud and move it. The scene is always drawn from data; it is never decoration. Under it, the day strip shows the same hours exactly.

Everything else stays quiet.

    rain   ............######............      height = chance of rain, by hour
    stops  [Palace   ][Lunch][Lake  !!][Market ]
    hours  08    10    12    14    16    18

## Tokens

The palette comes from the SAFAR mark.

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

## Logo

A location pin with a road through it, and the road is an S. Two flat shapes: deep teal #0B4A50 and teal #00A99C, or white and #2CC5B6 on dark. Keep half the pin's width clear around it. Use the mark alone under 96px wide. Files are in `public/brand`.

## Type

IBM Plex Sans for everything, IBM Plex Mono only for clock times and money in columns, where digits must line up. Scale: 13, 14, 16, 20, 28, 44, 72. Display sizes are weight 600, tracking -0.03em. Text is never below 13px. Headings are sentence case. No capitals as decoration, no small label above every heading.

## Space, shape, layout

- 4px base: 4, 8, 12, 16, 24, 32, 48, 80.
- Radius says what a thing is: 0 for page regions and lists, 4px for controls, full for the route pins. Lists are ruled rows, not cards.
- Content is left aligned.
- From 1360px the trip page is three columns: assistant, plan, live map. From 1100px the assistant opens on request. Below that it is one column, with a bottom tab bar on phones.
- Photo tags on the map never cover a pin or each other. Wet stops choose their spot first.

## Motion

Four kinds, each with a job:

- **Weather** moves because weather moves: rain, cloud drift, one soft lightning bolt every eight seconds at most.
- **Change** glides: when stops trade times, the rows and pins travel to their new places (View Transitions).
- **Pages** hand over: the photo at the front of one page becomes the photo at the front of the next.
- **Journey** plays: the route draws itself, and a marker drives it against the clock.

Controls answer in 120 to 250 ms. The landing page adds a headline rise and a slow photo drift and smooth scrolling (GSAP, Lenis). Canvas scenes stop when off screen or in a hidden tab. `prefers-reduced-motion` turns every scene into a still picture and removes the rest.

## House rules

No gradients, shadows, emojis or em dashes. Depth in the scenes comes from flat layers of tone. Phosphor icons. No Inter, no Lucide.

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

1. Never invent a place, a coordinate, a forecast or a traffic level. Never show a photo of somewhere else; a view from above says that it is one.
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
| Awwwards travel sites | Atmosphere first: a full-width photo as the opening |
| Dribbble, Real Estate Website Template (Oripio) | A plan form set into the hero photo, cards with two facts each |
| Dribbble, AI travel planner (Pickolab Studio) | Assistant, plan and map side by side, photo tags on pins. Their star ratings were not taken, because SAFAR has no real ones |
| Aceternity UI | Expanding photo panels, rebuilt by hand |
| 21st.dev orbs, Orb UI | An assistant whose shape shows listening, thinking or speaking |
| GSAP, Lenis | Used directly on the landing page |
