"""topology 的单元测试：证据优先级、防臆造、冲突作废。"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from confidence import Evidence  # noqa: E402
from recognize import MockProvider, merge_duplicates  # noqa: E402
from topology import TopologyInferer, infer_board  # noqa: E402

FIX = Path(__file__).resolve().parent / "fixtures"


def parts_555():
    return merge_duplicates(MockProvider(FIX / "parts_555.json").read_parts())


class TestEvidenceLevels(unittest.TestCase):
    def test_clear_photo_alone_is_green(self):
        """清晰铜箔照片本身就够格自动写入（0.85 ≥ 0.80）。"""
        b, _ = infer_board(parts_555(), [{"a": "U1-3", "b": "R1-1",
                                          "clarity": "clear", "ref": "front@(1,1)"}])
        c = next(c for c in b.connections if c.pair == ("R1-1", "U1-3"))
        self.assertEqual(c.level, "green")

    def test_faint_photo_alone_is_yellow(self):
        b, _ = infer_board(parts_555(), [{"a": "U1-3", "b": "R1-1",
                                          "clarity": "faint", "ref": "front@(1,1)"}])
        c = next(c for c in b.connections if c.pair == ("R1-1", "U1-3"))
        self.assertEqual(c.level, "yellow")

    def test_inferred_candidates_never_green(self):
        """纯先验推断（0.35）永远进不了绿档——这是防臆造的硬闸。"""
        b, _ = infer_board(parts_555(), [])
        self.assertTrue(b.connections)
        for c in b.connections:
            if all(e.kind == "inferred" for e in c.evidence):
                self.assertNotEqual(c.level, "green", c.pair)


class TestConflict(unittest.TestCase):
    def test_same_pair_two_nets_voids(self):
        b, _ = infer_board(parts_555(), [
            {"a": "U1-3", "b": "R1-1", "net": "NET_OUT", "clarity": "clear", "ref": "f@1"},
            {"a": "U1-3", "b": "R1-1", "net": "NET_RC", "clarity": "clear", "ref": "b@2"},
        ])
        c = next(c for c in b.connections if c.pair == ("R1-1", "U1-3"))
        self.assertTrue(c.voided)
        self.assertEqual(c.level, "red")

    def test_pin_in_two_nets_voids(self):
        """同一引脚被两条清晰照片拉进不同网络 → 物理不可能，作废等人工裁决。"""
        b, _ = infer_board(parts_555(), [
            {"a": "U1-3", "b": "R1-1", "net": "NET_OUT", "clarity": "clear", "ref": "f@1"},
            {"a": "U1-3", "b": "R1-2", "net": "NET_RC", "clarity": "clear", "ref": "f@2"},
        ])
        for c in b.connections:
            if "U1-3" in c.pair and c.level == "green":
                self.fail(f"冲突引脚上的线不应保持绿档：{c.pair}")


class TestTypecRules(unittest.TestCase):
    def test_vbus_and_gnd_have_datasheet_evidence(self):
        b, _ = infer_board(parts_555(), [])
        vbus = next(c for c in b.connections if "J1-A4B9" in c.pair)
        self.assertTrue(any(e.kind == "datasheet" for e in vbus.evidence))
        self.assertEqual(vbus.net, "VCC")


class TestRealBoardStats(unittest.TestCase):
    def test_tc1_stages(self):
        parts = merge_duplicates(MockProvider(FIX / "parts_555v2.json").read_parts())
        b, inf = infer_board(parts, [])
        s = b.stats
        self.assertGreater(s["total"], 50)
        self.assertGreaterEqual(s["coverage"], 0.99)  # 每条线都有证据
        self.assertTrue(inf.inference_report().startswith("# 拓扑推理"))


if __name__ == "__main__":
    unittest.main()
