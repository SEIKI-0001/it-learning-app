"""Closed loop for lesson renders. Requires normalized Vision points from detect.swift."""
import argparse
import json
import math
import statistics
import struct
from pathlib import Path

HERE = Path(__file__).resolve().parent
PEOPLE = json.loads((HERE / "people.json").read_text())
VIEWS = ("right", "left", "front", "oblique")


def load(path):
    result = {}
    for line in Path(path).read_text().splitlines():
        sample = json.loads(line)
        p = Path(sample["path"])
        with p.open("rb") as src:
            if src.read(8) != b"\x89PNG\r\n\x1a\n":
                raise ValueError("Expected PNG")
            src.read(8)
            w, h = struct.unpack(">II", src.read(8))
        result[p.stem] = [{k: (x*w, y*h, c) for k,(x,y,c) in obs.items()} for obs in sample["people"]]
    return result


def arm(person, side, threshold=.30):
    pts = [person.get(side+"_"+j+"_joint") for j in ("shoulder_1","forearm","hand")]
    if any(not p or p[2] < threshold for p in pts):
        return None
    def tilt(a,b):
        return math.degrees(math.atan2(abs(a[0]-b[0]), b[1]-a[1]))
    a,b,c = pts
    if min(math.dist(a[:2], b[:2]),math.dist(b[:2], c[:2])) < 10:
        return None
    return [round(tilt(a,b),2), round(tilt(b,c),2)]


def references():
    return json.loads((HERE / "references.json").read_text())


def summarize(samples, name):
    # The closest neck to the intended frame centre must be visible.
    frames = {}
    for view in VIEWS:
        persons = samples[name+"-"+view]
        candidates = [p for p in persons if p.get("neck_1_joint",[0,0,0])[2] >= .3]
        centre = lambda p:math.dist(p["neck_1_joint"][:2],(256,196))
        who = min(candidates,key=centre,default=None)
        if not who or centre(who)>112:
            frames[view] = None
            continue
        frames[view] = {s:arm(who,s) for s in ("right","left")}
        # Absolute tilt alone cannot distinguish a backwards forearm.
        # In our right profile the subject faces +X, in the left profile -X.
        if view in ("right","left") and frames[view][view]:
            elbow = who[view+"_forearm_joint"]
            hand = who[view+"_hand_joint"]
            direction = 1 if view == "right" else -1
            if (hand[0]-elbow[0])*direction < -5:
                frames[view][view][1] *= -1
    return frames


def evaluate(frames,role,refs):
    visible = [v for v in VIEWS if frames[v] and any(frames[v].values())]
    errors = []
    for side in ("right","left"):
        if not frames[side] or not frames[side][side]:
            continue
        actual = frames[side][side]
        family = "stand" if side=="left" and role=="phone" else role
        target = refs[family]["angles"]
        # Different tasks have different reaches. A photograph is not a prescribed pose.
        delta = [x-y for x,y in zip(actual,target)]
        errors.append((side,delta))
    loss = statistics.mean(abs(a)+.65*abs(b) for _,(a,b) in errors) if errors else None
    return dict(views=frames,visible=visible,errors=dict(errors),loss=loss,
                review=len(visible)<len(VIEWS) or len(errors)<2 or loss>20)


def propose(name,score,old):
    role=PEOPLE[name][-1]
    # Keep hand contacts fixed. Changes are bounded in local model millimetres.
    result={}
    for side in ["right","left"]:
        previous=old.get(side,[0,0])
        if side not in score["errors"]:
            result[side]=previous
            continue
        upper,fore=score["errors"][side]
        limit={"stand":4,"phone":2.8,"desk":6,"bar":5,"book":8,"laptop":4}[role]
        # A relaxed elbow lies behind the shoulder, a typing elbow in front.
        resting=role=="stand" or (role=="phone" and side=="left")
        dx=(.24 if resting else -.27)*upper
        dz=.21*fore
        result[side]=[round(max(-limit,min(limit,previous[0]+dx)),2),
                      round(max(-3,min(3,previous[1]+dz)),2)]
    return result


def run(folder, history, offsets=None):
    samples=load(folder/"points.jsonl")
    refs=references()
    result={}
    for name,meta in PEOPLE.items():
        score=evaluate(summarize(samples,name),meta[-1],refs)
        prev=[r[name] for r in history]
        params=offsets.get(name,{}) if offsets is not None else (prev[-1]["next"] if prev else {})
        def rank(s):
            return (not s["review"],len(s["errors"]),len(s["visible"]),-(s["loss"] if s["loss"] is not None else 999))
        row=dict(**score,params=params,iteration=len(prev))
        best=max([*prev,row],key=rank)
        row.update(best=best["iteration"],next=propose(name,best,best["params"]))
        result[name]=row
        print(name, len(score["visible"]),round(score["loss"],1) if score["loss"] is not None else "no profile",row["best"],"review" if score["review"] else "")
    (folder/"report.json").write_text(json.dumps(result,indent=2))
    (folder/"targets.json").write_text(json.dumps({n:s["next"] for n,s in result.items()},indent=2))


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("folder",type=Path)
    parser.add_argument("earlier",type=Path,nargs="*")
    args=parser.parse_args()
    run(args.folder,[json.loads((d/"report.json").read_text()) for d in args.earlier])
