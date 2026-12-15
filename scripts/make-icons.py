"""Draws the app icons into public/ (run once: python3 scripts/make-icons.py).

A calm green square with a simple open book. Kept as a script so the icons
can be changed and redrawn instead of edited by hand.
"""
from pathlib import Path
from PIL import Image, ImageDraw

GREEN = (47, 111, 94)
CREAM = (246, 244, 239)
OUT = Path(__file__).resolve().parent.parent / "public"


def draw_book(draw: ImageDraw.ImageDraw, size: int, scale: float) -> None:
    """An open book centred in the square; `scale` shrinks it for maskable icons."""
    centre = size / 2
    width = size * 0.56 * scale
    height = size * 0.38 * scale
    top = centre - height / 2
    bottom = centre + height / 2
    dip = height * 0.12  # the spine sits a little lower than the outer edges
    left_page = [(centre - width / 2, top), (centre, top + dip), (centre, bottom + dip), (centre - width / 2, bottom)]
    right_page = [(centre, top + dip), (centre + width / 2, top), (centre + width / 2, bottom), (centre, bottom + dip)]
    gap = size * 0.012 * scale
    draw.polygon([(x - gap, y) for x, y in left_page], fill=CREAM)
    draw.polygon([(x + gap, y) for x, y in right_page], fill=CREAM)


def make_icon(size: int, maskable: bool) -> Image.Image:
    # Drawn 4x larger then shrunk, for smooth edges.
    big = size * 4
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if maskable:
        draw.rectangle([0, 0, big, big], fill=GREEN)  # full bleed; the phone cuts its own shape
    else:
        draw.rounded_rectangle([0, 0, big - 1, big - 1], radius=big * 0.22, fill=GREEN)
    draw_book(draw, big, 0.8 if maskable else 1.0)
    return image.resize((size, size), Image.LANCZOS)


OUT.mkdir(exist_ok=True)
make_icon(192, False).save(OUT / "icon-192.png")
make_icon(512, False).save(OUT / "icon-512.png")
make_icon(512, True).save(OUT / "icon-maskable-512.png")
make_icon(180, True).convert("RGB").save(OUT / "apple-touch-icon.png")  # iOS adds its own rounding
make_icon(64, False).save(OUT / "favicon.png")
print("Icons written to", OUT)
