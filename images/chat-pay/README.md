# CHAT -Pay — brand identity

An original vector identity for an international calling, messaging and digital wallet platform. The mark combines two overlapping speech bubbles with a telephone handset and golden call-signal arcs. It does not reproduce or reference an existing company logo.

## Brand at a glance

- **Exact brand name:** `CHAT -Pay` (including the space before the hyphen).
- **Primary wordmark:** bold `CHAT` in white on dark/brand-green surfaces; bold `-Pay` in golden yellow.
- **Light-surface wordmark:** `CHAT` switches to deep green for readable contrast; `-Pay` remains golden yellow.
- **Symbol:** bright-green rear message bubble, white front message bubble, deep-green handset and golden signal.
- **App tile:** rounded square with a subtle glossy finish.

## Core palette

| Color | Hex | Use |
|---|---|---|
| Bright Green | `#38D98A` | Rear message bubble and energetic accents |
| Deep Green | `#073F35` | Primary brand green, handset and light-surface typography |
| Deep Green Dark | `#052F28` | Primary logo background and icon depth |
| White | `#FFFFFF` | Front bubble, dark-surface typography and light backgrounds |
| Golden Yellow | `#FFD166` | `-Pay`, call signal and premium accents |
| Ink | `#102A26` | Dark-background variation |

## Requested variations

| Variation | SVG | PNG |
|---|---|---|
| Main brand logo with wordmark | `chat-pay-main-logo.svg` | `chat-pay-main-logo.png` |
| App icon without text | `chat-pay-app-icon.svg` | `chat-pay-app-icon-1024.png` (plus smaller sizes) |
| Transparent background — light surfaces | `chat-pay-logo-transparent.svg` | `chat-pay-logo-transparent.png` |
| White background | `chat-pay-logo-white.svg` | `chat-pay-logo-white.png` |
| Dark background | `chat-pay-logo-dark.svg` | `chat-pay-logo-dark.png` |
| Website header | `chat-pay-website-header.svg` | `chat-pay-website-header.png` |

All files are in this folder. The PNGs are ready for web and social use; the SVGs are the editable, resolution-independent masters. The wordmark is converted to vector outlines so it does not depend on an installed font. The transparent master uses deep-green `CHAT` for light surfaces; use the dark-background logo for the reversed white-`CHAT` treatment.

## App and social sizes

The app icon is exported at **1024, 512, 192, 180, 96, 64 and 32 px**:

- iPhone / iOS: `chat-pay-app-icon-180.png`
- Android / PWA: `chat-pay-app-icon-192.png`, `chat-pay-app-icon-512.png`
- Store / social avatar: `chat-pay-app-icon-1024.png`
- Favicon / small UI: `chat-pay-app-icon-64.png`, `chat-pay-app-icon-32.png`

## Presentation board

`chat-pay-brand-board.png` is a one-page visual overview of the six requested variations and the core palette. `chat-pay-brand-board.svg` is its editable vector source.

## Usage rules

1. Use the white-`CHAT` lockup on deep green or dark surfaces.
2. Use the deep-green-`CHAT` lockup on white or other light surfaces. This contrast adaptation keeps the name readable without changing its spelling.
3. Keep clear space around the lockup equal to at least half the app-icon width.
4. Do not stretch, rotate, recolor individual letters, add drop shadows, or place the white-`CHAT` version on a light background.
5. Use the app icon without text when space is limited; keep the handset and both bubble shapes visible.

## Editable source

`generate_brand.py` contains the original geometry and export logic. Regenerating requires Python with `fontTools`, Node with `sharp`, and the DejaVu Sans font at the path configured near the top of the script. The delivered SVG and PNG files do not require those tools.
