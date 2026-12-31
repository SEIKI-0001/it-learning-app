"""Offsets for the lesson character generators in their local millimetre coordinates."""
from math import sin, pi
import json
import os
from pathlib import Path

targets = json.loads(Path(os.environ["POSE_TARGETS"]).read_text())


def elbow_at(person, side, base):
    dx,dz = targets[person]["right" if side<0 else "left"]
    # Reject bad detector output before meshing. The phone, desk and keyboard stay fixed.
    if not (-10 <= dx <= 10 and -4 <= dz <= 4):
        raise ValueError((person,dx,dz))
    x,y,z = base
    return (x+dx,y,z+dz)


def arm_sections(side, elbow, shoulder_height):
    x,y,z = elbow
    section=[]
    for t,r in [(-.07,4.9),(.04,5.95),(.18,6),(.38,6.4),(.6,6.98),
                (.82,7.35),(.98,7.5),(1.12,6.05),(1.20,3.6)]:
        section.append((x*(1-t)+.85*t,y*(1-t)+side*(18*t+.7*sin(pi*t)),
                        z+(shoulder_height-z)*t,r,.94*r))
    return section
