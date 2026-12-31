#!/usr/bin/env python3
"""Generate the Solo VPN app icon (original artwork, drawn with PIL).

Design: a rounded-square tile with a teal-to-green vertical gradient,
a white shield outline in the centre, and a simple keyhole cut into
the shield. No emoji, no text.

Outputs (in assets/icon/):
    icon_1024.png, icon_512.png, icon_192.png, icon_48.png
    icon.ico   (16/24/32/48/64/128/256, if PIL supports ICO — it does)

Note on icon.icns: PIL cannot write .icns files. On macOS, generate it
from icon_1024.png with `sips`/`iconutil`, or let the Flutter macOS
target use the PNG asset catalog. That integration step is done when
wiring the icon into the platform folders.

Usage:
    python3 tool/make_icon.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "icon"

# Gradient endpoints (teal -> green).
TOP = (0, 150, 136)       # teal  #009688
BOTTOM = (46, 204, 113)   # green #2ECC71
WHITE = (255, 255, 255, 255)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def draw_icon(size: int) -> Image.Image:
    """Draw the icon at `size` x `size` (supersampled 4x for smoothness)."""
    ss = 4
    s = size * ss
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # --- Gradient tile with rounded corners ---
    gradient = Image.new("RGBA", (s, s))
    gd = ImageDraw.Draw(gradient)
    for y in range(s):
        gd.line([(0, y), (s, y)], fill=lerp(TOP, BOTTOM, y / max(s - 1, 1)) + (255,))
    mask = Image.new("L", (s, s), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.22), fill=255)
    img.paste(gradient, (0, 0), mask)

    d = ImageDraw.Draw(img)

    # --- Shield outline (white stroke, transparent fill) ---
    cx = s / 2
    top_y = s * 0.20
    bottom_y = s * 0.82
    half_w = s * 0.27
    shoulder_y = s * 0.30
    curve_y = s * 0.58

    shield = [
        (cx, top_y),                       # top centre point
        (cx + half_w, shoulder_y),         # upper right
        (cx + half_w, curve_y),            # right side
        (cx + half_w * 0.55, s * 0.73),    # lower right curve
        (cx, bottom_y),                    # bottom point
        (cx - half_w * 0.55, s * 0.73),    # lower left curve
        (cx - half_w, curve_y),            # left side
        (cx - half_w, shoulder_y),         # upper left
    ]
    stroke = max(2, int(s * 0.045))
    d.line(shield + [shield[0]], fill=WHITE, width=stroke, joint="curve")
    # Round the joints by stamping circles at each vertex.
    r = stroke / 2
    for (x, y) in shield:
        d.ellipse([x - r, y - r, x + r, y + r], fill=WHITE)

    # --- Keyhole (white filled): circle + tapered stem ---
    hole_cy = s * 0.44
    hole_r = s * 0.085
    d.ellipse(
        [cx - hole_r, hole_cy - hole_r, cx + hole_r, hole_cy + hole_r],
        fill=WHITE,
    )
    stem_top_w = hole_r * 0.55
    stem_bottom_w = hole_r * 0.95
    stem_bottom_y = s * 0.66
    d.polygon(
        [
            (cx - stem_top_w, hole_cy),
            (cx + stem_top_w, hole_cy),
            (cx + stem_bottom_w, stem_bottom_y),
            (cx - stem_bottom_w, stem_bottom_y),
        ],
        fill=WHITE,
    )

    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    master = draw_icon(1024)
    for size in (1024, 512, 192, 48):
        path = OUT_DIR / f"icon_{size}.png"
        master.resize((size, size), Image.LANCZOS).save(path, "PNG")
        print(f"wrote {path} ({size}x{size})")

    ico_path = OUT_DIR / "icon.ico"
    master.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"wrote {ico_path} (16-256)")

    print("note: icon.icns is not generated (PIL cannot write .icns);")
    print("      generate it on macOS from icon_1024.png via sips/iconutil if needed.")


if __name__ == "__main__":
    main()
