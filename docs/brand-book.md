# Tezga: Brand book v2

![Tezga brand board](brand/brand-board.svg)

> The board is from v1 (November 2026). Its logo, name and taglines still hold; its screen colours and fonts were replaced in December 2026: see **Look**, **Colours** and **Fonts** below.

## Name

**Tezga** (*tezgë* in Albanian, *тезга* in Macedonian) means **the market stall**: the place where a small seller shows their goods. The word is the same in both languages, short, easy to say and easy to type.

| Check | Result (13 Nov 2026) |
|---|---|
| `tezga.shop` | **Not registered** (RDAP lookup returned "not found"). **Buy it before telling anyone.** |
| `tezga.co`, `gettezga.com` | Not registered (backups) |
| `tezga.app`, `tezga.store`, `tezga.online` | Taken |
| Instagram `@tezga.shop` / `@tezgashop` | **[VERIFY manually]**: open `instagram.com/tezga.shop` while logged in. Instagram blocks automatic checks. |

## Tagline

- 🇦🇱 **Dyqani yt online, sot.**
- 🇲🇰 **Твојата продавница онлајн, денес.**
- 🇬🇧 **Your shop online, today.**

## Logo

A market stall seen from the front: a striped awning (terracotta + amber) above a counter, next to the lowercase wordmark **tezga**.

| On light | On dark |
|---|---|
| ![logo on light](brand/logo-light.svg) | ![logo on dark](brand/logo-dark.svg) |

Files in [`brand/`](brand/):
- `logo-light.svg`: full logo for light backgrounds
- `logo-dark.svg`: full logo for dark backgrounds
- `icon.svg` / `icon-dark.svg`: app icon / favicon / Instagram profile picture
- `brand-board.svg` / `brand-board.png`: the one-page brand board

**Rules:** keep clear space around the logo equal to the counter's height. Never stretch it, recolour the awning, or put the light logo on a busy photo.

> Note: the wordmark in the SVGs uses live text (Space Grotesk, falling back to Inter or Arial). Before printing anything, convert the text to outlines in Figma or Inkscape.

## Look: "Concrete and dome" (v2, 22 Dec 2026)

The app's screens were redesigned in December 2026. The name, the logo and its awning colours did not change; the colours and fonts of the screens did. The idea comes from the modernist buildings of our two capitals: the National Library in Prishtina and the Post Office in Skopje. Grey concrete as the calm ground, a slab for each thing, one warm brick colour for the one thing to do now, and the **dome** as the one shape that comes back.

- **Light only.** People use Tezga on a phone, in a shop or at home, by day and in the evening. The old dark look felt heavy, so there is no dark mode.
- **The dome** is an order's progress: one small dome per step (new → confirmed → shipped → completed), filled when done, drawn in outline when it is the step now, dashed when the order stopped. The same dome marks the steps of a form, an empty list and the shape of a page while it loads.
- **One white slab per screen** for what needs action now (the new order, the form to fill). Everything else sits on the grey slab.
- **Shapes:** slabs have 16 px corners, buttons and fields 12 px. Buttons and fields are at least 48 px high.
- **Products** sit in a grid of whole cells on thin lines, edge to edge on a phone, like a shop window.
- **Motion** is short (under 0.3 s) and off when the phone asks for less motion.

## Colours

| Swatch | Name | Hex | Use |
|---|---|---|---|
| ⬜ | **Concrete** | `#E7E5E0` | The page |
| ⬜ | **Slab** | `#F6F5F2` | Cards, lists, the shop's product cells |
| ⬜ | **White** | `#FFFFFF` | Only what needs action now |
| ⬛ | **Ink** | `#1C1C1A` | Text, the top bar, the seller's tab bar |
| 🟥 | **Brick** | `#B8432A` | The one main button on a screen; brick text uses `#9A3720` |
| 🟨 | **Awning Amber** | `#F2A541` | "New" orders and the tick on the active tab, never body text |
| 🟩 | **Patina** | `#2F6B5B` | Done, saved, completed |

Secondary text is `#45433E` (7.9:1 on concrete), hints `#64615B` (4.9:1). White on Brick is 5.4:1, so button labels of any size pass WCAG AA.

**The logo keeps its own colours** (Tezga Terracotta `#E4572E` + Awning Amber `#F2A541`): they are only used in the logo, never in the screens.

## Fonts

| Font | Use | Why |
|---|---|---|
| **Space Grotesk** (700) | The wordmark *tezga* only | Part of the logo, unchanged |
| **Geologica** (variable) | Headings, prices, totals, numbers | Geometric and firm like the buildings above; numbers read well at large sizes |
| **Onest** (variable) | Body, forms, buttons | Calm and very readable on phones |

All three are free (OFL), support **ë, ç** and **Cyrillic** (Macedonian), and are self-hosted as `.woff2` files (`@fontsource`). Prices use tabular numbers so they line up.

## Icons

Simple line icons, 24 px, 2 px stroke, drawn for Tezga in `frontend/src/icons.jsx`. No emoji or special characters as icons in the app.

## Tone of voice: **Direct · Warm · Local**

- **Direct:** short sentences, numbers instead of adjectives, no tech words ("shop", not "platform"; "order", not "checkout flow").
- **Warm:** we talk like a helpful neighbour who knows tech, using the informal *ti* / *ти*.
- **Local:** Prishtinë, Shkup, Tetovë, cash on delivery, couriers: our examples come from here.

| ✅ Sounds like Tezga | ❌ Does not sound like Tezga |
|---|---|
| "Ke porosi të re: 2 bluza, 24 €, Tetovë. Thirre klientin sot." (*"You have a new order: 2 shirts, €24, Tetovë. Call the customer today."*) | "Leverage our omnichannel e-commerce solution to optimise your conversion funnel." |
