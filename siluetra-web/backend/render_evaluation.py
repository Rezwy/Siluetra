"""Render a scientific review sheet and mask statistics, without executing AI."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1] / "evaluation"


def main(label):
    if not label.replace("-", "").isalnum():
        raise ValueError("Invalid run label")
    destination = ROOT / "results" / label
    manifest = json.loads((ROOT / "manifest.json").read_text())
    sheet = Image.new("RGB", (1200, len(manifest) * 280 + 60), "#faf9fc")
    draw = ImageDraw.Draw(sheet)
    draw.text((20, 15), f"Siluetra / {label} / input | white backdrop | dark backdrop | alpha", fill="#20212a")
    stats = []
    for row, entry in enumerate(manifest):
        mask_path = destination / f"{entry['id']}-mask.png"
        if not mask_path.exists():
            continue
        original = Image.open(ROOT / "fixtures" / f"{entry['id']}.jpg").convert("RGBA")
        mask = Image.open(mask_path).convert("L")
        if original.size != mask.size:
            raise ValueError("Mask dimensions differ")
        original.putalpha(mask)
        original.save(destination / f"{entry['id']}-cutout.png")
        histogram = mask.histogram()
        count = mask.width * mask.height
        result = {"id": entry["id"], "pixels": count, "transparentFraction": histogram[0] / count, "opaqueFraction": histogram[255] / count, "softFraction": sum(histogram[1:255]) / count}
        baseline = ROOT / "results" / "baseline" / f"{entry['id']}-mask.png"
        if label != "baseline" and baseline.exists():
            difference = ImageChops.difference(mask, Image.open(baseline).convert("L"))
            result["baselineMaxAlphaDifference"] = difference.getextrema()[1]
        stats.append(result)
        panels = [Image.open(ROOT / "fixtures" / f"{entry['id']}.jpg").convert("RGB")]
        for color in ("white", "#22232b"):
            back = Image.new("RGBA", original.size, color)
            back.alpha_composite(original)
            panels.append(back.convert("RGB"))
        panels.append(mask.convert("RGB"))
        for column, panel in enumerate(panels):
            panel = ImageOps.contain(panel, (280, 235))
            x, y = column * 300 + (300 - panel.width) // 2, 60 + row * 280
            sheet.paste(panel, (x, y))
        draw.text((15, 60 + row * 280 + 242), f"{entry['id']} / {entry['license']} / inspect edges, holes and spill", fill="#20212a")
    sheet.save(destination / "review-sheet.png")
    (destination / "mask-statistics.json").write_text(json.dumps(stats, indent=2) + "\n")
    print(f"Review sheet and cutouts: {destination}")


if __name__ == "__main__":
    main(sys.argv[1])
