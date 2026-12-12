"""识别层与流水线入口的单元测试。"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from main import run  # noqa: E402
from recognize import Part, MockProvider, merge_duplicates, validate_parts  # noqa: E402


class TestMockProvider(unittest.TestCase):
    def test_reads_fixture(self):
        parts = MockProvider(ROOT / "tests" / "fixtures" / "parts_555.json").read_parts()
        self.assertGreaterEqual(len(parts), 6)
        self.assertTrue(all(p.ref for p in parts))

    def test_duplicate_refs_merged(self):
        parts = MockProvider(ROOT / "tests" / "fixtures" / "parts_555.json").read_parts()
        merged = merge_duplicates(parts)
        refs = [p.ref for p in merged]
        self.assertEqual(len(refs), len(set(refs)), "合并后不应有重复位号")
        u1 = next(p for p in merged if p.ref == "U1")
        self.assertEqual(u1.confidence, 0.94, "应保留置信度更高的那条")


class TestValidation(unittest.TestCase):
    def test_flags_missing_ref_and_bad_bbox(self):
        parts = [
            Part(ref="", value="x"),
            Part(ref="R1", value="10k", bbox=[1, 2, 3]),
            Part(ref="R1", value="10k"),
            Part(ref="C1", confidence=1.5),
            Part(ref="D1"),
        ]
        problems = validate_parts(parts)
        self.assertTrue(any("位置框" in p for p in problems))
        self.assertTrue(any("置信度越界" in p for p in problems))
        self.assertTrue(any("既无型号" in p for p in problems))


class TestPipelineRun(unittest.TestCase):
    def test_end_to_end_writes_outputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "demo"
            summary = run(
                ROOT / "tests" / "fixtures" / "parts_555.json",
                ROOT / "tests" / "fixtures" / "board_555.json",
                out,
            )
            for name in ("器件清单.json", "重建报告.md", "测量工单.md", "汇总.json"):
                self.assertTrue((out / name).exists(), f"缺少产物 {name}")

            self.assertGreaterEqual(summary["器件数"], 6)
            self.assertGreater(summary["待测量次数"], 0)
            self.assertEqual(summary["绿档"] + summary["黄档"] + summary["红档"], summary["连线总数"])

            report = (out / "重建报告.md").read_text(encoding="utf-8")
            self.assertIn("证据覆盖率", report)
            data = json.loads((out / "汇总.json").read_text(encoding="utf-8"))
            self.assertIn("待测量次数", data)


if __name__ == "__main__":
    unittest.main()
