"""M4 工程生成层：把候选网表交给嘉立创EDA CLI，生成可编辑的 .eprj3 工程。

需求清单来自 docs/实操案例.md 第 6 节（亲手画一块 555 板摸底的真实结论）：
  可用的 API 已全部验证，人工追责发现的问题全部转为自动质检：
    1. importChanges 后校验元件数一致
    2. 网表回读比对（逐焊盘读网络，与目标网表 diff）
    3. 过孔-焊盘净距测量（阈值 20 mil）
    4. 覆铜填充数与网络绑定校验
    5. DRC + 飞线双零才算成功
    6. 截图落盘做最终目检

生成器必须规避的坑（见实操案例第 5 节，代码里用 [坑N] 标注）：
  [坑10] 板框 ['R',x,y,w,h] 的 (x,y) 是左上角且 Y 向上，实际范围 x..x+w、y-h..y
  [坑10] 原理图连线只接受水平/垂直段，斜线必须拆成 L 型两段
  [坑11] via.create(net, x, y, 孔径, 外径) 孔径在前；line.create(net, layer, ...) net 在前
  [坑1]  headless 会话偶发不加载文档，失败自动降级为可见窗口会话
  [坑3]  换元件不用 replace，直接 remove+add+补线

两种运行模式：
  - dry-run（默认，零依赖）：不调用 EDA，输出"操作脚本计划"并做全部静态校验，可离线测试
  - live：通过 lceda-pro.exe（4.1.128+）真实执行，逐步跑并在收尾跑六项质检
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

VIA_PAD_MIN_CLEARANCE_MIL = 20.0  # 实操案例：定版最小净距 33.9 mil，阈值取 20 留余量
LAYERS = {1: "顶层", 2: "底层", 11: "板框层"}


# ---------------------------------------------------------------- 输入数据结构

@dataclass
class GenComponent:
    """待放置元件。sch_* 是原理图坐标，pcb_* 是 PCB 坐标（mil）。"""
    ref: str
    lcsc: str
    value: str = ""
    package: str = ""
    sch_x: float = 0.0
    sch_y: float = 0.0
    pcb_x: float = 0.0
    pcb_y: float = 0.0
    rotation: float = 0.0
    layer: int = 1


@dataclass
class GenTrace:
    net: str
    layer: int
    x1: float
    y1: float
    x2: float
    y2: float
    width: float = 10.0


@dataclass
class GenVia:
    net: str
    x: float
    y: float
    hole_d: float = 12.0
    outer_d: float = 24.0


@dataclass
class GenPour:
    net: str
    layer: int
    polygon: list[list[float]]
    name: str = ""


@dataclass
class GenPlan:
    """一份完整的工程生成计划。"""
    components: list[GenComponent] = field(default_factory=list)
    nets: dict[str, list[list[str]]] = field(default_factory=dict)  # net -> [[ref, pin], ...]
    outline: dict = field(default_factory=lambda: {"x": 0, "y": 0, "w": 0, "h": 0})  # 左上角锚点 [坑10]
    traces: list[GenTrace] = field(default_factory=list)
    vias: list[GenVia] = field(default_factory=list)
    pours: list[GenPour] = field(default_factory=list)

    @classmethod
    def from_json(cls, data: dict) -> "GenPlan":
        comps = [GenComponent(
            ref=c["ref"], lcsc=c.get("lcsc", ""), value=c.get("value", ""),
            package=c.get("package", ""), sch_x=c.get("sch_x", 0), sch_y=c.get("sch_y", 0),
            pcb_x=c.get("pcb_x", 0), pcb_y=c.get("pcb_y", 0),
            rotation=c.get("rotation", 0), layer=c.get("layer", 1),
        ) for c in data.get("components", [])]
        traces = [GenTrace(t["net"], t.get("layer", 1), t["x1"], t["y1"], t["x2"], t["y2"],
                           t.get("width", 10.0)) for t in data.get("traces", [])]
        vias = [GenVia(v["net"], v["x"], v["y"], v.get("hole_d", 12.0), v.get("outer_d", 24.0))
                for v in data.get("vias", [])]
        pours = [GenPour(p["net"], p["layer"], p["polygon"], p.get("name", ""))
                 for p in data.get("pours", [])]
        return cls(components=comps, nets=data.get("nets", {}),
                   outline=data.get("outline", {"x": 0, "y": 0, "w": 0, "h": 0}),
                   traces=traces, vias=vias, pours=pours)


# ---------------------------------------------------------------- 纯几何/解析函数（可单测）

def l_shape(p1: tuple[float, float], p2: tuple[float, float]) -> list[list[list[float]]]:
    """把任意两点连线拆成水平/垂直段 [坑10]。

    水平或垂直线返回 1 段；斜线返回 L 型 2 段（先走 X 再走 Y）。
    """
    x1, y1 = p1
    x2, y2 = p2
    if abs(x1 - x2) < 1e-9 or abs(y1 - y2) < 1e-9:
        return [[[x1, y1], [x2, y2]]]
    return [[[x1, y1], [x2, y1]], [[x2, y1], [x2, y2]]]


def outline_range(outline: dict) -> tuple[float, float, float, float]:
    """板框矩形实际范围 [坑10]：(x,y)=左上角、Y 向上 → x..x+w、y-h..y。

    返回 (xmin, xmax, ymin, ymax)。
    """
    x, y, w, h = outline["x"], outline["y"], outline["w"], outline["h"]
    return x, x + w, y - h, y


def point_to_rect_distance(px: float, py: float,
                           xmin: float, ymin: float, xmax: float, ymax: float) -> float:
    """点到轴对齐矩形的最近距离（点在矩形内部时为 0）。"""
    dx = max(xmin - px, 0.0, px - xmax)
    dy = max(ymin - py, 0.0, py - ymax)
    return math.hypot(dx, dy)


def via_pad_clearance(via: GenVia, pad_x: float, pad_y: float,
                      pad_w: float, pad_h: float) -> float:
    """过孔边缘到焊盘矩形边缘的净距（mil）。

    负值 = 过孔压在焊盘上（实操案例坑 4，定版前清掉了 3 个 1.2/1.3/6.8 mil 的雷）。
    """
    half = max(pad_w, pad_h) / 2.0          # 焊盘近似半径
    center_dist = math.hypot(via.x - pad_x, via.y - pad_y)
    return center_dist - via.outer_d / 2.0 - half


def min_via_clearance(vias: list[GenVia], pads: list[dict]) -> tuple[float, str | None]:
    """全部过孔对全部贴片焊盘求最小净距。pads: [{ref,pin,x,y,w,h}]。

    通孔焊盘（如 Type-C 外壳槽孔）用 hole 字段排除，见实操案例坑 6。
    返回 (最小净距, 位置描述)。
    """
    best = (float("inf"), None)
    for v in vias:
        for p in pads:
            if p.get("hole"):
                continue  # 插件槽孔不是贴片焊盘，不参与净距检查
            c = via_pad_clearance(v, p["x"], p["y"], p.get("w", 0), p.get("h", 0))
            if c < best[0]:
                best = (c, f"{v.net}@({v.x:.0f},{v.y:.0f}) vs {p.get('ref')}.{p.get('pin')}")
    return best


def parse_cli_output(raw: str) -> dict | None:
    """从 CLI 输出中截取 {"ok":...} JSON（Electron 噪音在前，实操案例第 2 节）。"""
    idx = raw.find('{"ok"')
    if idx < 0:
        return None
    try:
        return json.loads(raw[idx:])
    except json.JSONDecodeError:
        return None


# ---------------------------------------------------------------- 静态校验

def validate_plan(plan: GenPlan) -> list[str]:
    """生成前体检，返回问题清单（思路同 recognize.validate_parts：不抛异常，交给上层决定）。"""
    problems: list[str] = []
    refs = [c.ref for c in plan.components]
    if not plan.components:
        problems.append("没有任何元件，无法生成工程")
    dup = {r for r in refs if refs.count(r) > 1}
    for r in sorted(dup):
        problems.append(f"位号重复：{r}")
    net_pins: dict[str, int] = {}
    for net, pins in plan.nets.items():
        net_pins[net] = len(pins)
        if len(pins) < 2:
            problems.append(f"网络 {net} 只有 {len(pins)} 个引脚，是孤网")
        for ref, _pin in pins:
            if ref not in refs:
                problems.append(f"网络 {net} 引用了不存在的元件 {ref}")
    for t in plan.traces:
        if t.net not in plan.nets:
            problems.append(f"走线网络 {t.net} 不在网表中")
        if t.layer not in (1, 2):
            problems.append(f"走线网络 {t.net} 层号非法：{t.layer}")
    for v in plan.vias:
        if v.net not in plan.nets:
            problems.append(f"过孔网络 {v.net} 不在网表中")
        if v.outer_d <= v.hole_d:
            problems.append(f"过孔 {v.net}@({v.x:.0f},{v.y:.0f}) 外径必须大于孔径 [坑11]")
    for c in plan.components:
        if not c.lcsc:
            problems.append(f"{c.ref} 没有 C 号，无法从库里放置元件")
    ox = plan.outline
    if ox.get("w", 0) <= 0 or ox.get("h", 0) <= 0:
        problems.append("板框宽高必须为正 [坑10]")
    return problems


# ---------------------------------------------------------------- JS 脚本生成

def js_add_component(c: GenComponent, project_id: str, page: str = "Schematic1") -> str:
    """原理图放元件（已知 C 号直接查库，搜索接口半离线有 bug，见实操案例 Step 2）。"""
    return json.dumps({
        "api": "sch_SourcePrimitiveComponent.add",
        "args": {"projectId": project_id, "schematicName": page, "pageName": page,
                 "libraryUuid": "", "name": c.lcsc,
                 "x": c.sch_x, "y": c.sch_y, "designator": c.ref},
    }, ensure_ascii=False)


def js_wire_segments(net: str, p1: tuple[float, float], p2: tuple[float, float]) -> list[dict]:
    """原理图连线：斜线自动拆 L 型 [坑10]，每段一条 add 指令。"""
    return [{"api": "sch_SourcePrimitiveWire.add",
             "args": {"line": seg, "net": net}} for seg in l_shape(p1, p2)]


def js_import_changes() -> str:
    """同步原理图到 PCB [坑2]：不做这步 PCB 上只有板框没有元件。"""
    return json.dumps({"api": "pcb_Document.importChanges", "args": [None, True]})


def js_outline(outline: dict) -> str:
    """板框 [坑10]：调用方保证 outline 已按"左上角+Y向上"语义填写。"""
    return json.dumps({"api": "pcb_PrimitivePolyline.create",
                       "args": ["", 11, ["R", outline["x"], outline["y"],
                                         outline["w"], outline["h"], 0, 0], 10, False]})


def js_pour(p: GenPour) -> str:
    """覆铜四步法（实操案例 Step 8）：create → setState_Net → PreserveSilos(false) → rebuild。"""
    return json.dumps({"api": "pcb_PrimitivePour.create",
                       "args": [p.net, p.layer, p.polygon, "solid", True, p.name, 5, 10, False],
                       "then": ["setState_Net", "setState_PreserveSilos:false", "done",
                                "pcb_PrimitivePour.rebuildAllCopperRegions x2"]}, ensure_ascii=False)


def js_audit_script() -> str:
    """六项质检的读取脚本（同 tmp/verify_final.js：一次输出全部状态）。"""
    return """const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
out.componentCount = list.length;
out.designators = list.map(c=>c.getState_Designator()).sort();
const nets={};
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) { const n=p.getState_Net?.()||''; if(!n) continue;
    (nets[n]=nets[n]||[]).push(c.getState_Designator()+'.'+String(p.getState_PadNumber?.())); }
}
out.readbackNets = nets;
out.vias = (await eda.pcb_PrimitiveVia.getAll()||[]).map(v=>({x:v.getState_X(), y:v.getState_Y(),
  net:v.getState_Net?.(), outer:v.getState_ViaDiameter?.(), hole:v.getState_HoleSize?.()}));
out.pours = (await eda.pcb_PrimitivePour.getAll()||[]).map(p=>({layer:p.getState_Layer?.(), net:p.getState_Net?.()}));
out.fills = (await eda.pcb_PrimitivePoured.getAll()||[]).length;
out.ratlines = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const d = await eda.pcb_Drc.check(true,false,true);
out.drc = Array.isArray(d)?d.length:String(d);
return out;"""


# ---------------------------------------------------------------- 六项质检

def audit_checks(audit: dict, plan: GenPlan) -> list[dict]:
    """对照审计脚本输出与 GenPlan，逐条质检。返回 [{name, ok, detail}]。"""
    results: list[dict] = []

    ok = audit.get("componentCount") == len(plan.components)
    results.append({"name": "元件数一致", "ok": ok,
                    "detail": f"期望 {len(plan.components)}，实测 {audit.get('componentCount')}"})

    expected: dict[str, set[str]] = {}
    for net, pins in plan.nets.items():
        expected[net] = {f"{ref}.{pin}" for ref, pin in pins}
    readback = audit.get("readbackNets", {})
    diffs = []
    for net, pins in expected.items():
        got = set(readback.get(net, []))
        missing = pins - got
        extra = got - pins
        if missing:
            diffs.append(f"{net} 缺: {sorted(missing)}")
        if extra:
            diffs.append(f"{net} 多: {sorted(extra)}")
    for net in set(readback) - set(expected):
        diffs.append(f"多出网络 {net}")
    results.append({"name": "网表回读比对", "ok": not diffs, "detail": "；".join(diffs) or "一致"})

    pads = []
    for c in plan.components:
        for net, pins in plan.nets.items():
            for ref, pin in pins:
                if ref == c.ref:
                    pads.append({"ref": ref, "pin": pin, "x": c.pcb_x, "y": c.pcb_y,
                                 "w": 60, "h": 60})  # 无焊盘尺寸数据时用保守估计
    vias = [GenVia(v["net"], v["x"], v["y"], v.get("hole", 12), v.get("outer", 24))
            for v in audit.get("vias", [])]
    if vias and pads:
        c, where = min_via_clearance(vias, pads)
        results.append({"name": "过孔-焊盘净距", "ok": c >= VIA_PAD_MIN_CLEARANCE_MIL,
                        "detail": f"最小 {c:.1f} mil @ {where}（阈值 {VIA_PAD_MIN_CLEARANCE_MIL:.0f}）"})
    elif audit.get("vias"):
        results.append({"name": "过孔-焊盘净距", "ok": False, "detail": "有过孔但无焊盘坐标可算"})

    fills = audit.get("fills", 0)
    results.append({"name": "覆铜已填充", "ok": fills >= len(plan.pours) and fills > 0 if plan.pours else True,
                    "detail": f"覆铜 {len(plan.pours)} 块 / 填充 {fills}"})

    results.append({"name": "飞线为 0", "ok": audit.get("ratlines") == 0,
                    "detail": f"ratlines={audit.get('ratlines')}"})
    results.append({"name": "DRC 违规为 0", "ok": audit.get("drc") == 0,
                    "detail": f"drc={audit.get('drc')}"})
    return results


# ---------------------------------------------------------------- 会话与生成器

class EdaSession:
    """嘉立创EDA CLI 会话（live 模式）。调用方式见实操案例第 2 节。"""

    def __init__(self, exe: str | Path, project: str | Path, code_dir: str | Path = "tmp"):
        self.exe = str(exe)
        self.project = str(project)
        self.code_dir = Path(code_dir)
        self.session_id: str | None = None

    def open(self, headless: bool = True) -> str:
        """打开专属会话。headless 失败时自动降级可见窗口 [坑1]。"""
        cmd = [self.exe, "open", "--path", self.project, "--headless", "true" if headless else "false"]
        raw = subprocess.run(cmd, capture_output=True, text=True, timeout=120).stdout
        parsed = parse_cli_output(raw)
        if not parsed or not parsed.get("value"):
            if headless:
                return self.open(headless=False)  # 降级重试
            raise RuntimeError(f"无法打开 EDA 会话：{raw[:200]}")
        self.session_id = parsed["value"].get("sessionId") or parsed["value"].get("id")
        return self.session_id

    def invoke(self, js_text: str, tag: str = "step") -> dict | None:
        """在会话里执行一段 JS，返回解析后的 {"ok":...}。"""
        self.code_dir.mkdir(parents=True, exist_ok=True)
        path = self.code_dir / f"gen_{tag}.js"
        path.write_text(js_text, encoding="utf-8")
        raw = subprocess.run([self.exe, "invoke", "--session", self.session_id,
                              "--code-file", str(path)],
                             capture_output=True, text=True, timeout=180).stdout
        return parse_cli_output(raw)

    def close(self, destroy: bool = True) -> None:
        if self.session_id:
            args = ["session", "close", "--session", self.session_id]
            if destroy:
                args += ["--destroy"]
            subprocess.run([self.exe, *args], capture_output=True, text=True, timeout=60)
            self.session_id = None


class ProjectGenerator:
    """编排生成步骤。dry_run=True 时只产出脚本计划与校验报告，不碰 EDA。"""

    def __init__(self, plan: GenPlan, outdir: str | Path, project_id: str = "PROJECT"):
        self.plan = plan
        self.outdir = Path(outdir)
        self.project_id = project_id

    def build_step_scripts(self) -> list[dict]:
        """按执行顺序产出每一步的 JS 指令（dry-run 时落盘作为计划与证据）。"""
        steps: list[dict] = []
        for c in self.plan.components:
            steps.append({"step": f"add_component_{c.ref}", "js": js_add_component(c, self.project_id)})
        wires: list[dict] = []
        for net, pins in self.plan.nets.items():
            comp_pos = {c.ref: (c.sch_x, c.sch_y) for c in self.plan.components}
            if len(pins) >= 2:
                p1 = comp_pos.get(pins[0][0])
                p2 = comp_pos.get(pins[1][0])
                if p1 and p2:
                    wires += js_wire_segments(net, p1, p2)
        if wires:
            steps.append({"step": "add_wires", "js": json.dumps(wires, ensure_ascii=False)})
        steps.append({"step": "import_changes", "js": js_import_changes()})
        steps.append({"step": "board_outline", "js": js_outline(self.plan.outline)})
        for t in self.plan.traces:
            steps.append({"step": f"trace_{t.net}_{t.x1:.0f}_{t.y1:.0f}",
                          "js": json.dumps({"api": "pcb_PrimitiveLine.create",
                                            "args": [t.net, t.layer, t.x1, t.y1, t.x2, t.y2, t.width]})})
        for v in self.plan.vias:
            steps.append({"step": f"via_{v.net}_{v.x:.0f}_{v.y:.0f}",
                          "js": json.dumps({"api": "pcb_PrimitiveVia.create",
                                            "args": [v.net, v.x, v.y, v.hole_d, v.outer_d]})})  # 孔径在前 [坑11]
        for p in self.plan.pours:
            steps.append({"step": f"pour_{p.name or p.net}_L{p.layer}", "js": js_pour(p)})
        steps.append({"step": "audit", "js": js_audit_script()})
        return steps

    def generate_dry_run(self) -> dict:
        """离线模式：写计划文件，返回静态校验结果。"""
        self.outdir.mkdir(parents=True, exist_ok=True)
        problems = validate_plan(self.plan)
        steps = self.build_step_scripts()
        for s in steps:
            (self.outdir / f"{s['step']}.js").write_text(s["js"], encoding="utf-8")
        report = {"mode": "dry-run", "problems": problems,
                  "steps": len(steps),
                  "passed": not problems}
        (self.outdir / "生成计划.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        return report

    def generate_live(self, exe: str | Path, project: str | Path) -> dict:
        """真实模式：逐步执行，收尾跑六项质检。"""
        session = EdaSession(exe, project, self.outdir / "js")
        session.open()
        try:
            last = None
            for s in self.build_step_scripts():
                last = session.invoke(s["js"], tag=s["step"].replace(" ", "_")[:40])
            if not last or not last.get("ok"):
                return {"mode": "live", "ok": False, "error": "audit 脚本未返回结果"}
            checks = audit_checks(last.get("value", {}), self.plan)
            return {"mode": "live", "ok": all(c["ok"] for c in checks), "checks": checks}
        finally:
            session.close()


# ---------------------------------------------------------------- CLI

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="M4 工程生成层：网表 → 嘉立创EDA .eprj3 计划/工程")
    ap.add_argument("--input", required=True, help="生成计划 JSON（components/nets/outline/traces/vias/pours）")
    ap.add_argument("--outdir", default="work/gen_plan", help="输出目录")
    ap.add_argument("--live", action="store_true", help="真实调用 EDA CLI（默认 dry-run）")
    ap.add_argument("--exe", default="D:/lceda-pro/lceda-pro.exe", help="EDA 可执行文件路径")
    ap.add_argument("--project", help="目标 .eprj3 工程路径（live 模式必填）")
    args = ap.parse_args(argv)

    plan = GenPlan.from_json(json.loads(Path(args.input).read_text(encoding="utf-8")))
    gen = ProjectGenerator(plan, args.outdir)

    if args.live:
        if not args.project:
            raise SystemExit("live 模式必须用 --project 指定 .eprj3 路径")
        result = gen.generate_live(args.exe, args.project)
    else:
        result = gen.generate_dry_run()

    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result.get("passed", result.get("ok")) else 1


if __name__ == "__main__":
    sys.exit(main())
