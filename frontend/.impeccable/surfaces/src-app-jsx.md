---
version: 1
slug: "src-app-jsx"
primary_target: "src/App.jsx"
related_targets: ["src/main.jsx","src/pages"]
---

# Surface brief: all Tezga screens (redesign, 22 Dec 2026)

Scope: every page in frontend/src (landing, sign-in, open a shop, email confirmed, shop, cart, checkout, my orders, my order, panel, panel order, products, product form, setup wizard, share, 404/403). /ai-test is internal: restyle only.
Mode: Operate for the app screens; Persuade for the landing page, inside the same world.
Audience and job: PRODUCT.md. Constraints: screens only; rules, endpoints and tests unchanged; lazy pages, content-shaped skeletons, no sideways scroll at 375 px, motion off under reduced motion, Lighthouse >= 80.
User answers: name + logo stay, colours and fonts replaced (brand-book.md to be updated); the old look is "a template", "dark and heavy", "unclear to use", "the shop doesn't look like a shop"; every page matters equally. Picked "Beton dhe kube" with the steer "i want more modern".

## Direction contract

THESIS: Prishtina modernism made modern: a light concrete ground under a black lattice shell, and brick on the one thing to do next. It refuses the category default (white SaaS cards, blue or purple accent, coloured status pills) and the incumbent (dark navy, scalloped awning, chip clouds).

OWN-WORLD: Concrete ground #E7E5E0, slabs #F6F5F2, white only for what needs action now; ink #1C1C1A owns the shell (top bar, bottom nav, selected tab, completed steps); brick #B8432A is the single primary action per screen; awning amber #F2A541 only for "new" and the active-nav tick. Geologica 800 display set tight, Onest body. Modern steer: 16 px slab radius, 12 px controls, wide air, one soft shadow on the slab in focus. Signature: the dome, one shape at every size.

STORY: The seller opens the panel and reads "Ke 2 porosi të reja" before anything else, confirms from the list, ships, completes. The customer arrives from Instagram, sees products as photo cells, adds, sees the total with delivery, orders, and follows the domes.

FIRST VIEWPORT: Panel on a phone: 56 px ink bar (logo, shop name); date kicker and "Ke 2 porosi të reja" at 40 px with the count in brick; segmented status tabs, selected in ink; order slabs with the dome row, number, name · city, items, total right, Konfirmo (brick) and Thirre (outline); 64 px ink bottom nav: Porositë, Produktet, Dyqani, Ndaje. Shop: ink bar with logo and cart count, shop name at display size, two photo cells per row, sticky cart bar with the total.

FORM: Balkan modernist architecture (National Library of Kosovo, Skopje Post Office), position 6 of 7 in the grounded list. seed:c5db6e21ded6d661. Raises: palette commitment (from the data-sublime field), whole-cell product grid (from the event catalog), a fixed size ramp (from the star atlas), the module grid as hairlines (from the grid specimen), one form at every size (from the bitmap specimen).

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Open decisions: none.
