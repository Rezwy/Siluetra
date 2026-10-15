"""Download only the reviewed, license-documented fixtures. No model execution."""
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / "evaluation"


def main():
    fixtures = ROOT / "fixtures"
    fixtures.mkdir(exist_ok=True)
    manifest = json.loads((ROOT / "sources.json").read_text())
    for entry in manifest:
        source = fixtures / entry["file"]
        if not source.exists():
            with urlopen(Request(entry["source"], headers={"User-Agent": "Siluetra-Evaluation/1.0"}), timeout=45) as response:
                source.write_bytes(response.read(10 * 1024 * 1024))
        entry["sha256"] = hashlib.sha256(source.read_bytes()).hexdigest()
        with Image.open(source) as image:
            image = ImageOps.exif_transpose(image).convert("RGB")
            image.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
            image.save(fixtures / f"{entry['id']}.jpg", quality=85)
            entry["inferenceDimensions"] = list(image.size)
        print(f"Prepared {entry['id']}: {entry['inferenceDimensions']}")
    (ROOT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
