---
name: Tezga
description: Dyqani yt online, sot. A cash-on-delivery shop for small sellers in Kosovo and North Macedonia.
colors:
  concrete: "#e7e5e0"
  concrete-deep: "#d9d6cf"
  slab: "#f6f5f2"
  white: "#ffffff"
  ink: "#1c1c1a"
  ink-2: "#45433e"
  ink-3: "#64615b"
  on-ink: "#f6f5f2"
  on-ink-2: "#b9b5ad"
  brick: "#b8432a"
  brick-press: "#9a3720"
  brick-tint: "#f5e2dc"
  brick-text: "#9a3720"
  amber: "#f2a541"
  amber-tint: "#fbe9cc"
  patina: "#2f6b5b"
  patina-tint: "#dcebe5"
  logo-terracotta: "#e4572e"
  logo-amber: "#f2a541"
typography:
  display:
    fontFamily: "'Geologica Variable', 'Segoe UI', system-ui, sans-serif"
    fontSize: "clamp(30px, 7.4vw, 44px)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "'Geologica Variable', 'Segoe UI', system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Geologica Variable', 'Segoe UI', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  figure:
    fontFamily: "'Geologica Variable', 'Segoe UI', system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  body:
    fontFamily: "'Onest Variable', 'Segoe UI', system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Onest Variable', 'Segoe UI', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.2
  wordmark:
    fontFamily: "'Space Grotesk', 'Geologica Variable', sans-serif"
    fontWeight: 700
rounded:
  slab: "16px"
  control: "12px"
  pill: "999px"
spacing:
  gutter-phone: "16px"
  gutter-wide: "32px"
  card: "20px"
  page: "1120px"
components:
  button-primary:
    backgroundColor: "{colors.brick}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.brick-press}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.control}"
    height: "48px"
  button-plain:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
  card:
    backgroundColor: "{colors.slab}"
    rounded: "{rounded.slab}"
    padding: "20px"
  card-now:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.slab}"
    padding: "20px"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "11px 14px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "40px"
    padding: "0 16px"
  chip-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
  status-new:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
  tab-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink-2}"
    height: "64px"
---

# Design System: Tezga

## Overview

**Creative North Star: "Concrete and dome"**

Tezga's screens take their world from the modernist buildings of Prishtina and Skopje, the National Library of Kosovo and the Skopje Post Office, made light and current. A calm grey concrete ground carries one slab per thing; an ink shell (top bar, and on a phone the seller's bottom tab bar) frames the work; and one brick-red button marks the single thing to do next. The dome, the library's signature shape, is the one form that repeats at every size: an order's progress, the steps of a task, the status mark, the empty state and the loading shape.

The look rejects what the old Tezga was (dark navy, heavy, template-like, a shop that did not read as a shop) and the category default (white SaaS cards, a blue or purple accent, a cloud of coloured status pills). It is light only: sellers and customers use it on a phone, in a shop or at home, by day and in the evening.

**Key Characteristics:**
- Light concrete ground, slabs on it, white only for what needs action now.
- One brick primary action per screen; ink for every other strong control.
- The dome as progress, status, step, empty and loading.
- Geologica set tight and heavy for headings and money; Onest for everything you read.
- Products as whole cells on hairlines, edge to edge on a phone.

## Colors

A committed neutral palette of concrete, slab and ink, with three small accents that each mean one thing.

### Primary
- **Brick** (#b8432a): the one primary button per screen (Konfirmo, Porosit, Vazhdo, Shiko in the cart bar), the current step's dome, the count in "Ke **2** porosi të reja". Pressed and as text: **Brick Press** (#9a3720).

### Secondary
- **Awning Amber** (#f2a541): "new" only: the new-order status, count dots, the tick above the active tab. Never body text. Its tint (#fbe9cc) is the focus halo on fields.
- **Patina** (#2f6b5b): done and saved: completed orders, "U shtua", "U ruajt" notices, a used coupon.

### Neutral
- **Concrete** (#e7e5e0): the page. **Concrete Deep** (#d9d6cf): photo wells, skeletons, disabled buttons.
- **Slab** (#f6f5f2): cards, lists, product cells.
- **White** (#ffffff): only the surface that needs action now, and inputs.
- **Ink** (#1c1c1a): text, the shell, pressed chips, the shipped status. Secondary text **Ink 2** (#45433e, 7.9:1 on concrete); hints and meta **Ink 3** (#64615b, 4.9:1 on concrete).
- **Logo Terracotta** (#e4572e) and **Logo Amber** (#f2a541) live only inside the awning logo.

### Named Rules
**The One Brick Rule.** A screen has one brick button. Repeated actions (Shto on every product, Ndrysho on every row) are ink or outlined; brick goes to the step that moves the task forward.

**The White Means Now Rule.** White is not a background colour; it is a signal. Only the slab that needs action (the new order, the form to fill, the sign-in form) is white and lifted.

## Typography

**Display Font:** Geologica (variable), falling back to Segoe UI / system-ui. Geometric and firm like the buildings; its numerals stay readable at large sizes, so it also sets prices and totals.
**Body Font:** Onest (variable), same fallbacks. Calm and very readable on a phone. Both cover ë, ç and Cyrillic.
**Wordmark:** Space Grotesk 700, only inside the logo.

### Hierarchy
- **Display** (800, clamp(30px, 7.4vw, 44px), line-height 1.04, -0.035em): one page title per screen; the shop name sets up to 48px.
- **Headline** (700, 21px, 1.2, -0.02em): section titles on slabs.
- **Title** (700, 17px, 1.25): sub-sections, the AI box.
- **Figure** (800, 17–30px, line-height 1, -0.02 to -0.03em): money: line totals 17px, order totals 22px, the grand total 28px, the open order 30px.
- **Body** (400, 16px, 1.5): everything you read; secondary at 14–15px in Ink 2.
- **Label** (600, 12–13px): status marks, flags, the tab bar's labels.

Tabular numerals are used where numbers stand in a column (money in lists, quantities, the stepper), not on single values, where Onest's tabular "1" looks loose.

## Layout

A single column on a phone with 16px gutters; 32px gutters from 760px; content up to 1120px. From 900px, detail pages split into a wider main column and a sticky side (1.35fr / 1fr), or two equal columns. Spacing works in steps of 4 (8, 12, 16, 20, 24, 32), cards pad 20px (16px under 420px). The seller's navigation is a top-bar row from 760px and a fixed 64px bottom tab bar below it; pages with the tab bar pad their bottom so nothing hides under it. No sideways scroll at 375px: lists that may overflow (filter chips) scroll inside themselves.

## Elevation & Depth

Flat by default: depth comes from the step between concrete, slab and white. One soft shadow exists, and only on the slab in focus.

**Shadow Vocabulary**
- **Lift** (`0 1px 2px rgb(28 28 26 / 6%), 0 10px 28px -14px rgb(28 28 26 / 22%)`): `.card.now`, new-order rows, the hero CTA.
- **Bar** (`0 16px 32px -16px rgb(28 28 26 / 60%)`): the floating cart bar only.

## Shapes

Slabs have 16px corners, buttons, inputs and photo wells 12px, chips and status marks are pills. Borders are 1px hairlines at 13% ink (`--line`), 1.5px at 30% (`--line-strong`) for outlined controls. The dome (a flat-bottomed half-round, `M1.75 13.25V8a6.25 6.25 0 0 1 12.5 0v5.25z`) is the one recurring figure: filled ink when done, brick when now, outlined when to come, dashed when stopped. Icons are drawn for Tezga: 24px, 2px stroke, round caps (`src/icons.jsx`).

## Components

**Buttons.** Firm and tall. 48px high (40px `.small`), 12px corners, Onest 600. Primary brick with white; `.ink` for strong secondary actions; `.plain` outlined 1.5px; `.link-btn` underlined text, `.danger` for cancel. Hover darkens; active scales to 0.97; disabled turns Concrete Deep with Ink 3. An icon sits left of the label (or right for "go on" arrows).

**Inputs.** White, 48px, 1.5px Line Strong border, 12px corners. Hover darkens the border; focus is an ink border with a 4px Amber Tint halo; an error is a brick border with the message under the field. File pickers hide the browser control and use an ink label-button with the camera icon, so the text stays Albanian.

**Chips.** Pill filters, 40px, outlined; pressed is solid ink. Counts sit in an amber dot.

**Cards.** Slab with a hairline and 16px corners; `.now` turns white, drops the hairline and gets the Lift.

**Status mark.** A pill with a small dome: new amber, confirmed white with an ink outline, shipped ink, completed patina tint, cancelled dashed and muted, returned brick tint.

**Domes (signature).** A row of four small domes for new → confirmed → shipped → completed, on every order row and big on the open order. The same domes, joined by a line, are the steps of the cart and of the shop setup; a big outlined dome heads every empty state; skeletons repeat the dome row.

**Navigation.** An ink top bar, 56px, with the logo and plain on-ink links. Sellers get Porositë, Produktet, Dyqani (Hapat while the shop is a draft) and Ndaje: in the bar from 760px, as a fixed 64px bottom tab bar below, with an amber tick over the open tab.

**Product cell.** A whole cell of the lattice: square photo well (or the product's letter), name, two-line description, price in Figure type with stock, a variant select only when there is more than one, and an ink "Shto" that turns patina "U shtua" for 1.8s.

## Do's and Don'ts

### Do:
- **Do** give each screen exactly one brick (#b8432a) button, the step that moves the task on.
- **Do** keep white (#ffffff) for the one slab that needs action now and for inputs.
- **Do** show order progress with the four domes, and use the dome for steps, empty states and skeletons.
- **Do** set money in Geologica 800 with tight tracking, and keep secondary text in Ink 2 (#45433e) or Ink 3 (#64615b), never lighter.
- **Do** keep controls at least 48px high (40px for small and chips) with 12px corners.
- **Do** keep motion under 0.3s, on `cubic-bezier(0.16, 1, 0.3, 1)`, and off under `prefers-reduced-motion`.

### Don't:
- **Don't** add a dark mode, a navy shell, or a second accent colour.
- **Don't** colour status with a rainbow of pills; status is the dome plus the six marks above.
- **Don't** put Logo Terracotta (#e4572e) anywhere outside the logo.
- **Don't** use emoji or text characters (✓, →, −, +, 📷) as icons; use `src/icons.jsx`.
- **Don't** put a small label or kicker above a heading, or a coloured stripe down the side of a card.
- **Don't** use amber (#f2a541) for text or for anything that is not "new".
