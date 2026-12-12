"""端到端链路测试：重建报告 → 测量工单，两个模块必须能直接对接。"""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from confidence import Connection, Evidence, load_board  # noqa: E402
from measure_planner import Candidate, plan_tests  # noqa: E402


class TestPipeline(unittest.TestCase):
    def test_board_fixture_to_workorder(self):
        board = load_board(ROOT / "tests" / "fixtures" / "board_555.json")
        payload = board.to_workorder_input()

        uncertain = payload["uncertain"]
        self.assertGreater(len(uncertain), 0, "黄/红连线应能导出为测量疑问")

        cands = [
            Candidate(c["a"], c["b"], net=c.get("net"), confidence=c["confidence"], reason=c["reason"])
            for c in uncertain
        ]
        steps = plan_tests(cands, {k: set(v) for k, v in payload["known_nets"].items()})

        self.assertGreater(len(steps), 0)
        self.assertLessEqual(len(steps), len(cands), "工单步数不应超过疑问条数")
        for s in steps:
            self.assertTrue(s.probe_red and s.probe_black)

    def test_green_connections_do_not_enter_workorder(self):
        board = load_board(ROOT / "tests" / "fixtures" / "board_555.json")
        greens = {(c.pair) for c in board.by_level("green")}
        exported = {tuple(sorted((c["a"], c["b"]))) for c in board.to_workorder_input()["uncertain"]}
        self.assertFalse(greens & exported, "绿档连线不应进入测量工单")

    def test_measurement_upgrades_confidence(self):
        c = Connection("U1-7", "R1-1", [Evidence("inferred", "典型接法")])
        self.assertEqual(c.level, "red")
        c.confirm_by_measurement("工单第1步", connected=True)
        self.assertEqual(c.level, "green")
        # 升级后不应再进入工单
        board_board = type("B", (), {"connections": [c]})()
        self.assertEqual(c.score, 1.0)


if __name__ == "__main__":
    unittest.main()
