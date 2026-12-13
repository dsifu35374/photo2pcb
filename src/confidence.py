"""证据链与置信度模型

每条连线都必须"挂证据"，否则不许进绿档。这是抑制大模型幻觉的核心设计，
也是本项目与"黑箱识图工具"的根本区别。

证据种类与权重（可相加，用 1-∏(1-w) 合并，避免简单相加超过 1）：
  measured   实测（万用表/示波器）  1.00  —— 最高，一测定音
  confirmed  人工校对确认（M5 闭环） 0.92  —— 人看过照片/板子后确认
  photo_trace 照片铜箔清晰连续       0.85  —— 高分辨率下可直接读取
  datasheet 器件手册引脚定义       0.75  —— 强先验
  photo     照片可见铜箔/焊盘      0.55  —— 中等，受分辨率限制
  inferred  功能推断（典型电路）    0.35  —— 弱，仅作参考

等级：
  green  ≥ 0.80  自动写入工程
  yellow ≥ 0.50  建议人工确认
  red    < 0.50  挂起，进入测量工单
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Literal

EvidenceKind = Literal["measured", "confirmed", "photo_trace", "datasheet", "photo", "inferred"]

WEIGHTS: dict[str, float] = {
    "measured": 1.00,
    "confirmed": 0.92,
    "photo_trace": 0.85,
    "datasheet": 0.75,
    "photo": 0.55,
    "inferred": 0.35,
}

GREEN, YELLOW, RED = 0.80, 0.50, 0.0


@dataclass(frozen=True)
class Evidence:
    kind: EvidenceKind
    ref: str = ""
    detail: str = ""

    def __post_init__(self) -> None:
        if self.kind not in WEIGHTS:
            raise ValueError(f"未知证据类型：{self.kind}")

    @property
    def weight(self) -> float:
        return WEIGHTS[self.kind]

    def describe(self) -> str:
        label = {"measured": "实测", "confirmed": "人工确认", "photo_trace": "照片(铜箔清晰)",
                 "datasheet": "手册", "photo": "照片", "inferred": "推断"}[self.kind]
        text = f"{label}：{self.ref}" if self.ref else label
        return f"{text}（{self.detail}）" if self.detail else text


@dataclass
class Connection:
    """一条连线（两个引脚之间）。"""
    a: str
    b: str
    evidence: list[Evidence] = field(default_factory=list)
    net: str | None = None
    reason: str = ""
    voided: bool = False  # 被实测否定或证据冲突 → 作废，绝不进网表

    @property
    def pair(self) -> tuple[str, str]:
        return tuple(sorted((self.a, self.b)))  # type: ignore[return-value]

    @property
    def score(self) -> float:
        if not self.evidence:
            return 0.0
        remain = 1.0
        for ev in self.evidence:
            remain *= 1.0 - ev.weight
        return round(1.0 - remain, 4)

    @property
    def level(self) -> str:
        if self.voided:
            return "red"
        s = self.score
        if s >= GREEN:
            return "green"
        if s >= YELLOW:
            return "yellow"
        return "red"

    def add(self, ev: Evidence) -> "Connection":
        self.evidence.append(ev)
        return self

    def confirm_by_measurement(self, ref: str, connected: bool) -> "Connection":
        """万用表测完回填：通了就是最高等级证据，断了就把这条连线作废。"""
        if connected:
            self.add(Evidence("measured", ref, "万用表蜂鸣档实测通"))
        else:
            self.evidence = [Evidence("measured", ref, "实测不通，本条连线作废")]
            self.reason = "实测否定"
            self.voided = True
        return self

    def describe_evidence(self) -> str:
        return "；".join(e.describe() for e in self.evidence) or "无证据"


@dataclass
class Board:
    """一块板子的重建结果。"""
    connections: list[Connection] = field(default_factory=list)
    components: list[dict] = field(default_factory=list)

    def by_level(self, level: str) -> list[Connection]:
        return [c for c in self.connections if c.level == level]

    @property
    def stats(self) -> dict[str, float | int]:
        total = len(self.connections)
        if total == 0:
            return {"total": 0, "green": 0, "yellow": 0, "red": 0, "coverage": 0.0, "avg_score": 0.0}
        counts = {lvl: len(self.by_level(lvl)) for lvl in ("green", "yellow", "red")}
        return {
            "total": total,
            **counts,
            "coverage": round(sum(1 for c in self.connections if c.evidence) / total, 4),
            "avg_score": round(sum(c.score for c in self.connections) / total, 4),
        }

    def to_workorder_input(self) -> dict:
        """导出给 measure_planner 的输入结构（作废项除外）。"""
        uncertain = [
            {
                "a": c.a,
                "b": c.b,
                "net": c.net,
                "confidence": c.score,
                "reason": c.describe_evidence() or c.reason or "证据不足",
            }
            for c in self.connections
            if c.level in ("yellow", "red") and not c.voided
        ]
        known = {}
        for c in self.by_level("green"):
            if c.net:
                known.setdefault(c.net, set()).update(c.pair)
        return {"uncertain": uncertain, "known_nets": {k: sorted(v) for k, v in known.items()}}

    def report(self, title: str = "重建报告") -> str:
        s = self.stats
        lines = [
            f"# {title}",
            "",
            "## 总览",
            "",
            f"- 连线总数：**{s['total']}**",
            f"- 绿档（可信，自动写入）：**{s['green']}**",
            f"- 黄档（需确认）：**{s['yellow']}**",
            f"- 红档（挂起待测）：**{s['red']}**",
            f"- 证据覆盖率：**{s['coverage'] * 100:.1f}%**",
            f"- 平均置信度：**{s['avg_score'] * 100:.1f}%**",
            "",
        ]
        if self.components:
            lines += ["## 器件清单", "", "| 位号 | 型号 | C号 |", "|------|------|-----|"]
            for comp in self.components:
                lines.append(f"| {comp.get('ref', '')} | {comp.get('value', '')} | {comp.get('lcsc', '—')} |")
            lines.append("")

        for level, name in (("green", "绿档连线"), ("yellow", "黄档连线（需人工确认）"), ("red", "红档连线（需实测）")):
            items = self.by_level(level)
            if not items:
                continue
            lines += [f"## {name}", "", "| 连线 | 网络 | 置信度 | 证据 |", "|------|------|--------|------|"]
            for c in items:
                lines.append(
                    f"| {c.pair[0]} ↔ {c.pair[1]} | {c.net or '—'} | {c.score * 100:.0f}% | {c.describe_evidence()} |"
                )
            lines.append("")

        lines += [
            "---",
            "",
            "> 证据种类：实测（1.00）> 手册（0.75）> 照片（0.55）> 推断（0.35）。",
            "> 无证据的连线一律计入红档，进入测量工单，不进入工程。",
        ]
        return "\n".join(lines)


def load_board(path: str | Path) -> Board:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    conns = []
    for c in data.get("connections", []):
        ev = [Evidence(e["kind"], e.get("ref", ""), e.get("detail", "")) for e in c.get("evidence", [])]
        conns.append(Connection(a=c["a"], b=c["b"], evidence=ev, net=c.get("net"), reason=c.get("reason", "")))
    return Board(connections=conns, components=data.get("components", []))


def summarize(board: Board) -> str:
    s = board.stats
    return (
        f"连线 {s['total']} 条：绿 {s['green']} / 黄 {s['yellow']} / 红 {s['red']}，"
        f"证据覆盖 {s['coverage'] * 100:.0f}%，平均置信度 {s['avg_score'] * 100:.0f}%"
    )


if __name__ == "__main__":
    import argparse
    import sys

    ap = argparse.ArgumentParser(description="生成带证据链的重建报告")
    ap.add_argument("board", help="重建结果 JSON（connections + components）")
    ap.add_argument("--out", help="输出 Markdown 路径")
    ap.add_argument("--workorder", help="同时导出测量工单输入 JSON 的路径")
    args = ap.parse_args()
    _board = load_board(args.board)
    if args.workorder:
        Path(args.workorder).write_text(
            __import__("json").dumps(_board.to_workorder_input(), ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    _report = _board.report()
    if args.out:
        Path(args.out).write_text(_report, encoding="utf-8")
        print(summarize(_board))
    else:
        print(_report)
    sys.exit(0)
