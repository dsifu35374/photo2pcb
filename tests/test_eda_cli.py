"""eda_cli 的单元测试：M4 工程生成层的几何、校验、脚本与质检逻辑。"""

import base64
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from eda_cli import (  # noqa: E402
    GenPlan, GenVia, ProjectGenerator, audit_checks, js_phase_create, js_phase_pcb,
    js_phase_schematic, js_phase_screenshot, js_wire_segments,
    l_shape, min_via_clearance, outline_range, parse_cli_output,
    point_to_rect_distance, via_pad_clearance, validate_plan,
)


def make_plan() -> GenPlan:
    """555 板同构的最小计划：3 个元件、2 个网络、1 走线 1 过孔 1 覆铜。"""
    return GenPlan.from_json({
        "components": [
            {"ref": "U1", "lcsc": "C504549", "value": "NE555", "package": "SOP-8",
             "sch_x": 540, "sch_y": 400, "pcb_x": 3620, "pcb_y": -620},
            {"ref": "R1", "lcsc": "C25804", "value": "100k", "package": "0603",
             "sch_x": 700, "sch_y": 400, "pcb_x": 3900, "pcb_y": -620},
            {"ref": "C1", "lcsc": "C15850", "value": "10uF", "package": "0805",
             "sch_x": 700, "sch_y": 550, "pcb_x": 4200, "pcb_y": -620},
        ],
        "nets": {
            "VCC": [["U1", "8"], ["R1", "1"]],
            "NET_RC2": [["R1", "2"], ["C1", "1"]],
            "GND": [["U1", "1"], ["C1", "2"]],
        },
        "outline": {"x": 2000, "y": 2000, "w": 2500, "h": 1800},
        "traces": [{"net": "VCC", "layer": 1, "x1": 3620, "y1": -620,
                    "x2": 3900, "y2": -620, "width": 10}],
        "vias": [{"net": "VCC", "x": 3760, "y": -500, "hole_d": 12, "outer_d": 24}],
        "pours": [{"net": "GND", "layer": 1,
                   "polygon": [[2000, 2000], [4500, 2000], [4500, 200], [2000, 200]],
                   "name": "TOP_GND"}],
    })


class TestGeometry(unittest.TestCase):
    def test_diagonal_splits_into_l(self):
        segs = l_shape((0, 0), (100, 50))
        self.assertEqual(len(segs), 2)
        for seg in segs:
            (x1, y1), (x2, y2) = seg
            self.assertTrue(abs(x1 - x2) < 1e-9 or abs(y1 - y2) < 1e-9,
                            "每段必须是水平或垂直 [坑10]")

    def test_straight_line_single_segment(self):
        self.assertEqual(len(l_shape((0, 0), (100, 0))), 1)
        self.assertEqual(len(l_shape((0, 0), (0, 100))), 1)

    def test_outline_range_left_top_y_up(self):
        """板框 ['R',2000,2000,2500,1800] 实际范围 x 2000-4500、y 200-2000 [坑10]。"""
        xmin, xmax, ymin, ymax = outline_range({"x": 2000, "y": 2000, "w": 2500, "h": 1800})
        self.assertEqual((xmin, xmax, ymin, ymax), (2000, 4500, 200, 2000))

    def test_point_to_rect_distance(self):
        self.assertEqual(point_to_rect_distance(0, 0, 10, 10, 20, 20), 10 * 2 ** 0.5)
        self.assertEqual(point_to_rect_distance(15, 15, 10, 10, 20, 20), 0.0)

    def test_via_pad_clearance_positive_and_negative(self):
        via = GenVia("VCC", 100, 100, hole_d=12, outer_d=24)
        self.assertAlmostEqual(via_pad_clearance(via, 200, 100, 60, 60), 100 - 12 - 30)
        bad = GenVia("VCC", 100, 100, hole_d=12, outer_d=24)
        self.assertLess(via_pad_clearance(bad, 110, 100, 60, 60), 0.0)

    def test_min_via_clearance_skips_through_hole(self):
        """插件槽孔不参与净距检查（Type-C 外壳脚，坑 6）。"""
        vias = [GenVia("GND", 0, 0, 12, 24)]
        pads = [{"ref": "J1", "pin": "S1", "x": 5, "y": 5, "w": 80, "h": 80, "hole": True},
                {"ref": "R4", "pin": "1", "x": 200, "y": 0, "w": 60, "h": 60}]
        c, where = min_via_clearance(vias, pads)
        self.assertGreater(c, 0)
        self.assertIn("R4", where)


class TestCliOutputParsing(unittest.TestCase):
    def test_extracts_json_with_noise(self):
        raw = "NODE_OPTIONS something\n> ready\n{\"ok\":true,\"value\":{\"sessionId\":\"abc\"}}"
        parsed = parse_cli_output(raw)
        self.assertEqual(parsed["value"]["sessionId"], "abc")

    def test_garbage_returns_none(self):
        self.assertIsNone(parse_cli_output("no json here"))
        self.assertIsNone(parse_cli_output('{"ok":true,"value":'))


class TestValidatePlan(unittest.TestCase):
    def test_valid_plan_passes(self):
        self.assertEqual(validate_plan(make_plan()), [])

    def test_duplicate_ref(self):
        plan = make_plan()
        plan.components.append(plan.components[0])
        problems = validate_plan(plan)
        self.assertTrue(any("位号重复" in p for p in problems))

    def test_isolated_net(self):
        plan = make_plan()
        plan.nets["VUSB"] = [["J1", "1"]]
        problems = validate_plan(plan)
        self.assertTrue(any("孤网" in p for p in problems))

    def test_trace_on_unknown_net(self):
        plan = make_plan()
        plan.traces[0].net = "NOPE"
        problems = validate_plan(plan)
        self.assertTrue(any("不在网表" in p for p in problems))

    def test_via_outer_must_exceed_hole(self):
        plan = make_plan()
        plan.vias[0] = GenVia("VCC", 0, 0, hole_d=30, outer_d=24)
        problems = validate_plan(plan)
        self.assertTrue(any("外径必须大于孔径" in p for p in problems))

    def test_component_without_lcsc(self):
        plan = make_plan()
        plan.components[0].lcsc = ""
        problems = validate_plan(plan)
        self.assertTrue(any("没有 C 号" in p for p in problems))


class TestScriptGeneration(unittest.TestCase):
    def test_wire_segments_l_shaped(self):
        cmds = js_wire_segments("NET_RC2", (540, 400), (700, 550))
        self.assertEqual(len(cmds), 2)
        for cmd in cmds:
            seg = cmd["args"]["line"]
            (x1, y1), (x2, y2) = seg
            self.assertTrue(abs(x1 - x2) < 1e-9 or abs(y1 - y2) < 1e-9)
        self.assertEqual(cmds[0]["args"]["net"], "NET_RC2")

    def test_dry_run_writes_plan(self):
        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(make_plan(), tmp).generate_dry_run()
            self.assertTrue(report["passed"])
            self.assertGreater(report["steps"], 5)
            self.assertTrue((Path(tmp) / "生成计划.json").exists())
            self.assertTrue((Path(tmp) / "audit.js").exists())

    def test_dry_run_flags_bad_plan(self):
        plan = make_plan()
        plan.nets["GND"] = [["U1", "1"]]  # 变孤网
        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(plan, tmp).generate_dry_run()
            self.assertFalse(report["passed"])


class TestAuditChecks(unittest.TestCase):
    def _audit(self, **overrides):
        base = {"componentCount": 3, "readbackNets": {
            "VCC": ["U1.8", "R1.1"], "NET_RC2": ["R1.2", "C1.1"], "GND": ["U1.1", "C1.2"]},
            "vias": [{"x": 3760, "y": -500, "net": "VCC", "outer": 24, "hole": 12}],
            "fills": 1, "ratlines": 0, "drc": 0}
        base.update(overrides)
        return base

    def test_all_pass(self):
        checks = audit_checks(self._audit(), make_plan())
        failed = [c for c in checks if not c["ok"]]
        # 焊盘坐标用元件位置保守估计，过孔净距可能不达标——只要净距之外全过即可
        names_failed = {c["name"] for c in failed}
        self.assertNotIn("元件数一致", names_failed)
        self.assertNotIn("网表回读比对", names_failed)
        self.assertNotIn("飞线为 0", names_failed)
        self.assertNotIn("DRC 违规为 0", names_failed)

    def test_ratlines_flagged(self):
        checks = audit_checks(self._audit(ratlines=3), make_plan())
        self.assertFalse(next(c for c in checks if c["name"] == "飞线为 0")["ok"])

    def test_net_diff_flagged(self):
        audit = self._audit()
        audit["readbackNets"]["VCC"] = ["U1.8"]  # 少了 R1.1
        checks = audit_checks(audit, make_plan())
        nc = next(c for c in checks if c["name"] == "网表回读比对")
        self.assertFalse(nc["ok"])
        self.assertIn("缺", nc["detail"])

    def test_extra_net_flagged(self):
        audit = self._audit()
        audit["readbackNets"]["VUSB"] = ["J1.1"]
        checks = audit_checks(audit, make_plan())
        nc = next(c for c in checks if c["name"] == "网表回读比对")
        self.assertFalse(nc["ok"])
        self.assertIn("多出网络", nc["detail"])

    def test_component_count_mismatch(self):
        checks = audit_checks(self._audit(componentCount=2), make_plan())
        self.assertFalse(next(c for c in checks if c["name"] == "元件数一致")["ok"])


# 1x1 透明 PNG，供截图阶段假会话使用
_TINY_PNG_B64 = ("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ"
                 "AAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")


class TestLiveScripts(unittest.TestCase):
    """live 四阶段脚本：必须包含真实 API 调用与踩坑对策。"""

    def test_phase_create_uses_eprj3(self):
        js = js_phase_create("测试工程", "test-1")
        self.assertIn("createProject", js)
        self.assertIn("'eprj3'", js)
        # 实测：createProject 后必须 openProject 工程树才加载
        self.assertLess(js.index("openProject"), js.index("createBoard"))
        # 实测：必须用 createBoard() 生成配对文档，否则 importChanges 导不进元件
        self.assertIn("dmt_Board.createBoard()", js)

    def test_phase_schematic_embeds_plan_and_barriers(self):
        plan = make_plan()
        js = js_phase_schematic(plan)
        self.assertIn("getByLcscIds", js)
        self.assertIn("sch_SourcePrimitiveComponent.add", js)
        self.assertIn("sch_SourcePin.getGeometry", js)
        self.assertIn("sch_SourcePrimitiveWire.add", js)
        self.assertIn("waitForAllDocsConsistent", js)  # SKILL.md：Source 写后必须等 barrier
        self.assertIn("waitForPersistReady", js)
        for c in plan.components:
            self.assertIn(f'"{c.ref}"', js)
        self.assertIn("Math.abs(a.x-b.x)", js)  # L 型拆段 [坑10]

    def test_phase_pcb_has_sync_outline_route(self):
        js = js_phase_pcb(make_plan())
        self.assertIn("importChanges", js)  # [坑2]
        self.assertIn("'R'", js)            # 板框 [坑10]
        self.assertIn("startAutoRouting", js)
        self.assertIn("getAutoJobStatus", js)
        # 重跑必须先清旧铜，否则旧走线会压焊盘短路（实测 VCC 走线压 U1.1 GND 0mil）
        self.assertIn("pcb_PrimitiveLine.delete", js)
        self.assertIn("pcb_PrimitiveVia.delete", js)
        # 覆铜四步法
        self.assertIn("pcb_PrimitivePour.create", js)
        self.assertIn("rebuildAllCopperRegions", js)

    def test_phase_pcb_route_optional(self):
        plan = make_plan()
        plan.autoroute = False
        self.assertIn("skipped", js_phase_pcb(plan))

    def test_phase_screenshot_returns_base64(self):
        js = js_phase_screenshot()
        self.assertIn("getCurrentRenderedAreaImage", js)
        self.assertIn("readAsDataURL", js)


class FakeSession:
    """generate_live 的注入假会话：按 tag 返回罐头响应，记录调用顺序。"""

    def __init__(self, exe, code_dir, audit_overrides=None, place_ok=True):
        self.calls = []
        self.audit_overrides = audit_overrides or {}
        self.place_ok = place_ok

    def open(self, project_path=None, headless=False):
        self.calls.append("open")
        self.opened_path = project_path

    def invoke(self, js, tag="step", timeout_s=120):
        self.calls.append(tag)
        if tag == "create":
            return {"ok": True, "value": {"uuid": "u-1", "path": "/tmp/x.eprj3"}}
        if tag == "schematic":
            placed = ([{"ref": c.ref, "ok": True} for c in make_plan().components]
                      if self.place_ok else
                      [{"ref": "U1", "ok": False, "err": "库里无此C号"}])
            return {"ok": True, "value": {"placed": placed, "wireErrors": [], "pinComps": len(placed)}}
        if tag == "pcb":
            return {"ok": True, "value": {"moved": 3, "missing": [], "route": "skipped"}}
        if tag == "audit":
            audit = {"componentCount": 3, "readbackNets": {
                "VCC": ["U1.8", "R1.1"], "NET_RC2": ["R1.2", "C1.1"], "GND": ["U1.1", "C1.2"]},
                "vias": [], "fills": 1, "ratlines": 0, "drc": 0}
            audit.update(self.audit_overrides)
            return {"ok": True, "value": audit}
        if tag == "screenshot":
            return {"ok": True, "value": {"pngBase64": _TINY_PNG_B64}}
        return None

    def close(self, destroy=True):
        self.calls.append("close")


class TestGenerateLive(unittest.TestCase):
    def test_happy_path_phases_and_checks(self):
        holder = {}

        def factory(exe, code_dir):
            holder["s"] = FakeSession(exe, code_dir)
            return holder["s"]

        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(make_plan(), tmp).generate_live("fake-exe", "demo-1", factory)
        self.assertTrue(report["ok"], json.dumps(report, ensure_ascii=False))
        self.assertEqual(holder["s"].calls,
                         ["open", "create", "schematic", "pcb", "audit", "screenshot", "close"])
        self.assertEqual(report["project"]["uuid"], "u-1")
        check_names = [c["name"] for c in report["checks"]]
        self.assertIn("飞线为 0", check_names)
        self.assertIn("DRC 违规为 0", check_names)

    def test_place_failure_aborts(self):
        def factory(exe, code_dir):
            return FakeSession(exe, code_dir, place_ok=False)

        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(make_plan(), tmp).generate_live("fake-exe", "demo-1", factory)
        self.assertFalse(report["ok"])
        self.assertIn("放置失败", report["error"])

    def test_audit_failure_reflected_in_ok(self):
        def factory(exe, code_dir):
            return FakeSession(exe, code_dir, audit_overrides={"ratlines": 5})

        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(make_plan(), tmp).generate_live("fake-exe", "demo-1", factory)
        self.assertFalse(report["ok"])
        rats = next(c for c in report["checks"] if c["name"] == "飞线为 0")
        self.assertFalse(rats["ok"])

    def test_static_problems_block_live(self):
        plan = make_plan()
        plan.nets["GND"] = [["U1", "1"]]  # 孤网
        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(plan, tmp).generate_live("fake-exe", "demo-1", FakeSession)
        self.assertFalse(report["ok"])
        self.assertEqual(report["error"], "静态校验未通过")

    def test_reuse_opens_given_project(self):
        holder = {}

        def factory(exe, code_dir):
            holder["s"] = FakeSession(exe, code_dir)
            return holder["s"]

        with tempfile.TemporaryDirectory() as tmp:
            report = ProjectGenerator(make_plan(), tmp).generate_live(
                "fake-exe", "demo-1", factory, reuse_path="C:/proj/x.eprj3")
        self.assertTrue(report["ok"], json.dumps(report, ensure_ascii=False))
        self.assertTrue(report["reused"])
        self.assertEqual(holder["s"].opened_path, "C:/proj/x.eprj3")
        self.assertEqual(holder["s"].calls[0], "open")


class TestAuditUsesRealPads(unittest.TestCase):
    """净距必须用 PCB 回读的真实焊盘坐标，而不是元件中心。"""

    def _audit(self, via_x, pad_x):
        return {"componentCount": 3,
                "readbackNets": {"VCC": ["U1.8", "R1.1"], "NET_RC2": ["R1.2", "C1.1"],
                                 "GND": ["U1.1", "C1.2"]},
                "vias": [{"x": via_x, "y": 0, "net": "VCC", "outer": 24, "hole": 12}],
                "pads": [{"ref": "U1", "pin": "8", "x": pad_x, "y": 0}],
                "fills": 1, "ratlines": 0, "drc": 0}

    def test_far_pad_passes(self):
        checks = audit_checks(self._audit(via_x=1000, pad_x=1200), make_plan())
        c = next(c for c in checks if c["name"] == "过孔-焊盘净距")
        self.assertTrue(c["ok"], c["detail"])

    def test_near_pad_fails(self):
        checks = audit_checks(self._audit(via_x=1030, pad_x=1000), make_plan())
        c = next(c for c in checks if c["name"] == "过孔-焊盘净距")
        self.assertFalse(c["ok"], c["detail"])


if __name__ == "__main__":
    unittest.main()
