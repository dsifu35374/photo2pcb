"""netlist_diff 的单元测试：用人工构造的 555 电路片段验证指标算得对。"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from netlist_diff import Netlist, diff_netlists  # noqa: E402


def make_netlist(components, nets):
    return Netlist(
        components={c["ref"]: c for c in components},
        nets={n["name"]: set(n["pins"]) for n in nets},
    )


TRUTH = make_netlist(
    [
        {"ref": "U1", "value": "NE555P"},
        {"ref": "R1", "value": "10k"},
        {"ref": "C1", "value": "10uF"},
        {"ref": "D1", "value": "LED"},
    ],
    [
        {"name": "VCC", "pins": ["U1-8", "U1-4", "R1-1"]},
        {"name": "GND", "pins": ["U1-1", "C1-2", "D1-2"]},
        {"name": "NET_RC", "pins": ["U1-2", "U1-6", "C1-1"]},
        {"name": "NET_OUT", "pins": ["U1-3", "R1-2", "D1-1"]},
    ],
)


class TestDiffNetlists(unittest.TestCase):
    def test_identical_netlists_score_100(self):
        result = diff_netlists(TRUTH, TRUTH)
        self.assertAlmostEqual(result.comp_recall, 1.0)
        self.assertAlmostEqual(result.conn_precision, 1.0)
        self.assertAlmostEqual(result.conn_recall, 1.0)
        self.assertAlmostEqual(result.conn_f1, 1.0)
        self.assertEqual(result.fp, 0)
        self.assertEqual(result.fn, 0)

    def test_missing_component_lowers_recall(self):
        rebuilt = make_netlist(
            [{"ref": "U1", "value": "NE555P"}, {"ref": "R1", "value": "10k"}, {"ref": "C1", "value": "10uF"}],
            [
                {"name": "VCC", "pins": ["U1-8", "U1-4", "R1-1"]},
                {"name": "GND", "pins": ["U1-1", "C1-2"]},
                {"name": "NET_RC", "pins": ["U1-2", "U1-6", "C1-1"]},
            ],
        )
        result = diff_netlists(TRUTH, rebuilt)
        self.assertEqual(result.missing_components, ["D1"])
        self.assertAlmostEqual(result.comp_recall, 0.75)
        self.assertAlmostEqual(result.comp_precision, 1.0)

    def test_dropped_connection_lowers_recall_not_precision(self):
        rebuilt = make_netlist(
            list(TRUTH.components.values()),
            [
                {"name": "VCC", "pins": ["U1-8", "U1-4", "R1-1"]},
                {"name": "GND", "pins": ["U1-1", "C1-2", "D1-2"]},
                {"name": "NET_RC", "pins": ["U1-2", "U1-6"]},          # 漏了 C1-1
                {"name": "NET_OUT", "pins": ["U1-3", "R1-2", "D1-1"]},
            ],
        )
        result = diff_netlists(TRUTH, rebuilt)
        self.assertAlmostEqual(result.conn_precision, 1.0)   # 没有多连
        self.assertLess(result.conn_recall, 1.0)              # 但漏连了
        self.assertIn(("C1-1", "U1-2"), [tuple(sorted(p)) for p in result.missing_connections])

    def test_extra_connection_lowers_precision(self):
        rebuilt = make_netlist(
            list(TRUTH.components.values()),
            [
                {"name": "VCC", "pins": ["U1-8", "U1-4", "R1-1"]},
                {"name": "GND", "pins": ["U1-1", "C1-2", "D1-2"]},
                {"name": "NET_RC", "pins": ["U1-2", "U1-6", "C1-1"]},
                {"name": "NET_OUT", "pins": ["U1-3", "R1-2", "D1-1", "C1-2"]},  # 多连了 C1-2
            ],
        )
        result = diff_netlists(TRUTH, rebuilt)
        self.assertLess(result.conn_precision, 1.0)
        self.assertAlmostEqual(result.conn_recall, 1.0)
        self.assertEqual(result.fp, 3)   # C1-2 与 U1-3、R1-2、D1-1 各多出一对

    def test_value_mismatch_reported(self):
        rebuilt = make_netlist(
            [
                {"ref": "U1", "value": "NE555P"},
                {"ref": "R1", "value": "1k"},     # 应为 10k
                {"ref": "C1", "value": "10uF"},
                {"ref": "D1", "value": "LED"},
            ],
            [{"name": n, "pins": sorted(p)} for n, p in TRUTH.nets.items()],
        )
        result = diff_netlists(TRUTH, rebuilt)
        self.assertIn(("R1", "10k", "1k"), result.value_mismatch)
        self.assertAlmostEqual(result.conn_precision, 1.0)


if __name__ == "__main__":
    unittest.main()
