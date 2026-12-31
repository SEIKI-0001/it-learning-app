"""Offline pose review. Keep whole exported scenes, never mix geometry and scores."""
import argparse
import json
import shutil
import subprocess
from pathlib import Path
from fit import HERE, PEOPLE, VIEWS, run

FILES = dict(wifi="wifi-cafe", netdev="netdev-office", cyber="cyber-office",
             iot="iot-home", ebiz="ebiz-town", mobile="mobile-street")


def rank(rows):
    losses = [999 if r["loss"] is None else r["loss"] for r in rows]
    return (sum(r["review"] for r in rows), -sum(len(r["visible"]) for r in rows),
            max(losses), sum(losses))


def select(passes, out):
    out.mkdir()
    reports = [json.loads((d/"report.json").read_text()) for d in passes]
    picked = {}
    final = {}
    for scene, stem in FILES.items():
        actors = [n for n, p in PEOPLE.items() if p[0] == scene]
        i = min(range(len(passes)), key=lambda j: rank([reports[j][n] for n in actors]))
        picked[scene] = passes[i].name
        shutil.copy2(passes[i]/"models"/(stem+".glb"), out)
        for n in actors:
            final[n] = reports[i][n]
            for v in VIEWS:
                shutil.copy2(passes[i]/(n+"-"+v+".png"), out)
    (out/"report.json").write_text(json.dumps(final, indent=2))
    (out/"selection.json").write_text(json.dumps(picked, indent=2))
    (out/"params.json").write_text(json.dumps({n:r["params"] for n,r in final.items()},indent=2))
    print(picked)
    flagged = [n for n,r in final.items() if r["review"]]
    print("Needs review:", flagged)
    return flagged


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("output", type=Path)
    ap.add_argument("--models", type=Path, default=Path("public/models"))
    ap.add_argument("--builder", type=Path, help="Bash hook taking targets.json and output directory")
    ap.add_argument("--rounds", type=int, default=3)
    ap.add_argument("--params", type=Path, help="Starting offsets used for input models")
    args = ap.parse_args()
    root = args.output.resolve()
    root.mkdir(parents=True)
    detector = root/"detect"
    subprocess.run(["swiftc", HERE/"detect.swift", "-o", detector], check=True)
    history, passes = [], []
    params = json.loads(args.params.read_text()) if args.params else {}
    for i in range(1 + (max(0,args.rounds) if args.builder else 0)):
        folder = root/str(i)
        models = folder/"models"
        models.mkdir(parents=True)
        if i:
            subprocess.run(["bash", args.builder, passes[-1]/"targets.json", models], check=True)
        else:
            for stem in FILES.values():
                shutil.copy2(args.models/(stem+".glb"), models)
        subprocess.run(["node", HERE/"render.mjs", models, folder], check=True)
        with (folder/"points.jsonl").open("w") as output:
            subprocess.run([detector, *sorted(folder.glob("*.png"))], stdout=output, check=True)
        run(folder, history, params)
        passes.append(folder)
        history.append(json.loads((folder/"report.json").read_text()))
        proposal = json.loads((folder/"targets.json").read_text())
        if any(proposal == {n:r["params"] for n,r in old.items()} for old in history):
            break
        params = proposal
    if select(passes, root/"selected"):
        raise SystemExit(2)


if __name__ == "__main__":
    main()
