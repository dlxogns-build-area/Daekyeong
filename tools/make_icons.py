#!/usr/bin/env python3
"""Generate T&D House app icons (navy rounded square + white T&D. + mint heart)."""
from PIL import Image, ImageDraw, ImageFont
import os

NAVY = (22, 27, 38, 255)
WHITE = (255, 255, 255, 255)
MINT = (16, 185, 129, 255)
FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
os.makedirs(OUT, exist_ok=True)


def heart(draw, cx, cy, size, color):
    """Draw a heart centred on (cx, cy) with total width ~size."""
    r = size / 4.0
    top = cy - size / 4.0
    draw.ellipse([cx - size / 2, top - r, cx, top + r], fill=color)
    draw.ellipse([cx, top - r, cx + size / 2, top + r], fill=color)
    draw.polygon([(cx - size / 2, top + r / 6), (cx + size / 2, top + r / 6), (cx, cy + size / 2)], fill=color)


def icon(size, rounded=True, pad_ratio=0.0):
    S = size * 4  # supersample
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=NAVY)
    else:
        d.rectangle([0, 0, S, S], fill=NAVY)

    # Fit "T&D" text
    target_w = S * (0.62 - pad_ratio)
    fs = int(S * 0.5)
    while True:
        f = ImageFont.truetype(FONT, fs)
        w = d.textlength("T&D", font=f)
        if w <= target_w or fs <= 10:
            break
        fs -= 2
    bbox = d.textbbox((0, 0), "T&D", font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    heart_w = fs * 0.20
    gap = fs * 0.05
    total_w = tw + gap + heart_w
    x = (S - total_w) / 2 - bbox[0]
    y = (S - th) / 2 - bbox[1] - fs * 0.03
    d.text((x, y), "T&D", font=f, fill=WHITE)

    # mint heart as the full stop
    hx = x + bbox[0] + tw + gap + heart_w / 2
    hy = y + bbox[1] + th - heart_w * 0.55
    heart(d, hx, hy, heart_w, MINT)
    return img.resize((size, size), Image.LANCZOS)


# Rounded (maskable-safe content well inside) + plain square for iOS
icon(512, True).save(os.path.join(OUT, "icon-512.png"))
icon(192, True).save(os.path.join(OUT, "icon-192.png"))
icon(180, False).save(os.path.join(OUT, "apple-touch-icon.png"))
icon(512, False).save(os.path.join(OUT, "icon-maskable-512.png"))
icon(32, True).save(os.path.join(OUT, "favicon.png"))
print("icons written to", os.path.abspath(OUT))
