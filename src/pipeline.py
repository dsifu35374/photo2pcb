"""主线管道：照片 → 识别 → C号 → 拓扑推理 → 证据链 → 测量工单 → 生成计划 → DRC

这是赛事第①-④条标准的执行体：

  ① 识别元件与丝印（recognize.VLProvider / MockProvider）
     → 匹配立创 C 号（lcsc.LcscMatcher，未命中如实标红）
     → 推理连线拓扑（topology，照片证据 × 手册先验）
     → 生成工程并跑 DRC（eda_cli，live 模式真实写入 EDA）
  ② 有原始工程的开源板上量化验证（--truth，输出连通/器件指标）
  ③ 每条连线附证据；无证据/冲突一律降级（confidence.Board）
  ④ 不确定连线 → 最小测量工单（measure_planner）；回填后重算

用法（离线可跑）：
  python src/pipeline.py --parts tests/fixtures/parts_555.json \
      --photo-links tests/fixtures/photo_links_555.json \
      --outdir work/pipeline_555 --genplan
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from confidence import Board, load_board  # noqa: E402

MEASURE_BUDGET = 10  # 第④条标准：万用表测量 ≤10 次
from eda_cli import GenPlan, ProjectGenerator, GenComponent, validate_plan  # noqa: E402
from lcsc import LcscMatcher  # noqa: E402
from measure_planner import Candidate, plan_budgeted, plan_tests, render_workorder  # noqa: E402
from netlist_diff import Netlist, diff_netlists  # noqa: E402
from recognize import Part, get_provider, merge_duplicates, validate_parts  # noqa: E402
from topology import infer_board  # noqa: E402


# ---------------------------------------------------------------- 1. 识别 + C 号

def match_lcsc(parts: list[Part], matcher: LcscMatcher | None = None) -> list[dict]:
    """给每个元件补立创 C 号；匹配不到的记入 unmatched（后续标红，不猜）。"""
    m = matcher or LcscMatcher()
    unmatched = []
    for p in parts:
        if p.lcsc:
            continue
        hit = m.match(p.value, p.package)
        if hit:
            p.lcsc = hit.lcsc
            p.evidence = (p.evidence + "；" if p.evidence else "") + hit.evidence
            p.confidence = max(p.confidence, hit.confidence)
        else:
            unmatched.append({"ref": p.ref, "value": p.value, "package": p.package,
                              "reason": "立创料号表未收录，需人工搜索同参数料"})
    return unmatched


# ---------------------------------------------------------------- 2. 证据 → 网表

def _union_find(pairs: list[tuple[str, str]]) -> dict[str, str]:
    parent: dict[str, str] = {}

    def find(x: str) -> str:
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b in pairs:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb
    return {p: find(p) for p in parent}


def build_nets(board: Board) -> dict[str, list[list[str]]]:
    """只把绿档连线（证据充分）合成网表；黄/红留在工单里，绝不进工程。"""
    edges = [c for c in board.connections if c.level == "green"]
    if not edges:
        return {}
    parent = _union_find([(c.a, c.b) for c in edges])

    groups: dict[str, set[str]] = {}
    names: dict[str, list[str]] = {}
    for c in edges:
        root = parent.get(c.a) or parent.get(c.b)
        groups.setdefault(root, set()).update(c.pair)
        if c.net:
            names.setdefault(root, []).append(c.net)

    # 同一 root 内取出现最多的网络名；没名字的自动命名
    named: dict[str, set[str]] = {}
    for i, (root, pins) in enumerate(groups.items(), start=1):
        if names.get(root):
            net = max(set(names[root]), key=names[root].count)
        else:
            net = f"NET_auto_{i}"
        named.setdefault(net, set()).update(pins)

    return {net: [[*_split(p)] for p in sorted(pins)] for net, pins in named.items()}


def _split(pin: str) -> tuple[str, str]:
    ref, _, num = pin.rpartition("-")
    return ref or pin, num or "1"


# ---------------------------------------------------------------- 3. GenPlan 布局

def _grid_layout(n: int, cols: int, x0: float, y0: float, dx: float, dy: float) -> list[tuple[float, float]]:
    return [(x0 + (i % cols) * dx, y0 - (i // cols) * dy) for i in range(n)]


def build_genplan(parts: list[Part], nets: dict[str, list[list[str]]],
                  outline: dict | None = None) -> GenPlan:
    """把元件 + 网表排成生成计划：原理图用网格，PCB 在板框内用网格。"""
    outline = outline or {"x": 2800, "y": 0, "w": 2200, "h": 1400}
    usable = [p for p in parts if p.lcsc]
    sch_pos = _grid_layout(len(usable), cols=5, x0=300, y0=700, dx=200, dy=220)
    pcb_pos = _grid_layout(len(usable), cols=5, x0=outline["x"] + 180, y0=outline["y"] - 180, dx=340, dy=320)
    comps = [
        GenComponent(ref=p.ref, lcsc=p.lcsc, value=p.value, package=p.package,
                     sch_x=sch_pos[i][0], sch_y=sch_pos[i][1],
                     pcb_x=pcb_pos[i][0], pcb_y=pcb_pos[i][1])
        for i, p in enumerate(usable)
    ]
    plan = GenPlan(components=comps, nets=nets, outline=outline, autoroute=True)
    # 默认双面 GND 覆铜（实用板标配；改版/重新生成时也靠它保住地平面）
    x, y, w, h = outline["x"], outline["y"], outline["w"], outline["h"]
    poly = [[x, y], [x + w, y], [x + w, y - h], [x, y - h]]
    from eda_cli import GenPour
    plan.pours = [GenPour("GND", 1, poly, "TOP_GND"), GenPour("GND", 2, poly, "BOT_GND")]
    return plan


# ---------------------------------------------------------------- 4. 测量回填

def apply_measurements(board: Board, results: dict[str, bool]) -> Board:
    """把万用表结果回填到证据链：键为 "A-B"（顺序无关），值 True=通。

    通则升为实测证据（score=1.0 → 绿档），不通则该连线作废（测出来的否定也算证据）。
    """
    for c in board.connections:
        key1 = f"{c.a}-{c.b}"
        key2 = f"{c.b}-{c.a}"
        if key1 in results:
            c.confirm_by_measurement(key1, results[key1])
        elif key2 in results:
            c.confirm_by_measurement(key2, results[key2])
    return board


# ---------------------------------------------------------------- 5. 校对闭环（M5）

def confirm_connections(board: Board, pairs: list[tuple[str, str]], note: str = "人工校对确认") -> int:
    """人工校对：对黄档逐条核销（y/n），确认的写 confirmed 证据。"""
    from confidence import Evidence
    want = {tuple(sorted(p)) for p in pairs}
    n = 0
    for c in board.connections:
        if c.pair in want:
            c.add(Evidence("confirmed", note, "校对闭环"))
            n += 1
    return n


def simulate_review(board: Board, truth: Netlist) -> list[tuple[str, str]]:
    """**示例数据**：用基准网表模拟"人工把黄档逐条点 y/n"。

    真实使用时这一步由人在校对界面操作（M5），程序不替人做判断。
    """
    truth_pairs = truth.pin_pairs()
    pairs = [c.pair for c in board.by_level("yellow") if frozenset(c.pair) in truth_pairs]
    confirm_connections(board, pairs, "示例人工校对（模拟）")
    return pairs


def simulate_measurements(steps, truth: Netlist) -> dict[str, bool]:
    """**示例数据**：用基准网表模拟万用表结果（真实使用时由用户实测回填）。"""
    truth_pairs = truth.pin_pairs()
    return {
        f"{s.probe_red}-{s.probe_black}": frozenset((s.probe_red, s.probe_black)) in truth_pairs
        for s in steps
    }


def staged_evaluation(parts: list[Part], photo_links: list[dict] | None, hints: list[str] | None,
                      truth_path: str | Path) -> dict:
    """分阶段量化：自动写入 → 人工校对 → 实测回填，每个阶段的连通准确率。"""
    truth = Netlist.load(truth_path)

    b1, _ = infer_board(parts, photo_links, hints)
    base = evaluate_against_truth(build_nets(b1), parts, truth_path)

    b2, _ = infer_board(parts, photo_links, hints)
    simulate_review(b2, truth)
    reviewed = evaluate_against_truth(build_nets(b2), parts, truth_path)

    b3, _ = infer_board(parts, photo_links, hints)
    simulate_review(b3, truth)
    payload = b3.to_workorder_input()
    cands = [Candidate(c["a"], c["b"], net=c.get("net"), confidence=c["confidence"],
                       reason=c["reason"]) for c in payload["uncertain"]]
    steps, steps_total = plan_budgeted(cands, {k: set(v) for k, v in payload["known_nets"].items()},
                                       budget=MEASURE_BUDGET)
    results = simulate_measurements(steps, truth)
    apply_measurements(b3, results)
    measured = evaluate_against_truth(build_nets(b3), parts, truth_path)

    return {"baseline": base, "reviewed": reviewed, "measured": measured,
            "measure_steps": len(steps), "steps_total": steps_total,
            "note": "reviewed/measured 两阶段使用基准网表模拟人工操作与实测结果，仅用于演示指标上限"}


def render_staged_report(stages: dict, title: str = "分阶段量化验证") -> str:
    pct = lambda x: f"{x * 100:.1f}%"
    rows = [("① 自动写入（仅绿档）", stages["baseline"]),
            ("② +人工校对黄档（M5）", stages["reviewed"]),
            ("③ +实测回填红档（测量工单）", stages["measured"])]
    lines = [f"# {title}", "",
             "| 阶段 | 器件识别率 | 连通准确率 | 连通召回率 | 连通F1 | 多连 | 漏连 |",
             "|------|-----------|-----------|-----------|--------|------|------|"]
    for name, m in rows:
        lines.append(f"| {name} | {pct(m['器件识别率'])} | **{pct(m['连通准确率'])}** | "
                     f"{pct(m['连通召回率'])} | {pct(m['连通F1'])} | {m['多连']} | {m['漏连']} |")
    lines += ["", f"- 测量工单：**{stages['measure_steps']} 次**万用表测量",
              "", f"> {stages['note']}", "",
              "> 验收线：连通 ≥85%（第②阶段应达到），实测后 ≥95%（第③阶段）。"]
    return "\n".join(lines)


def potential_gain(board: Board, steps) -> dict:
    """测量工单的预期收益（不含"测出否定"的情形，保守估计）。"""
    before = board.stats
    red = before["red"] + before["yellow"]
    return {
        "可确认疑问": red,
        "测量次数": len(steps),
        "测量后绿档上限": min(before["total"], before["green"] + red),
    }


# ---------------------------------------------------------------- 5. 量化验证

def netlist_from_nets(nets: dict[str, list[list[str]]], parts: list[Part]) -> Netlist:
    return Netlist(
        components={p.ref: {"value": p.value, "lcsc": p.lcsc} for p in parts},
        nets={name: {f"{ref}-{pin}" for ref, pin in pins} for name, pins in nets.items()},
    )


def evaluate_against_truth(nets: dict[str, list[list[str]]], parts: list[Part],
                           truth_path: str | Path) -> dict:
    truth = Netlist.load(truth_path)
    rebuilt = netlist_from_nets(nets, parts)
    d = diff_netlists(truth, rebuilt)
    return {
        "器件识别率": round(d.comp_recall, 4),
        "连通准确率": round(d.conn_precision, 4),
        "连通召回率": round(d.conn_recall, 4),
        "连通F1": round(d.conn_f1, 4),
        "多连": len(d.extra_connections),
        "漏连": len(d.missing_connections),
        "markdown": d.to_markdown(str(truth_path), "pipeline"),
    }


# ---------------------------------------------------------------- 主流程

def run(parts: list[Part] | None = None, fixture_parts: str | None = None,
        photo_links: list[dict] | None = None, hints: list[str] | None = None,
        outdir: str | Path = "work/pipeline", outline: dict | None = None,
        truth_path: str | None = None, write_genplan: bool = False,
        validate: bool = False) -> dict:
    out = Path(outdir)
    out.mkdir(parents=True, exist_ok=True)

    # ① 识别
    if parts is None:
        if not fixture_parts:
            raise ValueError("必须提供 parts 或 fixture_parts")
        provider = get_provider("mock", fixture_parts)
        parts = merge_duplicates(provider.read_parts())
    problems = validate_parts(parts)

    # C 号
    unmatched = match_lcsc(parts)
    (out / "器件清单.json").write_text(json.dumps(
        {"parts": [p.to_dict() for p in parts], "problems": problems, "unmatched": unmatched},
        ensure_ascii=False, indent=2), encoding="utf-8")

    # ③ 拓扑 + 证据链
    board, inferer = infer_board(parts, photo_links, hints)
    (out / "重建报告.md").write_text(board.report("重建报告（证据链）"), encoding="utf-8")
    (out / "推理说明.md").write_text(inferer.inference_report(), encoding="utf-8")

    # ④ 测量工单
    payload = board.to_workorder_input()
    cands = [Candidate(c["a"], c["b"], net=c.get("net"), confidence=c["confidence"],
                       reason=c["reason"]) for c in payload["uncertain"]]
    steps, steps_total = plan_budgeted(cands, {k: set(v) for k, v in payload["known_nets"].items()},
                                       budget=MEASURE_BUDGET)
    (out / "测量工单.md").write_text(render_workorder(steps, cands, total_steps=steps_total),
                                    encoding="utf-8")

    # ① 生成计划
    nets = build_nets(board)
    plan = build_genplan(parts, nets, outline)
    plan_problems = validate_plan(plan)
    if write_genplan:
        (out / "genplan.json").write_text(json.dumps({
            "components": [c.__dict__ for c in plan.components],
            "nets": plan.nets, "outline": plan.outline,
            "autoroute": plan.autoroute,
            "pours": [{"net": p.net, "layer": p.layer, "polygon": p.polygon, "name": p.name}
                      for p in plan.pours],
        }, ensure_ascii=False, indent=2), encoding="utf-8")
        ProjectGenerator(plan, out / "gen_plan").generate_dry_run()

    # ② 量化（若给基准）
    metrics = evaluate_against_truth(nets, parts, truth_path) if truth_path else None
    if metrics:
        (out / "基准对比.md").write_text(metrics.pop("markdown"), encoding="utf-8")

    gain = potential_gain(board, steps)
    summary = {
        "器件数": len(parts),
        "识别问题": problems,
        "未匹配C号": unmatched,
        "C号匹配率": round(sum(1 for p in parts if p.lcsc) / max(1, len(parts)), 4),
        "连线总数": board.stats["total"],
        "绿档": board.stats["green"],
        "黄档": board.stats["yellow"],
        "红档": board.stats["red"],
        "证据覆盖率": board.stats["coverage"],
        "网表网络数": len(nets),
        "生成计划问题": plan_problems,
        "测量工单": gain,
        "量化指标": metrics,
        "输出目录": str(out),
    }
    (out / "汇总.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="拍板建主线管道：照片 → 证据网表 → 工程计划")
    ap.add_argument("--parts", default="tests/fixtures/parts_555.json", help="识别结果（mock fixture）")
    ap.add_argument("--photo-links", help="照片观察 JSON（a/b/ref/clarity）")
    ap.add_argument("--hints", nargs="*", default=None, help="用户口头补充")
    ap.add_argument("--truth", help="基准网表 JSON（有原工程的开源板，用于量化）")
    ap.add_argument("--simulate", action="store_true",
                    help="用基准网表模拟人工校对与实测，输出分阶段指标（仅演示，真实使用由人操作）")
    ap.add_argument("--outdir", default="work/pipeline")
    ap.add_argument("--genplan", action="store_true", help="输出 genplan.json 与 dry-run 脚本")
    args = ap.parse_args(argv)

    links = None
    if args.photo_links:
        data = json.loads(Path(args.photo_links).read_text(encoding="utf-8"))
        links = data.get("links", data)
    parts = merge_duplicates(get_provider("mock", args.parts).read_parts())
    s = run(parts=parts, photo_links=links, hints=args.hints,
            outdir=args.outdir, truth_path=args.truth, write_genplan=args.genplan)
    print(f"器件 {s['器件数']}（C号匹配率 {s['C号匹配率'] * 100:.0f}%）")
    print(f"连线 {s['连线总数']}：绿 {s['绿档']} / 黄 {s['黄档']} / 红 {s['红档']}")
    print(f"网表 {s['网表网络数']} 个网络；测量工单 {s['测量工单']['测量次数']} 次")
    if s["量化指标"]:
        m = s["量化指标"]
        print(f"量化：器件 {m['器件识别率'] * 100:.1f}% / 连通准确率 {m['连通准确率'] * 100:.1f}% / 召回 {m['连通召回率'] * 100:.1f}%")
    if args.simulate and args.truth:
        stages = staged_evaluation(parts, links, args.hints, args.truth)
        Path(args.outdir, "分阶段指标.md").write_text(render_staged_report(stages), encoding="utf-8")
        print("分阶段（示例模拟）：")
        for key, name in (("baseline", "自动写入"), ("reviewed", "+人工校对"), ("measured", "+实测回填")):
            m = stages[key]
            print(f"  {name}：连通准确率 {m['连通准确率'] * 100:.1f}% / 召回 {m['连通召回率'] * 100:.1f}%")
        print(f"  测量工单 {stages['measure_steps']} 次")
    print(f"产物见 {s['输出目录']}/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
