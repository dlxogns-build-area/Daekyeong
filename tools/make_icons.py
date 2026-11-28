#!/usr/bin/env python3
"""Generate T ♥ D House app icons: warm rose gradient + white T♥D."""
from PIL import Image, ImageDraw, ImageFont
import os

ROSE_LIGHT = (255, 143, 168)
ROSE_DEEP = (225, 29, 72)
WHITE = (255, 255, 255, 255)
FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
os.makedirs(OUT, exist_ok=True)


def gradient(size):
    """Diagonal rose gradient."""
    img = Image.new("RGB", (size, size), ROSE_LIGHT)
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x * 0.35 + y * 0.65) / (size - 1)
            px[x, y] = (
                round(ROSE_LIGHT[0] + (ROSE_DEEP[0] - ROSE_LIGHT[0]) * t),
                round(ROSE_LIGHT[1] + (ROSE_DEEP[1] - ROSE_LIGHT[1]) * t),
                round(ROSE_LIGHT[2] + (ROSE_DEEP[2] - ROSE_LIGHT[2]) * t),
            )
    return img


def heart(draw, cx, cy, size, color):
    r = size / 4.0
    top = cy - size / 4.0
    draw.ellipse([cx - size / 2, top - r, cx, top + r], fill=color)
    draw.ellipse([cx, top - r, cx + size / 2, top + r], fill=color)
    draw.polygon(
        [(cx - size / 2, top + r / 6), (cx + size / 2, top + r / 6), (cx, cy + size / 2)],
        fill=color,
    )


def icon(size, rounded=True):
    S = size * 4
    base = gradient(S).convert("RGBA")
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    if rounded:
        md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.23), fill=255)
    else:
        md.rectangle([0, 0, S, S], fill=255)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    img.paste(base, (0, 0), mask)

    d = ImageDraw.Draw(img)
    fs = int(S * 0.46)
    f = ImageFont.truetype(FONT, fs)
    bT = d.textbbox((0, 0), "T", font=f)
    bD = d.textbbox((0, 0), "D", font=f)
    wT, hT = bT[2] - bT[0], bT[3] - bT[1]
    wD = bD[2] - bD[0]
    heart_w = fs * 0.46
    gap = fs * 0.14
    total = wT + gap + heart_w + gap + wD
    x = (S - total) / 2
    base_y = (S - hT) / 2 - fs * 0.02

    d.text((x - bT[0], base_y - bT[1]), "T", font=f, fill=WHITE)
    hx = x + wT + gap + heart_w / 2
    hy = base_y + hT * 0.52
    heart(d, hx, hy, heart_w, WHITE)
    dx = x + wT + gap + heart_w + gap
    d.text((dx - bD[0], base_y - bD[1]), "D", font=f, fill=WHITE)

    return img.resize((size, size), Image.LANCZOS)


icon(512, True).save(os.path.join(OUT, "icon-512.png"))
icon(192, True).save(os.path.join(OUT, "icon-192.png"))
icon(180, False).save(os.path.join(OUT, "apple-touch-icon.png"))
icon(512, False).save(os.path.join(OUT, "icon-maskable-512.png"))
icon(32, True).save(os.path.join(OUT, "favicon.png"))
print("icons written to", os.path.abspath(OUT))
