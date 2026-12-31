"""Turn a curated manifest of local reference PNGs into anonymous angle pairs."""
import argparse
import json
import statistics
import subprocess
from pathlib import Path
from fit import arm, load


def extract(manifest, points):
    refs = {}
    for role, items in manifest.items():
        examples = []
        for item in items:
            key = Path(item["file"]).stem
            side = item["side"]
            angles = arm(points[key][item.get("person", 0)], side)
            if not angles:
                raise ValueError(f"{key}: shoulder/elbow/wrist not reliably visible")
            examples.append(dict(source=item["source"], side=side, angles=angles))
        if not examples:
            raise ValueError(role)
        avg = list(map(statistics.mean, zip(*(e["angles"] for e in examples))))
        refs[role] = dict(angles=avg, examples=examples)
    return refs


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument("detector", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text())
    files = sorted({item["file"] for items in manifest.values() for item in items})
    if len({Path(f).stem for f in files}) != len(files):
        raise ValueError("Use distinct photo names")
    points = args.output.with_suffix(".jsonl")
    with points.open("w") as out:
        subprocess.run([args.detector.resolve(), *files], stdout=out, check=True)
    args.output.write_text(json.dumps(extract(manifest, load(points)), indent=2))
