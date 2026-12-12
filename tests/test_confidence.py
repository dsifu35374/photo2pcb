"""confidence 的单元测试：验证证据权重、等级判定与实测回填。"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from confidence import Board, Connection, Evidence  # noqa: E402


class TestEvidence(unittest.TestCase):
    def test_unknown_kind_rejected(self):
        with self.assertRaises(ValueError):
            Evidence("猜测", "x")

    def test_weights_ordered(self):
        self.assertGreater(Evidence("measured").weight, Evidence("datasheet").weight)
        self.assertGreater(Evidence("datasheet").weight, Evidence("photo").weight)
        self.assertGreater(Evidence("photo").weight, Evidence("inferred").weight)


class TestConnectionLevels(unittest.TestCase):
    def test_no_evidence_is_red(self):
        c = Connection("U1-2", "C1-1")
        self.assertEqual(c.score, 0.0)
        self.assertEqual(c.level, "red")

    def test_photo_only_is_yellow(self):
        c = Connection("U1-2", "C1-1", [Evidence("photo", "front.jpg@(412,289)")])
        self.assertEqual(c.level, "yellow")

    def test_photo_plus_datasheet_is_green(self):
        c = Connection(
            "U1-2", "C1-1",
            [Evidence("photo", "front.jpg@(412,289)"), Evidence("datasheet", "NE555 pin2=TRIG")],
        )
        self.assertGreaterEqual(c.score, 0.80)
        self.assertEqual(c.level, "green")

    def test_inferred_only_is_red(self):
        c = Connection("U1-2", "C1-1", [Evidence("inferred", "555 典型起振电路")])
        self.assertEqual(c.level, "red")

    def test_score_never_exceeds_one(self):
        c = Connection("A-1", "B-1", [Evidence("measured"), Evidence("measured"), Evidence("datasheet")])
        self.assertLessEqual(c.score, 1.0)


class TestMeasurementFeedback(unittest.TestCase):
    def test_measured_promotes_to_green(self):
        c = Connection("U1-2", "C1-1", [Evidence("inferred", "典型电路")])
        self.assertEqual(c.level, "red")
        c.confirm_by_measurement("工单第3步", connected=True)
        self.assertEqual(c.level, "green")

    def test_measured_open_invalidates(self):
        c = Connection("U1-2", "C1-1", [Evidence("photo", "front.jpg")])
        c.confirm_by_measurement("工单第3步", connected=False)
        self.assertEqual(c.reason, "实测否定")


class TestBoard(unittest.TestCase):
    def setUp(self):
        self.board = Board(
            components=[{"ref": "U1", "value": "NE555P", "lcsc": "C46749"}],
            connections=[
                Connection("U1-8", "R2-1", [Evidence("photo", "p1"), Evidence("datasheet", "VCC")], net="VCC"),
                Connection("U1-2", "C1-1", [Evidence("photo", "p2")], net="NET_RC"),
                Connection("U1-3", "D1-1", [], net="NET_OUT"),
            ],
        )

    def test_stats_counts(self):
        s = self.board.stats
        self.assertEqual(s["total"], 3)
        self.assertEqual((s["green"], s["yellow"], s["red"]), (1, 1, 1))

    def test_workorder_input_only_uncertain(self):
        data = self.board.to_workorder_input()
        self.assertEqual(len(data["uncertain"]), 2)
        self.assertIn("VCC", data["known_nets"])

    def test_report_contains_sections(self):
        md = self.board.report()
        self.assertIn("器件清单", md)
        self.assertIn("红档连线（需实测）", md)
        self.assertIn("证据覆盖率", md)


if __name__ == "__main__":
    unittest.main()
