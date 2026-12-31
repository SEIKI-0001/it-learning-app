import unittest
from fit import VIEWS, arm, summarize, evaluate, references, propose
from loop import rank


class PoseTests(unittest.TestCase):
    def test_direction_and_invisible_arm(self):
        pose = dict(neck_1_joint=(256,196,.9), right_shoulder_1_joint=(260,196,.9),
                    right_forearm_joint=(260,268,.9), right_hand_joint=(220,305,.9))
        frames = summarize({"actor-"+v:[pose] for v in VIEWS}, "actor")
        result = evaluate(frames, "stand", references())
        self.assertLess(frames["right"]["right"][1], 0)
        self.assertTrue(result["review"])
        pose["right_hand_joint"] = (300,305,.12)
        self.assertIsNone(arm(pose, "right"))

    def test_no_subject(self):
        views = summarize({"actor-"+v:[] for v in VIEWS}, "actor")
        result = evaluate(views, "stand", references())
        self.assertTrue(result["review"])
        self.assertIsNone(result["loss"])

    def test_reject_incomplete_candidate(self):
        complete = dict(review=False,visible=VIEWS,loss=10)
        hidden = dict(review=True,visible=VIEWS[:3],loss=1)
        self.assertLess(rank([complete]),rank([hidden]))

    def test_offset_limits(self):
        result = propose("Per_A",dict(errors={"right": [999,999]}),{"left":[1,2]})
        self.assertEqual(result,dict(right=[4,3],left=[1,2]))
