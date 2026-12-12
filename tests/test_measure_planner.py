"""measure_planner 的单元测试：验证最小测量工单真的变少了、且步骤可用。"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from measure_planner import Candidate, naive_test_count, plan_tests, render_workorder  # noqa: E402


class TestMeasurePlanner(unittest.TestCase):
    def test_chain_reduces_tests_with_known_anchor(self):
        # 同一网络中 5 个存疑引脚，已知 U1-8 属于 VCC
        cands = [
            Candidate("U1-8", "R2-1", net="VCC"),
            Candidate("U1-4", "R2-1", net="VCC"),
            Candidate("C2-1", "U1-4", net="VCC"),
            Candidate("U1-8", "C2-1", net="VCC"),
            Candidate("R2-1", "C2-1", net="VCC"),
        ]
        steps = plan_tests(cands, {"VCC": {"U1-8"}})
        self.assertEqual(len(steps), 3)                    # 4 个引脚 → 3 次测量
        self.assertLess(len(steps), naive_test_count(cands))
        self.assertEqual(steps[0].probe_red, "U1-8")       # 从已知锚点出发

    def test_no_known_anchor_still_plans(self):
        cands = [Candidate("A-1", "B-1", net="N1"), Candidate("B-1", "C-1", net="N1")]
        steps = plan_tests(cands, {})
        self.assertEqual(len(steps), 2)
        self.assertTrue(all(s.probe_red and s.probe_black for s in steps))

    def test_different_nets_not_merged(self):
        cands = [
            Candidate("U1-1", "C1-2", net="GND"),
            Candidate("U1-3", "R1-2", net="SIG"),
        ]
        steps = plan_tests(cands, {"GND": {"U1-1"}, "SIG": {"U1-3"}})
        self.assertEqual(len(steps), 2)
        self.assertEqual({s.net for s in steps}, {"GND", "SIG"})

    def test_steps_numbered_sequentially(self):
        cands = [Candidate(f"P{i}-1", f"P{i+1}-1", net="N") for i in range(5)]
        steps = plan_tests(cands, {"N": {"P0-1"}})
        self.assertEqual([s.index for s in steps], list(range(1, len(steps) + 1)))

    def test_workorder_markdown_contains_required_parts(self):
        cands = [Candidate("U1-8", "R2-1", net="VCC"), Candidate("C2-1", "R2-1", net="VCC")]
        steps = plan_tests(cands, {"VCC": {"U1-8"}})
        md = render_workorder(steps, cands)
        self.assertIn("测量步骤", md)
        self.assertIn("红表笔", md)
        self.assertIn("测量记录", md)
        self.assertIn("省下", md)


if __name__ == "__main__":
    unittest.main()
