"""Generates Call Usta's app icon / splash / adaptive-icon assets.
Simple bold truck-cab mark (matches src/components/Icon.tsx's Truck icon)
on the brand accent color — kept deliberately simple so it reads clearly
at small sizes (app switcher, notification icon), not just at 1024px.
Re-run after any brand color change in src/theme.ts.
"""
from PIL import Image, ImageDraw
import os

ACCENT = (214, 83, 28)      # colors.accent  #d6531c
INK = (32, 29, 24)          # colors.ink     #201d18
WHITE = (255, 255, 255)

ASSETS = os.path.join(os.path.dirname(__file__), '..', 'assets')


def truck_mark(size, color, bg=None):
    """Draws the truck-cab mark centered in a `size`x`size` canvas.
    Shape mirrors the Truck SVG (viewBox 0-24): a body rect, a cab
    trapezoid, and two wheels — scaled to fill ~70% of the canvas.
    """
    img = Image.new('RGBA', (size, size), bg if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    scale = size * 0.7 / 24
    off = (size - 24 * scale) / 2

    def pt(x, y):
        return (off + x * scale, off + y * scale)

    # body
    d.rounded_rectangle([pt(1, 7), pt(14, 16)], radius=scale * 1.2, fill=color)
    # cab (trapezoid)
    d.polygon([pt(14, 10), pt(18, 10), pt(21, 13), pt(21, 16), pt(14, 16)], fill=color)
    # wheels
    for cx in (5.5, 17.5):
        r = 1.9 * scale
        cx_px, cy_px = pt(cx, 18)
        d.ellipse([cx_px - r, cy_px - r, cx_px + r, cy_px + r], fill=color)
    return img


def solid(size, color):
    return Image.new('RGB', (size, size), color)


# --- iOS / fallback icon: solid accent bg, white mark, full bleed ---
icon = solid(1024, ACCENT).convert('RGBA')
icon.alpha_composite(truck_mark(1024, WHITE))
icon.convert('RGB').save(os.path.join(ASSETS, 'icon.png'))

# --- Android adaptive icon: separate background + foreground layers ---
solid(512, ACCENT).save(os.path.join(ASSETS, 'android-icon-background.png'))
# foreground mark kept within the ~66% safe zone Android reserves for masking
fg = truck_mark(512, WHITE)
fg.save(os.path.join(ASSETS, 'android-icon-foreground.png'))

# --- Android 13+ themed monochrome icon: single-color mark, transparent bg ---
truck_mark(432, WHITE).save(os.path.join(ASSETS, 'android-icon-monochrome.png'))

# --- favicon (web) ---
fav = solid(48, ACCENT).convert('RGBA')
fav.alpha_composite(truck_mark(48, WHITE))
fav.convert('RGB').save(os.path.join(ASSETS, 'favicon.png'))

# --- splash icon: ink mark on transparent (shown over the splash bg color) ---
truck_mark(1024, INK).save(os.path.join(ASSETS, 'splash-icon.png'))

print('Generated icon.png, android-icon-{background,foreground,monochrome}.png, favicon.png, splash-icon.png')
