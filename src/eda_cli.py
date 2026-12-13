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
  [坑1]  headless 会话偶发不加载文档，live 模式默认可见窗口会话
  [坑3]  换元件不用 replace，直接 remove+add+补线

两种运行模式：
  - dry-run（默认，零依赖）：输出"操作脚本计划"（JSON 指令清单）并做全部静态校验
  - live：真实调用 lceda-pro.exe（4.1.128+），四阶段执行：
      create    → createProject + createSchematic + createPcb + openProject
      schematic → 按 C 号放件（getByLcscIds→add→getGeometry）+ 按真实引脚坐标 L 型连线
      pcb       → importChanges 同步 + 元件归位 + 板框 + 自动布线
      audit     → 六项质检回读 + 截图落盘
"""

from __future__ import annotations

import argparse
import base64
import json
import math
import re
import subprocess
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

VIA_PAD_MIN_CLEARANCE_MIL = 20.0  # 实操案例：定版最小净距 33.9 mil，阈值取 20 留余量
# 焊盘尺寸按封装估算（PCB 焊盘 API 未暴露宽高）：0603 约 30mil，0805 约 40mil
PAD_SIZE_MIL = {"0603": 30.0, "0805": 40.0, "SOP-8": 26.0, "SOP-8_L5.0-W4.0-P1.27": 26.0,
                "混合": 40.0, "DIP-8": 36.0}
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
    autoroute: bool = True  # pcb 阶段是否自动布线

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
                   traces=traces, vias=vias, pours=pours,
                   autoroute=bool(data.get("autoroute", True)))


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
    """全部过孔对全部贴片焊盘求最小净距。pads: [{ref,pin,x,y,w,h,hole?}]。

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


def sanitize_js(s: str) -> str:
    """把用户数据安全嵌入 JS 模板（防 `</script>` 类注入与引号截断）。"""
    return json.dumps(s, ensure_ascii=False)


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
    for net, pins in plan.nets.items():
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


# ---------------------------------------------------------------- dry-run：JSON 指令计划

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
out.pads = [];
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) {
    out.pads.push({ref:c.getState_Designator(), pin:String(p.getState_PadNumber?.()), x:p.getState_X(), y:p.getState_Y()});
  }
}
out.vias = (await eda.pcb_PrimitiveVia.getAll()||[]).map(v=>({x:v.getState_X(), y:v.getState_Y(),
  net:v.getState_Net?.(), outer:v.getState_ViaDiameter?.(), hole:v.getState_HoleSize?.()}));
out.pours = (await eda.pcb_PrimitivePour.getAll()||[]).map(p=>({layer:p.getState_Layer?.(), net:p.getState_Net?.()}));
out.fills = (await eda.pcb_PrimitivePoured.getAll()||[]).length;
out.ratlines = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const d = await eda.pcb_Drc.check(true,false,true);
out.drc = Array.isArray(d)?d.length:String(d);
return out;"""


# ---------------------------------------------------------------- live：可执行 JS 四阶段

def js_phase_create(friendly_name: str, project_name: str) -> str:
    """阶段 1：创建工程 + 打开 + 配对文档（含重名修复）。

    实测结论（2026-12-13 探针）：
      1. createProject 只写盘，工程树不加载，必须 openProject + waitForReady 重试；
      2. 必须用 createBoard() 生成配对文档，分开建再拼 importChanges 导不进元件；
      3. createProject 会另留一张同名 Schematic1（带图页），与 createBoard 的空壳配对原理图
         重名 → 放件报"原理图名称不唯一"。这里自动重绑 Board 到带图页那张，删空壳与旧板。
    """
    repair = """// createProject 会另留一个同名 Schematic1（带图页），而 createBoard 的配对原理图页列表为空，
// 重名会让放件报"原理图名称不唯一"。自动修复：选带图页的那张，重绑 Board，删空壳与旧板。
const withPages = schs.filter(s => (s.page || []).length > 0);
const shells = schs.filter(s => !(s.page || []).length);
let workSch = null;
if (withPages.length) {
  workSch = withPages[0];
  if (boards && boards.length && boards[0].schematic && boards[0].schematic.uuid !== workSch.uuid) {
    const oldBoard = boards[0];
    const newBoard = await eda.dmt_Board.createBoard(workSch.uuid, pcbs[0].uuid);
    for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
      await new Promise(r => eda.sys_Timer.setTimeoutTimer('rb' + Math.random(), 800, r));
    }
    if (newBoard) { try { await eda.dmt_Board.deleteBoard(oldBoard.name); } catch (e) {} }
    for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
      await new Promise(r => eda.sys_Timer.setTimeoutTimer('rc' + Math.random(), 800, r));
    }
  }
  for (const sh of shells) {
    try { await eda.dmt_Schematic.deleteSchematic(sh.uuid); } catch (e) {}
  }
} else if (shells.length) {
  workSch = shells[0];
  try { await eda.dmt_Schematic.createSchematicPage(workSch.uuid); } catch (e) {}
  for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('rp' + Math.random(), 800, r));
  }
}
const finalSchs = (await eda.dmt_Schematic.getAllSchematicsInfo()) || [];
if (!finalSchs.length) throw new Error('没有可用的原理图');
if (finalSchs.length > 1) {
  let k = 1;
  for (const s of finalSchs) {
    if (s.uuid !== (workSch ? workSch.uuid : finalSchs[0].uuid)) {
      try { await eda.dmt_Schematic.modifySchematicName(s.uuid, 'Schematic_dup' + (k++)); } catch (e) {}
    }
  }
}
let info = null;
try { info = await eda.dmt_Project.getCurrentProjectInfo(); } catch (e) {}
return {uuid: uuid, boardName: boardName,
        schUuid: (workSch ? workSch.uuid : finalSchs[0].uuid), pcbUuid: pcbs[0].uuid,
        name: info ? info.friendlyName : null, folder: info ? info.teamUuid : null};
"""

    head = (
        "const uuid = await eda.dmt_Project.createProject("
        + sanitize_js(friendly_name) + ", " + sanitize_js(project_name) + ", undefined, undefined,\n"
        "  '拍板建 Photo2PCB 反向重建', undefined, 'eprj3');\n"
        "if (!uuid) throw new Error('createProject 返回空，创建失败');\n"
        "await new Promise(r => eda.sys_Timer.setTimeoutTimer('cd' + Math.random(), 2000, r));\n"
        "let ready = false;\n"
        "for (let attempt = 0; attempt < 3 && !ready; attempt++) {\n"
        "  try { await eda.dmt_Project.openProject(uuid); } catch (e) {}\n"
        "  for (let i = 0; i < 10 && !ready; i++) {\n"
        "    try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}\n"
        "    if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('wr' + Math.random(), 1000, r));\n"
        "  }\n"
        "}\n"
        "if (!ready) throw new Error('openProject 后工程树仍未就绪（3 轮 × 10 次重试）');\n"
        "const boardName = await eda.dmt_Board.createBoard();\n"
        "if (!boardName) throw new Error('createBoard 失败');\n"
        "for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {\n"
        "  await new Promise(r => eda.sys_Timer.setTimeoutTimer('wb' + Math.random(), 800, r));\n"
        "}\n"
        "let schs = null, pcbs = null, boards = null;\n"
        "for (let i = 0; i < 6 && (!schs || !schs.length || !pcbs || !pcbs.length); i++) {\n"
        "  schs = await eda.dmt_Schematic.getAllSchematicsInfo();\n"
        "  pcbs = await eda.dmt_Pcb.getAllPcbsInfo();\n"
        "  if (!schs || !schs.length || !pcbs || !pcbs.length) {\n"
        "    await new Promise(r => eda.sys_Timer.setTimeoutTimer('ws' + Math.random(), 1000, r));\n"
        "  }\n"
        "}\n"
        "boards = await eda.dmt_Board.getAllBoardsInfo();\n"
        "if (!schs || !schs.length || !pcbs || !pcbs.length) throw new Error('Board 创建后文档未就绪');\n"
        "\n"
    )
    return head + repair


def js_phase_schematic(plan: GenPlan) -> str:
    """阶段 2：原理图放件 + 连线（静态 JS + 数据注入，避免 f-string 花括号地狱）。"""
    comps = [{"ref": c.ref, "lcsc": c.lcsc, "x": c.sch_x, "y": c.sch_y} for c in plan.components]
    nets = {net: [[ref, pin] for ref, pin in pins] for net, pins in plan.nets.items()}
    head = (
        "const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;\n"
        "let ready=false;\n"
        "for(let i=0;i<10 && !ready;i++){\n"
        "  try { ready=await eda.dmt_Project.waitForReady(); } catch(e) {}\n"
        "  if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('r'+Math.random(),1000,r));\n"
        "}\n"
        "let schList=null;\n"
        "for(let i=0;i<5 && (!schList||!schList.length);i++){\n"
        "  schList=await eda.dmt_Schematic.getAllSchematicsInfo();\n"
        "  if(!schList||!schList.length) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('s'+Math.random(),1000,r));\n"
        "}\n"
        "if(!schList||!schList.length) throw new Error('工程内没有原理图文档');\n"
        "const sch=schList[0];\n"
        "const identity={projectId:projectId,schematicName:sch.name,pageName:sch.page[0].name};\n"
        "const COMP=" + json.dumps(comps, ensure_ascii=False) + ";\n"
        "const NETS=" + json.dumps(nets, ensure_ascii=False) + ";\n"
    )
    body = r"""const pins={};
const placed=[];
for (const c of COMP) {
  try {
    const dev=await eda.lib_Device.getByLcscIds(c.lcsc);
    if(!dev||!dev.libraryUuid) { placed.push({ref:c.ref,ok:false,err:'库里无此C号'}); continue; }
    const r=await eda.sch_SourcePrimitiveComponent.add({...identity,libraryUuid:dev.libraryUuid,name:dev.name,x:c.x,y:c.y,designator:c.ref});
    if(!r.ok) { placed.push({ref:c.ref,ok:false,err:JSON.stringify(r.error)}); continue; }
    const g=await eda.sch_SourcePin.getGeometry({...identity,primitiveId:r.value.primitiveId});
    pins[c.ref]={};
    for(const p of (g.ok?g.value:[])) pins[c.ref][String(p.pinNumber)]={x:Math.round(p.x),y:Math.round(p.y)};
    placed.push({ref:c.ref,ok:true});
  } catch(e) { placed.push({ref:c.ref,ok:false,err:e.message}); }
}
const wireErrs=[];
// 引脚占用表：坐标 → 所属网络（不在网表里的引脚记 null）。
// 连线既要"拐点"避开别家引脚，也要"线段"不压过别家引脚（实测教训：
// U1.8→U1.4 横穿符号压到 U1.1、B4A9 垂直段穿过 A1B12，都会把两个网络短在一起）。
const pinNet={};
for(const [ref,pmap] of Object.entries(pins)) {
  for(const [pn,p] of Object.entries(pmap)) pinNet[p.x+','+p.y]=null;
}
for(const [net,ps] of Object.entries(NETS)) {
  for(const [ref,pin] of ps) { const p=pins[ref]&&pins[ref][pin]; if(p) pinNet[p.x+','+p.y]=net; }
}
function segBlocked(p,q,net) {
  const horiz = Math.abs(p.y-q.y) < 1e-6;
  for (const key of Object.keys(pinNet)) {
    const owner = pinNet[key];
    if (owner === net) continue;
    const parts = key.split(',').map(Number);
    const sx = parts[0], sy = parts[1];
    if (sx === p.x && sy === p.y) continue;
    if (sx === q.x && sy === q.y) continue;
    if (horiz) {
      if (Math.abs(sy - p.y) < 1e-6 && sx > Math.min(p.x,q.x) && sx < Math.max(p.x,q.x)) return true;
    } else {
      if (Math.abs(sx - p.x) < 1e-6 && sy > Math.min(p.y,q.y) && sy < Math.max(p.y,q.y)) return true;
    }
  }
  return false;
}
function anyBlocked(segs, net) { return segs.some(sg => segBlocked(sg[0], sg[1], net)); }
function candidatePaths(a, b) {
  const paths = [];
  if (Math.abs(a.x-b.x) < 1e-6 || Math.abs(a.y-b.y) < 1e-6) paths.push([[a,b]]);
  if (a.ref === b.ref) {
    for (const off of [100, -100, 160, -160]) {
      const cy = (off > 0 ? Math.max(a.y,b.y) : Math.min(a.y,b.y)) + off;
      paths.push([[a,{x:a.x,y:cy}],[{x:a.x,y:cy},{x:b.x,y:cy}],[{x:b.x,y:cy},b]]);
    }
  }
  paths.push([[a,{x:b.x,y:a.y}],[{x:b.x,y:a.y},b]]);
  paths.push([[a,{x:a.x,y:b.y}],[{x:a.x,y:b.y},b]]);
  for (const k of [30, 60, 90, -30, -60, -90]) {
    const cy = a.y + k;
    paths.push([[a,{x:a.x,y:cy}],[{x:a.x,y:cy},{x:b.x,y:cy}],[{x:b.x,y:cy},b]]);
    const cx = b.x + k;
    paths.push([[a,{x:cx,y:a.y}],[{x:cx,y:a.y},{x:cx,y:b.y}],[{x:cx,y:b.y},b]]);
  }
  return paths;
}
for(const [net,ps] of Object.entries(NETS)) {
  const pts=[];
  for(const [ref,pin] of ps) {
    const p=pins[ref]&&pins[ref][pin];
    if(p) pts.push({x:p.x, y:p.y, ref:ref, pin:String(pin)});
    else wireErrs.push(net+': 引脚不存在 '+ref+'.'+pin);
  }
  for(let i=1;i<pts.length;i++) {
    const a=pts[i-1], b=pts[i];
    let segs=null;
    for (const cand of candidatePaths(a,b)) {
      if (!anyBlocked(cand, net)) { segs = cand; break; }
    }
    if (!segs) { segs = candidatePaths(a,b)[0]; wireErrs.push(net+': 无可用通道，已用默认路径'); }
    for(const [p,q] of segs) {
      const wr=await eda.sch_SourcePrimitiveWire.add({...identity,line:[[p.x,p.y],[q.x,q.y]],net});
      if(!wr.ok) wireErrs.push(net+': '+JSON.stringify(wr.error));
    }
  }
}
await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000});
await eda.sch_SourceDocument.waitForPersistReady({projectId:projectId,timeoutMs:60000});
return {placed:placed, wireErrors:wireErrs, pinComps:Object.keys(pins).length};
"""
    return head + body


def js_phase_pcb(plan: GenPlan, timeout_s: int = 600) -> str:
    """阶段 3：同步 PCB + 元件归位 + 板框 + 自动布线。

    顺序很关键：先 importChanges [坑2]（元件以默认位置出现），再 modify 归位，
    再画板框 [坑10]，最后自动布线（job 模型轮询，900s 硬顶，见 SKILL.md）。
    """
    places = [{"ref": c.ref, "x": c.pcb_x, "y": c.pcb_y, "rotation": c.rotation}
              for c in plan.components]
    ox = plan.outline
    route_js = ""
    if plan.autoroute:
        route_js = """
try {
  const job = await eda.pcb_Document.startAutoRouting({cornerStyle:EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization:EPCB_AutoRoutingOptimization.COMPLETION});
  const jobId = job?.jobId ?? job;
  let st = null;
  for (let i = 0; i < %d; i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('ar' + Math.random(), 2000, r));
    st = await eda.pcb_Document.getAutoJobStatus(jobId);
    const s = JSON.stringify(st || {});
    if (s.includes('finish') || s.includes('done') || s.includes('complete') || s.includes('Fail')) break;
  }
  out.route = st ? JSON.stringify(st).slice(0, 300) : 'no-status';
} catch (e) { out.route = 'error:' + e.message; }""" % max(10, timeout_s // 2)
    else:
        route_js = "\nout.route = 'skipped';"
    pours = [{"net": p.net, "layer": p.layer,
              "name": p.name or f"{p.net}_L{p.layer}",
              "rect": [ox["x"], ox["y"], ox["w"], ox["h"]]} for p in plan.pours]
    pour_js = ""
    if pours:
        pour_js = f"""
// 覆铜四步法（实操案例 Step 8），放在布线之后
const POURS={json.dumps(pours, ensure_ascii=False)};
out.pours=[];
for (const p of POURS) {{
  try {{
    const poly2 = await eda.pcb_MathPolygon.createPolygon(['R',p.rect[0],p.rect[1],p.rect[2],p.rect[3],0,0]);
    const pour = await eda.pcb_PrimitivePour.create(p.net, p.layer, poly2, 'solid', true, p.name, 5, 10, false);
    if (pour) {{
      await pour.setState_Net(p.net);
      await pour.setState_PreserveSilos(false);
      await pour.done();
      out.pours.push({{net:p.net, ok:true}});
    }} else out.pours.push({{net:p.net, ok:false}});
  }} catch (e) {{ out.pours.push({{net:p.net, err:e.message}}); }}
}}
for (let i=0;i<2;i++) {{ try {{ await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); }} catch (e) {{}} }}
"""
    return f"""const out={{}};
let ready=false;
for(let i=0;i<10 && !ready;i++) {{
  try {{ ready=await eda.dmt_Project.waitForReady(); }} catch(e) {{}}
  if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('pr'+Math.random(),1000,r));
}}
let schList=null;
for(let i=0;i<5 && (!schList||!schList.length);i++) {{
  schList=await eda.dmt_Schematic.getAllSchematicsInfo();
  if(!schList||!schList.length) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('ps'+Math.random(),1000,r));
}}
if(!schList||!schList.length) throw new Error('工程内没有原理图文档');
const schTab=await eda.dmt_EditorControl.openDocument(schList[0].uuid);
try {{ await eda.dmt_EditorControl.waitForDocumentReady(schTab, 30000); }} catch(e) {{}}
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo();
if(!pcbs||!pcbs.length) throw new Error('工程内没有 PCB 文档');
const pcbUuid=pcbs[0].uuid;
const pcbTab=await eda.dmt_EditorControl.openDocument(pcbUuid);
try {{ await eda.dmt_EditorControl.waitForDocumentReady(pcbTab, 30000); }} catch(e) {{}}
// 清空上一次残留的走线/过孔/覆铜：重跑时旧铜会与新网表冲突，
// 实测出现过 VCC 走线与 U1.1(GND) 焊盘距离 0mil 的短路 DRC
try {{ const lids=await eda.pcb_PrimitiveLine.getAllPrimitiveId(); if(lids&&lids.length) {{ await eda.pcb_PrimitiveLine.delete(lids); out.clearedLines=lids.length; }} }} catch(e) {{}}
try {{ const vids=await eda.pcb_PrimitiveVia.getAllPrimitiveId(); if(vids&&vids.length) {{ await eda.pcb_PrimitiveVia.delete(vids); out.clearedVias=vids.length; }} }} catch(e) {{}}
try {{ const pids=await eda.pcb_PrimitivePour.getAllPrimitiveId(); if(pids&&pids.length) {{ await eda.pcb_PrimitivePour.delete(pids); out.clearedPours=pids.length; }} }} catch(e) {{}}
await eda.pcb_Document.importChanges(undefined, true);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('p2pcb'+Math.random(),1500,r));
const ids=await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps=await eda.pcb_PrimitiveComponent.get(ids||[]);
const byRef={{}};
for(const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()]=c.getState_PrimitiveId();
const PLACE={json.dumps(places, ensure_ascii=False)};
const missing=[];
for(const p of PLACE) {{
  const id=byRef[p.ref];
  if(id===undefined) {{ missing.push(p.ref); continue; }}
  await eda.pcb_PrimitiveComponent.modify(id,{{x:p.x,y:p.y,rotation:p.rotation||0,layer:1}});
}}
out.moved=PLACE.length-missing.length;
out.missing=missing;
const poly = await eda.pcb_MathPolygon.createPolygon(['R',{ox['x']},{ox['y']},{ox['w']},{ox['h']},0,0]);
await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
{route_js}
{pour_js}
return out;"""


def js_phase_ensure_docs() -> str:
    """复用模式：不建新工程，在当前已打开工程上补齐原理图与 PCB（缺什么建什么）。

    实测坑（2026-12-13）：`open --path` 返回后工程树尚未加载，
    此时 getAllSchematicsInfo 返回空 → 会误建空原理图。必须先等工程就绪，
    且空列表要重试几次才判定"真的没有"。
    """
    return """const out = {};
let ready = false;
for (let i = 0; i < 10 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('rd' + Math.random(), 1000, r));
}
out.ready = ready;
let schs = null;
for (let i = 0; i < 5 && (!schs || !schs.length); i++) {
  schs = await eda.dmt_Schematic.getAllSchematicsInfo();
  if (!schs || !schs.length) await new Promise(r => eda.sys_Timer.setTimeoutTimer('ss' + Math.random(), 1000, r));
}
if (schs && schs.length) { out.schUuid = schs[0].uuid; out.schCreated = false; }
else {
  out.schUuid = await eda.dmt_Schematic.createSchematic();
  out.schCreated = true;
  for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('es' + Math.random(), 800, r));
  }
}
let pcbs = null;
for (let i = 0; i < 5 && (!pcbs || !pcbs.length); i++) {
  pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
  if (!pcbs || !pcbs.length) await new Promise(r => eda.sys_Timer.setTimeoutTimer('pp' + Math.random(), 1000, r));
}
if (pcbs && pcbs.length) { out.pcbUuid = pcbs[0].uuid; out.pcbCreated = false; }
else {
  out.pcbUuid = await eda.dmt_Pcb.createPcb();
  out.pcbCreated = true;
  for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('ep' + Math.random(), 800, r));
  }
}
// 关键：没有 Board 绑定，importChanges 导不进任何元件（游离文档）
let boards = null;
for (let i = 0; i < 5 && (!boards || !boards.length); i++) {
  boards = await eda.dmt_Board.getAllBoardsInfo();
  if (!boards || !boards.length) await new Promise(r => eda.sys_Timer.setTimeoutTimer('bb' + Math.random(), 1000, r));
}
if (boards && boards.length) { out.boardUuid = boards[0].uuid; out.boardCreated = false; }
else {
  out.boardUuid = await eda.dmt_Board.createBoard(out.schUuid, out.pcbUuid);
  out.boardCreated = true;
  for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('eb' + Math.random(), 800, r));
  }
}
// 回读原理图已放置元件数（画布 API），确认图纸内容而不是空页
try {
  const tab = await eda.dmt_EditorControl.openDocument(out.schUuid);
  try { await eda.dmt_EditorControl.waitForDocumentReady(tab, 30000); } catch (e) {}
  const comps = await eda.sch_PrimitiveComponent.getAll();
  out.schCompCount = Array.isArray(comps) ? comps.length : null;
} catch (e) { out.schCompCount = 'err:' + e.message; }
try { out.name = (await eda.dmt_Project.getCurrentProjectInfo())?.friendlyName || null; } catch (e) {}
return out;"""


def js_phase_clear_schematic() -> str:
    """清空当前原理图页的全部元件与连线（重跑前重置，避免重复放件）。"""
    return """const out = {};
let ready = false;
for (let i = 0; i < 15 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('c' + Math.random(), 1000, r));
}
const schs = await eda.dmt_Schematic.getAllSchematicsInfo() || [];
const sch = schs.find(s => (s.page || []).length) || schs[0];
if (!sch) throw new Error('没有原理图可清空');
const page = (sch.page || [])[0];
const tab = await eda.dmt_EditorControl.openDocument(page.uuid);
try { await eda.dmt_EditorControl.waitForDocumentReady(tab, 30000); } catch (e) {}
try {
  const ids = await eda.sch_PrimitiveComponent.getAllPrimitiveId();
  if (Array.isArray(ids) && ids.length) { await eda.sch_PrimitiveComponent.delete(ids); out.comps = ids.length; }
} catch (e) { out.compErr = e.message; }
try {
  const wids = (await eda.sch_PrimitiveWire.getAll() || []).map(w => w.getState_PrimitiveId());
  if (wids.length) { await eda.sch_PrimitiveWire.delete(wids); out.wires = wids.length; }
} catch (e) { out.wireErr = e.message; }
const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 60000 }).catch(() => false);
return out;"""


def js_phase_screenshot() -> str:
    """截图自检（实操案例坑 12：交付前必须目检）。"""
    return """const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try { await eda.dmt_EditorControl.waitForDocumentReady(tabId, 30000); } catch(e) {}
const blob = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
const b64 = await new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.readAsDataURL(blob);
});
return {pngBase64: b64};"""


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
    pkg_of = {c.ref: c.package for c in plan.components}
    audit_pads = audit.get("pads") or []
    if audit_pads:
        # 优先用 PCB 回读的真实焊盘坐标，尺寸按封装估算（API 未暴露焊盘宽高）
        for p in audit_pads:
            size = PAD_SIZE_MIL.get(pkg_of.get(p.get("ref", ""), ""), 30.0)
            pads.append({"ref": p.get("ref"), "pin": p.get("pin"), "x": p.get("x"), "y": p.get("y"),
                         "w": size, "h": size})
    else:
        for c in plan.components:
            for net, pins in plan.nets.items():
                for ref, pin in pins:
                    if ref == c.ref:
                        pads.append({"ref": ref, "pin": pin, "x": c.pcb_x, "y": c.pcb_y,
                                     "w": 30, "h": 30})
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


# ---------------------------------------------------------------- 会话

class EdaSession:
    """嘉立创EDA CLI 会话。调用方式见实操案例第 2 节：必须用 bash 调、过滤 NODE_OPTIONS。"""

    def __init__(self, exe: str | Path, code_dir: str | Path = "tmp"):
        self.exe = str(exe)
        self.code_dir = Path(code_dir)
        self.session_id: str | None = None

    def _run(self, args: list[str], timeout: int) -> str:
        proc = subprocess.run([self.exe, *args], capture_output=True, text=True, timeout=timeout)
        return proc.stdout

    def open(self, project_path: str | Path | None = None, headless: bool = False) -> str:
        """打开专属会话。默认可见窗口（headless 偶发不加载文档 [坑1]）。"""
        cmd = ["open"]
        if project_path:
            cmd += ["--path", str(project_path)]
        if headless:
            cmd += ["--headless", "true"]
        parsed = parse_cli_output(self._run(cmd, 120))
        if not parsed or not parsed.get("value"):
            raise RuntimeError(f"无法打开 EDA 会话：{json.dumps(parsed, ensure_ascii=False)[:200]}")
        value = parsed["value"]
        self.session_id = value.get("sessionId") or value.get("id")
        if not self.session_id:
            raise RuntimeError(f"会话响应缺少 sessionId：{json.dumps(value, ensure_ascii=False)[:200]}")
        return self.session_id

    def invoke(self, js_text: str, tag: str = "step", timeout_s: int = 120) -> dict | None:
        """在会话里执行一段 JS，返回解析后的 {"ok":...}。长操作请调大 timeout_s。"""
        self.code_dir.mkdir(parents=True, exist_ok=True)
        path = self.code_dir / f"gen_{re.sub(r'[^0-9A-Za-z_]', '_', tag)[:40]}.js"
        path.write_text(js_text, encoding="utf-8")
        raw = self._run(["invoke", "--session", self.session_id,
                         "--code-file", str(path), "--timeout", str(int(timeout_s * 1000))],
                        timeout_s + 60)
        return parse_cli_output(raw)

    def close(self, destroy: bool = True) -> None:
        if self.session_id:
            args = ["session", "close", "--session", self.session_id]
            if destroy:
                args += ["--destroy"]
            try:
                self._run(args, 60)
            except Exception:
                pass
            self.session_id = None


# ---------------------------------------------------------------- 生成器编排

class ProjectGenerator:
    """编排生成步骤。dry_run=True 只产出脚本计划与校验报告；live 四阶段真实执行。"""

    def __init__(self, plan: GenPlan, outdir: str | Path, project_id: str = "PROJECT"):
        self.plan = plan
        self.outdir = Path(outdir)
        self.project_id = project_id

    # ---- dry-run ----

    def build_step_scripts(self) -> list[dict]:
        """按执行顺序产出每一步的 JSON 指令（dry-run 落盘作为计划与证据）。"""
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

    # ---- live ----

    def generate_live(self, exe: str | Path, project_name: str,
                      session_factory=EdaSession, reuse_path: str | Path | None = None,
                      skip_schematic: bool = False, clear_schematic: bool = False) -> dict:
        """真实模式：create → schematic → pcb → audit(+screenshot)，收尾跑六项质检。

        project_name 只能是字母/数字/中划线（createProject 硬约束）。
        reuse_path 非空时不建新工程，直接打开该 .eprj3 并补齐文档（续跑半成品）。
        skip_schematic=True 跳过放件连线（原理图已完成、只续 PCB 阶段时用，避免重复放件）。
        clear_schematic=True 放件前先清空现有原理图页（重跑前重置）。
        """
        problems = validate_plan(self.plan)
        if problems:
            return {"mode": "live", "ok": False, "error": "静态校验未通过", "problems": problems}

        self.outdir.mkdir(parents=True, exist_ok=True)
        session = session_factory(exe, self.outdir / "js")
        report: dict = {"mode": "live", "projectName": project_name,
                        "reused": bool(reuse_path), "phases": {}}
        try:
            if reuse_path:
                session.open(reuse_path)
                r = session.invoke(js_phase_ensure_docs(), tag="create", timeout_s=180)
            else:
                session.open()
                r = session.invoke(js_phase_create(f"拍板建重建 {project_name}", project_name),
                                   tag="create", timeout_s=180)
            if not r or not r.get("ok"):
                return {"mode": "live", "ok": False, "error": "create 阶段失败", "raw": r}
            report["project"] = r.get("value") or {}
            report["phases"]["create"] = {"ok": True}

            if clear_schematic:
                r = session.invoke(js_phase_clear_schematic(), tag="clear", timeout_s=180)
                report["phases"]["clear"] = (r or {}).get("value") or {"ok": bool(r and r.get("ok"))}

            r = session.invoke(js_phase_schematic(self.plan), tag="schematic", timeout_s=600) \
                if not skip_schematic else {"ok": True, "value": {"skipped": True}}
            if not r or not r.get("ok"):
                return {"mode": "live", "ok": False, "error": "schematic 阶段失败", "raw": r}
            sch = r.get("value") or {}
            report["phases"]["schematic"] = sch
            bad = [p for p in sch.get("placed", []) if not p.get("ok")]
            if bad:
                report["ok"] = False
                report["error"] = f"{len(bad)} 个元件放置失败"
                return report

            r = session.invoke(js_phase_pcb(self.plan), tag="pcb", timeout_s=900)
            if not r or not r.get("ok"):
                report["ok"] = False
                report["error"] = "pcb 阶段失败"
                report["raw"] = r
                return report
            report["phases"]["pcb"] = r.get("value") or {}

            r = session.invoke(js_audit_script(), tag="audit", timeout_s=300)
            if not r or not r.get("ok"):
                report["ok"] = False
                report["error"] = "audit 阶段失败"
                report["raw"] = r
                return report
            audit = r.get("value") or {}
            report["audit"] = audit
            report["checks"] = audit_checks(audit, self.plan)

            r = session.invoke(js_phase_screenshot(), tag="screenshot", timeout_s=120)
            png_path = None
            if r and r.get("ok") and (r.get("value") or {}).get("pngBase64"):
                png_path = self.outdir / f"{project_name}_pcb.png"
                png_path.write_bytes(base64.b64decode(r["value"]["pngBase64"]))
            report["screenshot"] = str(png_path) if png_path else None

            report["ok"] = all(c["ok"] for c in report["checks"])
            return report
        finally:
            session.close()


# ---------------------------------------------------------------- CLI

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="M4 工程生成层：网表 → 嘉立创EDA .eprj3 计划/工程")
    ap.add_argument("--input", required=True, help="生成计划 JSON（components/nets/outline/...）")
    ap.add_argument("--outdir", default="work/gen_plan", help="输出目录")
    ap.add_argument("--live", action="store_true", help="真实调用 EDA CLI 创建工程（默认 dry-run）")
    ap.add_argument("--name", help="live 模式工程名（仅字母数字中划线）；--reuse 时可省略")
    ap.add_argument("--reuse", help="复用已有 .eprj3（续跑半成品工程，不新建）")
    ap.add_argument("--skip-schematic", action="store_true",
                    help="跳过放件连线阶段（原理图已完成、只续 PCB 时用，避免重复放件）")
    ap.add_argument("--clear-schematic", action="store_true",
                    help="放件前清空原理图（重跑前重置）")
    ap.add_argument("--exe", default="D:/lceda-pro/lceda-pro.exe", help="EDA 可执行文件路径")
    args = ap.parse_args(argv)

    plan = GenPlan.from_json(json.loads(Path(args.input).read_text(encoding="utf-8")))
    gen = ProjectGenerator(plan, args.outdir)

    if args.live:
        name = args.name or (Path(args.reuse).stem if args.reuse else None)
        if not name:
            raise SystemExit("live 模式必须用 --name 指定工程名，或用 --reuse 指定已有工程")
        if not re.fullmatch(r"[A-Za-z0-9-]+", name):
            raise SystemExit("工程名只能包含字母、数字、中划线（createProject 硬约束）")
        result = gen.generate_live(args.exe, name, reuse_path=args.reuse,
                                   skip_schematic=args.skip_schematic,
                                   clear_schematic=args.clear_schematic)
    else:
        result = gen.generate_dry_run()

    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result.get("passed", result.get("ok")) else 1


if __name__ == "__main__":
    sys.exit(main())
