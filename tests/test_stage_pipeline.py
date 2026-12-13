"""主线管道测试：网表合成、测量回填、分阶段量化、生成计划、基准自洽。"""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from confidence import Board, Connection, Evidence  # noqa: E402
from eda_cli import validate_plan  # noqa: E402
from netlist_diff import Netlist  # noqa: E402
from pipeline import (  # noqa: E402
    MEASURE_BUDGET, apply_measurements, build_genplan, build_nets, staged_evaluation,
)
from recognize import MockProvider, merge_duplicates  # noqa: E402
from topology import infer_board  # noqa: E402

FIX = Path(__file__).resolve().parent / "fixtures"
PARTS_V2 = FIX / "parts_555v2.json"
TRUTH_V2 = FIX / "555v2_truth.json"
LINKS_V2 = FIX / "photo_links_555v2.json"


def parts_v2():
    return merge_duplicates(MockProvider(PARTS_V2).read_parts())


def links_v2():
    return json.loads(LINKS_V2.read_text(encoding="utf-8"))["links"]


class TestBuildNets(unittest.TestCase):
    def test_only_green_edges_enter(self):
        board = Board(connections=[
            Connection("U1-8", "R1-1", [Evidence("photo_trace", "f@1")], net="VCC"),
            Connection("R1-1", "R2-1", [Evidence("photo", "f@2")], net="VCC"),  # 黄档不进
        ])
        self.assertEqual(build_nets(board), {"VCC": [["R1", "1"], ["U1", "8"]]})

    def test_voided_never_enters(self):
        c = Connection("U1-8", "R1-1", [Evidence("photo_trace", "f@1")], net="VCC")
        c.confirm_by_measurement("U1-8-R1-1", False)
        self.assertEqual(build_nets(Board(connections=[c])), {})

    def test_chain_transitivity(self):
        board = Board(connections=[
            Connection("A-1", "B-1", [Evidence("photo_trace", "f@1")], net="N"),
            Connection("B-1", "C-1", [Evidence("photo_trace", "f@2")], net="N"),
            Connection("C-1", "D-1", [Evidence("photo_trace", "f@3")], net="N"),
        ])
        self.assertEqual(len(build_nets(board)["N"]), 4)


class TestMeasurements(unittest.TestCase):
    def test_positive_upgrades_to_green(self):
        c = Connection("U1-3", "D1-1", [Evidence("inferred", "x", "候选")])
        apply_measurements(Board(connections=[c]), {"U1-3-D1-1": True})
        self.assertEqual(c.level, "green")
        self.assertEqual(c.evidence[-1].kind, "measured")

    def test_negative_voids(self):
        c = Connection("U1-3", "D1-1", [Evidence("inferred", "x", "候选")])
        apply_measurements(Board(connections=[c]), {"D1-1-U1-3": False})
        self.assertTrue(c.voided)
        self.assertEqual(c.level, "red")


class TestStagedMetrics(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.stages = staged_evaluation(parts_v2(), links_v2(), None, TRUTH_V2)

    def test_accuracy_floor(self):
        """第②条：连通准确率 ≥85%（宁缺勿错的口径下基线就应是 100%）。"""
        self.assertGreaterEqual(self.stages["baseline"]["连通准确率"], 0.85)

    def test_review_reaches_target(self):
        self.assertGreaterEqual(self.stages["reviewed"]["连通召回率"], 0.85)

    def test_measured_above_95(self):
        """第④条：回填实测后连通 ≥95%。"""
        self.assertGreaterEqual(self.stages["measured"]["连通召回率"], 0.95)

    def test_workorder_within_budget(self):
        self.assertLessEqual(self.stages["measure_steps"], MEASURE_BUDGET)


class TestGenPlan(unittest.TestCase):
    def test_plan_is_valid(self):
        board, _ = infer_board(parts_v2(), links_v2())
        plan = build_genplan(parts_v2(), build_nets(board))
        self.assertEqual(validate_plan(plan), [])

    def test_plan_has_nets(self):
        board, _ = infer_board(parts_v2(), links_v2())
        plan = build_genplan(parts_v2(), build_nets(board))
        self.assertGreaterEqual(len(plan.nets), 5)


class TestTruthIntegrity(unittest.TestCase):
    def test_truth_nets_are_consistent(self):
        """基准必须自洽：一个引脚只能属于一个网络，否则量化不可信。"""
        truth = Netlist.load(TRUTH_V2)
        pin_nets: dict[str, set[str]] = {}
        for name, pins in truth.nets.items():
            for p in pins:
                pin_nets.setdefault(p, set()).add(name)
        bad = {p: n for p, n in pin_nets.items() if len(n) > 1}
        self.assertEqual(bad, {}, f"基准网表有跨网引脚：{bad}")


if __name__ == "__main__":
    unittest.main()
