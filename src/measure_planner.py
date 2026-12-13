"""最小测量工单生成器（主动测量闭环的第一步）

问题：重建后总有一批连线"照片看不出来"（被丝印遮挡、被元件压住、反光）。
同类项目的做法是标一个 UNKNOWN 就结束了，剩下的靠人自己猜。

本模块把"不确定"变成一张人类可执行的测量工单，并且求最小集：

  - 同一网络内，若已知某个引脚确实属于该网络，则其余引脚逐个与它测通断即可；
  - 若一个网络完全没有已知引脚，则用"链式测量"：先测 A-B，再测 B-C，
    C-A 可由传递性推出，n 个引脚只需 n-1 次测量；
  - 跨网络的疑问无法合并，各自独立测量。

用法：
  python src/measure_planner.py uncertain.json --out work/测量工单.md
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path


# ---------------------------------------------------------------- 数据结构

@dataclass
class Candidate:
    """一条不确定的连线（可能是真的，也可能是幻觉）。"""
    a: str
    b: str
    net: str | None = None
    confidence: float = 0.5
    reason: str = ""

    @property
    def pair(self) -> tuple[str, str]:
        return tuple(sorted((self.a, self.b)))  # type: ignore[return-value]


@dataclass
class TestStep:
    """一次万用表测量。"""
    index: int
    probe_red: str
    probe_black: str
    net: str | None
    resolves: list[tuple[str, str]] = field(default_factory=list)  # 本次测量能确认/否定的连线
    if_connected: str = ""
    if_open: str = ""
    note: str = ""


# ---------------------------------------------------------------- 规划算法

def plan_tests(candidates: list[Candidate], known_pins: dict[str, set[str]] | None = None) -> list[TestStep]:
    """生成最小测量工单。

    known_pins: 网络名 -> 已确认属于该网络的引脚集合（来自照片上清楚可见的连线）。
    """
    known_pins = known_pins or {}

    # 1. 按网络分组；没有网络标记的，按连通分量归组
    groups: dict[str, list[Candidate]] = {}
    for cand in candidates:
        key = f"net:{cand.net}" if cand.net else "cluster:" + ",".join(sorted(cand.pair))
        groups.setdefault(key, []).append(cand)

    steps: list[TestStep] = []
    for key, group in groups.items():
        net_name = key[4:] if key.startswith("net:") else None
        # 组内所有涉及的引脚（去重，保持顺序稳定）
        pins: list[str] = []
        for cand in group:
            for pin in cand.pair:
                if pin not in pins:
                    pins.append(pin)

        anchors = known_pins.get(net_name, set()) if net_name else set()
        anchor = next((p for p in pins if p in anchors), None) or (pins[0] if pins else None)
        if anchor is None:
            continue

        # 2. 剔除锚点自身，按"链式"顺序排布：anchor-p1, p1-p2, p2-p3 ...
        chain = [p for p in pins if p != anchor]
        prev = anchor
        for pin in chain:
            resolves = [c.pair for c in group if c.pair == tuple(sorted((prev, pin)))]
            # 传递性：此前已测的引脚与本引脚之间的候选，也一并由本次测量间接确认
            indirect = [
                c.pair
                for c in group
                if c.pair not in resolves and pin in c.pair and prev in c.pair
            ]
            steps.append(
                TestStep(
                    index=len(steps) + 1,
                    probe_red=prev,
                    probe_black=pin,
                    net=net_name,
                    resolves=resolves or [tuple(sorted((prev, pin)))],
                    if_connected=f"{prev} 与 {pin} 同属 {net_name or '该网络'}，写入连线",
                    if_open=f"{prev} 与 {pin} 不相连，放弃这条候选连线",
                    note="链式测量：本步结果可用于传递推断" if indirect else "",
                )
            )
            prev = pin

    # 3. 按"一次测量能解决多少条疑问"降序重排，并重新编号
    steps.sort(key=lambda s: (-len(s.resolves), s.index))
    for i, step in enumerate(steps, start=1):
        step.index = i
    return steps


def plan_budgeted(candidates: list[Candidate], known_pins: dict[str, set[str]] | None = None,
                  budget: int = 10) -> tuple[list[TestStep], int]:
    """预算制工单（≤budget 次）：优先把"还没进任何网络"的引脚测进来。

    策略（按收益降序）：
      1. **引脚覆盖**：每个未入网引脚配一次测量，对手选"已入网的锚点"——
         测通即并入网络，还能靠传递性一次带出多条连线；
      2. 一端是锚点的其余测量；
      3. 能一次解决更多候选的；
    返回 (选中步骤, 全部候选步数)；超出预算的疑问在报告里列出，由人决定是否补测。
    """
    steps = plan_tests(candidates, known_pins)
    anchors = {p for pins in (known_pins or {}).values() for p in pins}
    all_pins = {p for s in steps for p in (s.probe_red, s.probe_black)}
    unanchored = all_pins - anchors

    ordered: list[TestStep] = []
    covered: set[str] = set()
    # 1) 引脚覆盖：优先让未入网引脚连到锚点
    for step in steps:
        pair = {step.probe_red, step.probe_black}
        new_pins = (pair & unanchored) - covered
        has_anchor = bool(pair & anchors)
        if new_pins and has_anchor:
            ordered.append(step)
            covered |= new_pins
    # 2) 其余：按锚点优先 + 解决条数
    rest = [s for s in steps if s not in ordered]
    rest.sort(key=lambda s: (
        -(int(s.probe_red in anchors) + int(s.probe_black in anchors)),
        -len(s.resolves), s.index))
    ordered += rest

    chosen = ordered[:max(0, int(budget))]
    for i, s in enumerate(chosen, start=1):
        s.index = i
    return chosen, len(steps)


def naive_test_count(candidates: list[Candidate]) -> int:
    """不做优化的傻办法：每条疑问测一次。"""
    return len(candidates)


# ---------------------------------------------------------------- 输出

def render_workorder(steps: list[TestStep], candidates: list[Candidate], title: str = "测量工单",
                     total_steps: int | None = None) -> str:
    saved = max(0, naive_test_count(candidates) - len(steps))
    lines = [
        f"# {title}",
        "",
        f"照片无法确认的连线共 **{len(candidates)}** 条；",
        f"按链式传递合并后，只需测量 **{len(steps)}** 次（省下 {saved} 次）。",
        "",
    ]
    if total_steps and total_steps > len(steps):
        lines += [f"> 以上为 **≤{len(steps)} 次预算**内信息增益最高的测量；",
                  f"> 另有 {total_steps - len(steps)} 条低优先级疑问未列入，可人工决定是否补测。", ""]
    lines += [
        "> 使用万用表**蜂鸣档（通断档）**。表笔接触引脚焊盘或测试点，听到蜂鸣即“通”。",
        "> 带电测量前请先断电并放电，只测不通电状态的连通性。",
        "",
        "## 测量步骤",
        "",
        "| 序号 | 红表笔 | 黑表笔 | 所在网络 | 通则 | 不通则 |",
        "|------|--------|--------|----------|------|--------|",
    ]
    for s in steps:
        lines.append(
            f"| {s.index} | {s.probe_red} | {s.probe_black} | {s.net or '—'} | {s.if_connected} | {s.if_open} |"
        )
    lines += ["", "## 测量记录（测完填这里）", ""]
    for s in steps:
        lines.append(f"- [ ] 第 {s.index} 步（{s.probe_red} ↔ {s.probe_black}）：通 / 不通")
    lines += [
        "",
        "---",
        "",
        "把上面的记录填好后回传给程序，网表会被自动修正并重跑 DRC。",
        "**这条线是测出来的，不是猜的** —— 每条测量结果都会写进重建报告的证据链。",
    ]
    return "\n".join(lines)


def load_candidates(path: str | Path) -> tuple[list[Candidate], dict[str, set[str]]]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    cands = [
        Candidate(
            a=c["a"],
            b=c["b"],
            net=c.get("net"),
            confidence=float(c.get("confidence", 0.5)),
            reason=c.get("reason", ""),
        )
        for c in data.get("uncertain", [])
    ]
    known = {name: set(pins) for name, pins in data.get("known_nets", {}).items()}
    return cands, known


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="为照片无法确认的连线生成最小测量工单")
    ap.add_argument("input", help="含 uncertain / known_nets 的 JSON")
    ap.add_argument("--out", help="输出 Markdown 路径，不填则打印")
    args = ap.parse_args(argv)

    cands, known = load_candidates(args.input)
    steps = plan_tests(cands, known)
    report = render_workorder(steps, cands)

    if args.out:
        Path(args.out).write_text(report, encoding="utf-8")
        print(f"工单已写入 {args.out}：{len(cands)} 条疑问 → {len(steps)} 次测量")
    else:
        print(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
