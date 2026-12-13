"""工具链测试：C号匹配、预算工单、基准榜、复活包、增量改版。"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from lcsc import LcscMatcher, normalize_value, substitute_bom  # noqa: E402
from measure_planner import Candidate, plan_budgeted  # noqa: E402
from benchmark import metrics_for_parts, render_matrix, vendor_row  # noqa: E402
from repair_pack import diagnose, render_manual  # noqa: E402
from revise import apply_spec, bom_diff, render_revision_report  # noqa: E402
from recognize import MockProvider, merge_duplicates, VENDORS  # noqa: E402

FIX = Path(__file__).resolve().parent / "fixtures"


class TestLcsc(unittest.TestCase):
    def test_normalize(self):
        self.assertEqual(normalize_value("100kΩ"), ("100k", "res"))
        self.assertEqual(normalize_value("10K"), ("10k", "res"))
        self.assertEqual(normalize_value("100nF"), ("100nF", "cap"))
        self.assertEqual(normalize_value("NE555P"), ("NE555", "ic"))

    def test_match_known(self):
        m = LcscMatcher()
        self.assertEqual(m.match("100k", "0603").lcsc, "C25804")
        self.assertEqual(m.match("NE555", "SOP-8").lcsc, "C504549")
        self.assertIsNone(m.match("47uF", "1206"))

    def test_substitute_marks_unknown(self):
        rows = substitute_bom([("47uF", "1206")])
        self.assertIsNone(rows[0]["lcsc"])
        self.assertIn("人工", rows[0]["note"])


class TestBudgetedWorkorder(unittest.TestCase):
    def test_within_budget_and_anchor_first(self):
        cands = [Candidate("U1-8", "R1-1", net="VCC"), Candidate("R1-1", "R2-1", net="VCC"),
                 Candidate("U1-1", "C1-2", net="GND"), Candidate("C1-2", "C2-2", net="GND")]
        known = {"VCC": {"U1-8"}, "GND": {"U1-1"}}
        steps, total = plan_budgeted(cands, known, budget=2)
        self.assertLessEqual(len(steps), 2)
        self.assertEqual(total, 4)  # 两个网络各 3 引脚 → 链式压缩后共 4 步
        for s in steps:
            self.assertTrue({s.probe_red, s.probe_black} & {"U1-8", "U1-1"})


class TestBenchmark(unittest.TestCase):
    def test_five_vendors_registered(self):
        self.assertGreaterEqual(len(VENDORS), 5)
        for cfg in VENDORS.values():
            self.assertTrue(cfg["base_url"].startswith("https://"))

    def test_metrics_and_matrix(self):
        parts = merge_duplicates(MockProvider(FIX / "parts_555v2.json").read_parts())
        m = metrics_for_parts(parts, [], FIX / "555v2_truth.json")
        self.assertGreaterEqual(m["器件匹配率"], 0.92)
        row = vendor_row("qwen", FIX / "parts_555v2.json", [], FIX / "555v2_truth.json", 12.3)
        self.assertEqual(row["状态"], "已实测")
        md = render_matrix([row])
        self.assertIn("qwen", md)
        self.assertIn("qwen-vl-max", md)

    def test_unrun_vendor_has_no_numbers(self):
        row = vendor_row("kimi", None, [], FIX / "555v2_truth.json", 0)
        self.assertIsNone(row["连通准确率"])
        self.assertIn("未配置", row["状态"])


PLAN = {
    "components": [
        {"ref": "U1", "lcsc": "C504549", "value": "NE555", "package": "SOP-8"},
        {"ref": "R4", "lcsc": "C23186", "value": "5.1k", "package": "0603"},
        {"ref": "R5", "lcsc": "C23186", "value": "5.1k", "package": "0603"},
        {"ref": "J1", "lcsc": "C165948", "value": "Type-C-16P", "package": "混合"},
    ],
    "nets": {"VCC": [["J1", "A4B9"], ["U1", "8"]],
             "CC1": [["J1", "A5"], ["R4", "1"]],
             "CC2": [["J1", "B5"], ["R5", "1"]],
             "GND": [["U1", "1"], ["R4", "2"], ["R5", "2"]]},
}


class TestRepairPack(unittest.TestCase):
    def test_diagnose_power_symptom(self):
        diag = diagnose(PLAN, "插上电源不亮")
        self.assertIn("整机不通电", diag["命中规则"])
        self.assertIn("VCC", diag["受影响网络"])
        self.assertTrue(diag["候选坏件"])
        # 连接器失效概率应排在无源小件前
        kinds = [s["kind"] for s in diag["候选坏件"]]
        if "conn" in kinds and "res" in kinds:
            self.assertLess(kinds.index("conn"), kinds.index("res"))

    def test_manual_contains_disclaimer_and_bom(self):
        diag = diagnose(PLAN, "插上电源不亮")
        md = render_manual(diag, PLAN)
        self.assertIn("替代料 BOM", md)
        self.assertIn("不替代实测", md)
        self.assertIn("VCC 与 GND 是否短路", md)


class TestRevise(unittest.TestCase):
    def test_replace_and_bom_diff(self):
        new, problems = apply_spec(PLAN, {"replace": [{"ref": "R4", "lcsc": "C25803", "value": "10k"}]})
        diff = bom_diff(PLAN, new)
        self.assertEqual(len(diff["替换"]), 1)
        self.assertIn("5.1k", diff["替换"][0])
        self.assertEqual(problems, [])

    def test_remove_prunes_nets(self):
        new, problems = apply_spec(PLAN, {"remove": ["R4"]})
        self.assertNotIn("CC1", new["nets"])
        self.assertTrue(any("CC1" in p for p in problems))

    def test_add_duplicate_ref_rejected(self):
        _, problems = apply_spec(PLAN, {"add": [{"ref": "R4", "lcsc": "C21190", "value": "1k"}]})
        self.assertTrue(any("已存在" in p for p in problems))

    def test_report_has_diff_section(self):
        new, _ = apply_spec(PLAN, {"replace": [{"ref": "R5", "lcsc": "C25803", "value": "10k"}]})
        md = render_revision_report({"replace": [{"ref": "R5"}]}, bom_diff(PLAN, new), [], None)
        self.assertIn("增量改版报告", md)
        self.assertIn("替换", md)


if __name__ == "__main__":
    unittest.main()
