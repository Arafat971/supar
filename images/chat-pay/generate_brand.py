#!/usr/bin/env python3
"""Generate the original CHAT -Pay vector identity and its raster exports.

The artwork is built from original SVG geometry. The wordmark is converted from
DejaVu Sans Bold to paths so the delivered SVGs do not depend on a font install.
"""
from __future__ import annotations

import os
from pathlib import Path
import subprocess
from xml.sax.saxutils import escape

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

BRAND = "CHAT -Pay"
DEEP = "#073F35"
DEEP_DARK = "#052F28"
INK = "#102A26"
BRIGHT = "#38D98A"
GOLD = "#FFD166"
WHITE = "#FFFFFF"
MUTED = "#5D7870"
PALE = "#F3F8F5"

_font_cache = {}


def font(path: str):
    if path not in _font_cache:
        f = TTFont(path)
        _font_cache[path] = (f, f.getGlyphSet(), f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm)
    return _font_cache[path]


def text_width(text: str, size: float, tracking: float = 0, font_path: str = FONT_BOLD) -> float:
    f, glyphs, cmap, hmtx, upm = font(font_path)
    scale = size / upm
    width = sum(hmtx[cmap[ord(ch)]][0] for ch in text) * scale
    return width + tracking * max(0, len(text) - 1)


def text_paths(
    text: str,
    x: float,
    baseline: float,
    size: float,
    fill: str,
    tracking: float = 0,
    font_path: str = FONT_BOLD,
    extra: str = "",
) -> str:
    """Return font outlines, preserving the literal input string including spaces."""
    f, glyphs, cmap, hmtx, upm = font(font_path)
    scale = size / upm
    cursor = 0.0
    parts = [f'<g transform="translate({x:.3f} {baseline:.3f}) scale({scale:.8f} {-scale:.8f})" fill="{fill}" {extra}>']
    for i, ch in enumerate(text):
        glyph_name = cmap[ord(ch)]
        if ch != " ":
            pen = SVGPathPen(glyphs)
            glyphs[glyph_name].draw(pen)
            d = pen.getCommands()
            if d:
                parts.append(f'<path d="{d}" transform="translate({cursor:.4f} 0)"/>')
        cursor += hmtx[glyph_name][0]
        if i < len(text) - 1:
            cursor += tracking / scale
    parts.append("</g>")
    return "".join(parts)


def brand_wordmark(x: float, baseline: float, size: float, chat_color: str, tracking: float = -1.5) -> tuple[str, float]:
    """CHAT is white/deep green as appropriate; the literal space and -Pay are retained."""
    f, glyphs, cmap, hmtx, upm = font(FONT_BOLD)
    scale = size / upm
    cursor = 0.0
    parts = [f'<g transform="translate({x:.3f} {baseline:.3f}) scale({scale:.8f} {-scale:.8f})" aria-label="{BRAND}">']
    for i, ch in enumerate(BRAND):
        glyph_name = cmap[ord(ch)]
        color = chat_color if i < 4 else GOLD
        if ch != " ":
            pen = SVGPathPen(glyphs)
            glyphs[glyph_name].draw(pen)
            d = pen.getCommands()
            if d:
                parts.append(f'<path d="{d}" transform="translate({cursor:.4f} 0)" fill="{color}"/>')
        cursor += hmtx[glyph_name][0]
        if i < len(BRAND) - 1:
            cursor += tracking / scale
    parts.append("</g>")
    return "".join(parts), text_width(BRAND, size, tracking)


def icon_group(prefix: str, transform: str = "", tile: bool = True) -> str:
    """Original two-bubble / handset / signal mark in a 512 x 512 coordinate system."""
    p = prefix
    back = (
        "M282 78H374C410 78 438 106 438 142V236C438 272 410 300 374 300H360"
        "L394 342L326 300H282C246 300 218 272 218 236V142C218 106 246 78 282 78Z"
    )
    front = (
        "M154 164H282C316 164 344 192 344 226V304C344 338 316 366 282 366H206"
        "L164 410L172 366H154C120 366 92 338 92 304V226C92 192 120 164 154 164Z"
    )
    # A rounded, original handset silhouette; generic telephone geometry, not a logo trace.
    handset = (
        "M6.62 10.79 "
        "c1.44 2.83 3.76 5.14 6.59 6.59 "
        "l2.2 -2.2 "
        "c.27 -.27 .67 -.36 1.02 -.24 "
        "c1.12 .37 2.33 .57 3.57 .57 "
        "c.55 0 1 .45 1 1 "
        "V20 "
        "c0 .55 -.45 1 -1 1 "
        "c-9.39 0 -17 -7.61 -17 -17 "
        "c0 -.55 .45 -1 1 -1 "
        "h3.5 "
        "c.55 0 1 .45 1 1 "
        "c0 1.25 .2 2.45 .57 3.57 "
        "c.11 .35 .03 .74 -.25 1.02 "
        "l-2.2 2.2 z"
    )
    s = [f'<g transform="{transform}">']
    s.append(f'''<defs>
      <linearGradient id="{p}-tile" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0E7655"/><stop offset="0.52" stop-color="#0A5B45"/><stop offset="1" stop-color="{DEEP_DARK}"/>
      </linearGradient>
      <linearGradient id="{p}-back" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#67E8AC"/><stop offset="0.55" stop-color="{BRIGHT}"/><stop offset="1" stop-color="#1DB678"/>
      </linearGradient>
      <linearGradient id="{p}-front" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F1FFF8"/>
      </linearGradient>
      <linearGradient id="{p}-handset" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0B604A"/><stop offset="1" stop-color="{DEEP_DARK}"/>
      </linearGradient>
      <linearGradient id="{p}-gloss" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.28"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="{p}-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFE59A"/><stop offset="1" stop-color="#F4BC3F"/>
      </linearGradient>
    </defs>''')
    if tile:
        s.append(f'<rect x="20" y="28" width="480" height="480" rx="112" fill="#001F1A" opacity="0.28"/>')
        s.append(f'<rect x="12" y="12" width="488" height="488" rx="112" fill="url(#{p}-tile)"/>')
        s.append(f'<rect x="20" y="20" width="472" height="472" rx="104" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="3"/>')
        s.append(f'<path d="M70 34H442C462 34 478 50 478 70V112C350 72 190 72 34 142V70C34 50 50 34 70 34Z" fill="url(#{p}-gloss)"/>')
    # Rear message bubble and its offset tail.
    s.append(f'<path d="{back}" transform="translate(0 9)" fill="#002E25" opacity="0.24"/>')
    s.append(f'<path d="{back}" fill="url(#{p}-back)" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="3"/>')
    s.append(f'<path d="M254 112H370C394 112 410 128 410 150" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="7" stroke-linecap="round"/>')
    for cx in (286, 336, 386):
        s.append(f'<circle cx="{cx}" cy="177" r="10" fill="{DEEP}" opacity="0.88"/>')
    # Front message bubble: white, deep-green keyline, and a distinct lower tail.
    s.append(f'<path d="{front}" transform="translate(0 10)" fill="#002E25" opacity="0.28"/>')
    s.append(f'<path d="{front}" fill="url(#{p}-front)" stroke="{DEEP}" stroke-width="7" stroke-linejoin="round"/>')
    s.append(f'<path d="M126 192H268C292 192 310 208 318 230" fill="none" stroke="#FFFFFF" stroke-opacity="0.9" stroke-width="6" stroke-linecap="round"/>')
    # Handset and call signal live together inside the front bubble.
    s.append(f'<g transform="translate(128 184) scale(7.2)"><path d="{handset}" fill="url(#{p}-handset)"/></g>')
    s.append(f'<circle cx="270" cy="214" r="7" fill="url(#{p}-gold)"/>')
    s.append(f'<path d="M282 202A20 20 0 0 1 302 222" fill="none" stroke="url(#{p}-gold)" stroke-width="8" stroke-linecap="round"/>')
    s.append(f'<path d="M292 190A36 36 0 0 1 328 226" fill="none" stroke="url(#{p}-gold)" stroke-width="8" stroke-linecap="round"/>')
    s.append('</g>')
    return ''.join(s)


def svg_doc(width: int, height: int, body: str, title: str = BRAND, background: str | None = None) -> str:
    bg = f'<rect width="{width}" height="{height}" fill="{background}"/>' if background else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">
<title id="title">{escape(title)}</title><desc id="desc">Original CHAT -Pay brand artwork: overlapping message bubbles, telephone handset and call signal.</desc>
{bg}{body}
</svg>'''


def lockup(
    prefix: str,
    width: int = 1080,
    height: int = 360,
    icon_size: int = 280,
    icon_x: int = 32,
    icon_y: int = 40,
    text_x: int = 350,
    baseline: int = 225,
    font_size: int = 112,
    chat_color: str = WHITE,
    background: str | None = None,
    tagline: bool = False,
) -> str:
    scale = icon_size / 512
    word, _ = brand_wordmark(text_x, baseline, font_size, chat_color)
    body = [icon_group(prefix, f"translate({icon_x} {icon_y}) scale({scale:.8f})")]
    body.append(word)
    if tagline:
        body.append(text_paths("INTERNATIONAL CALLING  •  MESSAGING  •  DIGITAL WALLET", text_x + 2, baseline + 60, 15, MUTED, tracking=1.2, font_path=FONT_REGULAR))
    return svg_doc(width, height, ''.join(body), background=background)


def render(svg_path: Path, png_path: Path, width: int | None = None, height: int | None = None) -> None:
    """Render with sharp; NODE_PATH can point at a temporary or local sharp install."""
    env = os.environ.copy()
    env.update({
        "CHATPAY_SVG": str(svg_path),
        "CHATPAY_PNG": str(png_path),
        "CHATPAY_WIDTH": str(width or ""),
        "CHATPAY_HEIGHT": str(height or ""),
    })
    script = r"""
const sharp = require('sharp');
let image = sharp(process.env.CHATPAY_SVG);
const width = Number(process.env.CHATPAY_WIDTH);
const height = Number(process.env.CHATPAY_HEIGHT);
if (width && height) image = image.resize(width, height);
image.png().toFile(process.env.CHATPAY_PNG).catch(error => { console.error(error); process.exit(1); });
"""
    subprocess.run(["node", "-e", script], check=True, env=env)


def make_lockups() -> None:
    specs = [
        ("chat-pay-main-logo", dict(background=DEEP_DARK, chat_color=WHITE)),
        ("chat-pay-logo-transparent", dict(background=None, chat_color=DEEP)),
        ("chat-pay-logo-white", dict(background=WHITE, chat_color=DEEP)),
        ("chat-pay-logo-dark", dict(background=INK, chat_color=WHITE)),
    ]
    for name, kwargs in specs:
        svg = ROOT / f"{name}.svg"
        svg.write_text(lockup(name, **kwargs), encoding="utf-8")
        render(svg, ROOT / f"{name}.png")
    header = lockup(
        "chat-pay-website-header", width=1100, height=240, icon_size=160, icon_x=32, icon_y=40,
        text_x=230, baseline=130, font_size=80, chat_color=DEEP, background=WHITE, tagline=True,
    )
    (ROOT / "chat-pay-website-header.svg").write_text(header, encoding="utf-8")
    render(ROOT / "chat-pay-website-header.svg", ROOT / "chat-pay-website-header.png")


def make_icon() -> None:
    svg = ROOT / "chat-pay-app-icon.svg"
    svg.write_text(svg_doc(512, 512, icon_group("chat-pay-app-icon")), encoding="utf-8")
    for size in (1024, 512, 192, 180, 96, 64, 32):
        render(svg, ROOT / f"chat-pay-app-icon-{size}.png", width=size, height=size)


def label(text: str, x: float, y: float, size: float = 18, fill: str = DEEP, weight: str = "700", anchor: str = "start", spacing: float = 0) -> str:
    return f'<text x="{x}" y="{y}" fill="{fill}" font-family="DejaVu Sans, Arial, sans-serif" font-size="{size}" font-weight="{weight}" letter-spacing="{spacing}" text-anchor="{anchor}">{escape(text)}</text>'


def mini_lockup(x: float, y: float, scale: float, chat_color: str, prefix: str) -> str:
    # A compact lockup used only inside the presentation board.
    icon_size = 112 * scale
    text_size = 46 * scale
    word, _ = brand_wordmark(x + 132 * scale, y + 82 * scale, text_size, chat_color, tracking=-0.7 * scale)
    return icon_group(prefix, f"translate({x} {y}) scale({icon_size / 512:.8f})") + word


def make_board() -> None:
    W, H = 1600, 1200
    body = [f'<rect width="{W}" height="{H}" fill="{PALE}"/>']
    body.append(label("BRAND IDENTITY  /  01", 64, 60, 16, GOLD, "700", spacing=2.5))
    title, _ = brand_wordmark(64, 142, 80, DEEP, tracking=-1.8)
    body.append(title)
    body.append(label("CALLING  •  MESSAGING  •  DIGITAL WALLET", 68, 174, 16, MUTED, "700", spacing=2.0))
    body.append(label("ORIGINAL VECTOR IDENTITY", 1536, 60, 14, MUTED, "700", "end", 2.0))

    cards = [(64, 210), (564, 210), (1064, 210), (64, 580), (564, 580), (1064, 580)]
    cw, ch = 472, 330
    # Card backgrounds and headings.
    for i, (x, y) in enumerate(cards):
        fill = WHITE if i not in (0, 4) else (DEEP_DARK if i == 0 else INK)
        body.append(f'<rect x="{x}" y="{y}" width="{cw}" height="{ch}" rx="26" fill="{fill}" stroke="#DCE9E2" stroke-width="2"/>')
    body.append(label("01  MAIN BRAND LOGO", 88, 250, 15, WHITE, "700", spacing=1.4))
    body.append(mini_lockup(88, 290, 1.0, WHITE, "board-main"))
    body.append(label("02  APP ICON", 588, 250, 15, DEEP, "700", spacing=1.4))
    body.append(icon_group("board-icon", "translate(692 278) scale(0.43)"))
    body.append(label("03  TRANSPARENT / LIGHT", 1088, 250, 15, DEEP, "700", spacing=1.1))
    # Checkerboard makes transparency visible without adding a background to the asset itself.
    for row in range(4):
        for col in range(8):
            color = "#E7EFEB" if (row + col) % 2 == 0 else "#FFFFFF"
            body.append(f'<rect x="{1088 + col * 52}" y="{278 + row * 42}" width="52" height="42" fill="{color}"/>')
    body.append(mini_lockup(1088, 306, 0.88, DEEP, "board-transparent"))
    body.append(label("04  WHITE BACKGROUND", 88, 620, 15, DEEP, "700", spacing=1.4))
    body.append(mini_lockup(88, 660, 1.0, DEEP, "board-white"))
    body.append(label("05  DARK BACKGROUND", 588, 620, 15, WHITE, "700", spacing=1.4))
    body.append(mini_lockup(588, 660, 1.0, WHITE, "board-dark"))
    body.append(label("06  WEBSITE HEADER", 1088, 620, 15, DEEP, "700", spacing=1.4))
    body.append(icon_group("board-header", "translate(1088 660) scale(0.19)"))
    header_word, _ = brand_wordmark(1210, 742, 30, DEEP, tracking=-0.6)
    body.append(header_word)
    body.append(label("CALL  •  MESSAGE  •  PAY", 1212, 778, 11, MUTED, "700", spacing=1.5))

    # Palette and concise usage notes.
    body.append(label("CORE PALETTE", 64, 982, 15, DEEP, "700", spacing=1.8))
    swatches = [("BRIGHT GREEN", BRIGHT, DEEP), ("DEEP GREEN", DEEP, WHITE), ("WHITE", WHITE, DEEP), ("GOLDEN YELLOW", GOLD, DEEP)]
    for i, (name, color, text_color) in enumerate(swatches):
        x = 64 + i * 260
        body.append(f'<rect x="{x}" y="1008" width="232" height="82" rx="16" fill="{color}" stroke="#DCE9E2" stroke-width="2"/>')
        body.append(label(name, x + 16, 1042, 12, text_color, "700", spacing=0.8))
        body.append(label(color, x + 16, 1066, 12, text_color, "400", spacing=0.5))
    body.append(label("One mark. Every screen.", 64, 1140, 20, DEEP, "700"))
    body.append(label("Use the light-surface lockup on white and the white-CHAT lockup on dark or brand-green surfaces.", 64, 1170, 14, MUTED, "400"))
    (ROOT / "chat-pay-brand-board.svg").write_text(svg_doc(W, H, ''.join(body), background=None), encoding="utf-8")
    render(ROOT / "chat-pay-brand-board.svg", ROOT / "chat-pay-brand-board.png")


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    make_icon()
    make_lockups()
    make_board()
    print(f"Generated CHAT -Pay identity in {ROOT}")


if __name__ == "__main__":
    main()
