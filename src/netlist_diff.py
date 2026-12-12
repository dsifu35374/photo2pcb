"""网表比对与准确率计算引擎

这是"重建准不准"的唯一裁判。给定两份网表 JSON：
  - truth.json    人工核对过的正确网表（基准）
  - rebuilt.json  程序重建出来的网表

输出器件匹配率、连通准确率（precision / recall / F1）与逐条错误清单。

网表 JSON 格式：
{
  "components": [{"ref": "R1", "value": "10k", "lcsc": "C25804"}],
  "nets": [{"name": "GND", "pins": ["U1-1", "C1-2"]}]
}
引脚统一写成 "<位号>-<引脚号>"，例如 "U1-1"、"R3-2"。

用法：
  python src/netlist_diff.py truth.json rebuilt.json --out report.md
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from itertools import combinations
from pathlib import Path


# ---------------------------------------------------------------- 数据模型

@dataclass
class Netlist:
    components: dict[str, dict] = field(default_factory=dict)  # ref -> {value, lcsc}
    nets: dict[str, set[str]] = field(default_factory=dict)    # net_name -> {pin}

    @classmethod
    def load(cls, path: str | Path) -> "Netlist":
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        comps = {c["ref"]: c for c in data.get("components", [])}
        nets = {n["name"]: set(n.get("pins", [])) for n in data.get("nets", [])}
        return cls(components=comps, nets=nets)

    def pin_pairs(self) -> set[frozenset[str]]:
        """把每条网络拆成"两两相连"的引脚对集合。

        用引脚对而不是整条网络比较，才能定位到具体哪两根线错了，
        也才能容忍"网络被拆成两段但引脚仍然相通"这类等价情况。
        """
        pairs: set[frozenset[str]] = set()
        for pins in self.nets.values():
            for a, b in combinations(sorted(pins), 2):
                pairs.add(frozenset((a, b)))
        return pairs

    def pin_to_net(self) -> dict[str, str]:
        return {pin: name for name, pins in self.nets.items() for pin in pins}


@dataclass
class DiffResult:
    comp_recall: float
    comp_precision: float
    conn_precision: float
    conn_recall: float
    conn_f1: float
    tp: int
    fp: int
    fn: int
    missing_components: list[str]
    extra_components: list[str]
    value_mismatch: list[tuple[str, str, str]]
    missing_connections: list[tuple[str, str]]
    extra_connections: list[tuple[str, str]]

    def to_markdown(self, truth_name: str = "truth", rebuilt_name: str = "rebuilt") -> str:
        pct = lambda x: f"{x * 100:.1f}%"
        lines = [
            "# 网表比对报告",
            "",
            f"- 基准网表：`{truth_name}`",
            f"- 重建网表：`{rebuilt_name}`",
            "",
            "## 总览",
            "",
            "| 指标 | 数值 |",
            "|------|------|",
            f"| 器件识别率（召回） | {pct(self.comp_recall)} |",
            f"| 器件准确性（精确） | {pct(self.comp_precision)} |",
            f"| **连通准确率（precision）** | **{pct(self.conn_precision)}** |",
            f"| 连通召回率（recall） | {pct(self.conn_recall)} |",
            f"| 连通 F1 | {pct(self.conn_f1)} |",
            "",
            f"统计口径：正确连线 {self.tp} 条，多连 {self.fp} 条，漏连 {self.fn} 条。",
            "",
        ]
        if self.missing_components:
            lines += ["## 漏识别的器件", "", *[f"- {r}" for r in self.missing_components], ""]
        if self.extra_components:
            lines += ["## 多识别的器件", "", *[f"- {r}" for r in self.extra_components], ""]
        if self.value_mismatch:
            lines += ["## 型号/参数不一致", ""]
            lines += [f"- {ref}：基准 `{t}` / 重建 `{r}`" for ref, t, r in self.value_mismatch]
            lines.append("")
        if self.missing_connections:
            lines += ["## 漏连的线（重建结果里没有）", ""]
            lines += [f"- {a} ↔ {b}" for a, b in self.missing_connections[:50]]
            if len(self.missing_connections) > 50:
                lines.append(f"- ……共 {len(self.missing_connections)} 条")
            lines.append("")
        if self.extra_connections:
            lines += ["## 多连的线（重建结果里凭空出现）", ""]
            lines += [f"- {a} ↔ {b}" for a, b in self.extra_connections[:50]]
            if len(self.extra_connections) > 50:
                lines.append(f"- ……共 {len(self.extra_connections)} 条")
            lines.append("")
        return "\n".join(lines)


# ---------------------------------------------------------------- 计算

def diff_netlists(truth: Netlist, rebuilt: Netlist) -> DiffResult:
    truth_refs, rebuilt_refs = set(truth.components), set(rebuilt.components)
    hit = truth_refs & rebuilt_refs

    comp_recall = len(hit) / len(truth_refs) if truth_refs else 0.0
    comp_precision = len(hit) / len(rebuilt_refs) if rebuilt_refs else 0.0

    value_mismatch = [
        (ref, str(truth.components[ref].get("value", "")), str(rebuilt.components[ref].get("value", "")))
        for ref in sorted(hit)
        if str(truth.components[ref].get("value", "")).strip().lower()
        != str(rebuilt.components[ref].get("value", "")).strip().lower()
    ]

    truth_pairs, rebuilt_pairs = truth.pin_pairs(), rebuilt.pin_pairs()
    tp_set = truth_pairs & rebuilt_pairs
    fp_set = rebuilt_pairs - truth_pairs
    fn_set = truth_pairs - rebuilt_pairs

    precision = len(tp_set) / len(rebuilt_pairs) if rebuilt_pairs else 0.0
    recall = len(tp_set) / len(truth_pairs) if truth_pairs else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0

    def sort_pairs(pairs: set[frozenset[str]]) -> list[tuple[str, str]]:
        return [tuple(sorted(p)) for p in sorted(pairs, key=lambda s: tuple(sorted(s)))]

    return DiffResult(
        comp_recall=comp_recall,
        comp_precision=comp_precision,
        conn_precision=precision,
        conn_recall=recall,
        conn_f1=f1,
        tp=len(tp_set),
        fp=len(fp_set),
        fn=len(fn_set),
        missing_components=sorted(truth_refs - rebuilt_refs),
        extra_components=sorted(rebuilt_refs - truth_refs),
        value_mismatch=value_mismatch,
        missing_connections=sort_pairs(fn_set),
        extra_connections=sort_pairs(fp_set),
    )


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="比对两份网表，计算重建准确率")
    ap.add_argument("truth", help="基准网表 JSON")
    ap.add_argument("rebuilt", help="重建网表 JSON")
    ap.add_argument("--out", help="报告输出路径（.md），不填则打印到屏幕")
    args = ap.parse_args(argv)

    result = diff_netlists(Netlist.load(args.truth), Netlist.load(args.rebuilt))
    report = result.to_markdown(Path(args.truth).name, Path(args.rebuilt).name)

    if args.out:
        Path(args.out).write_text(report, encoding="utf-8")
        print(f"报告已写入 {args.out}")
        print(f"连通准确率 {result.conn_precision * 100:.1f}%  召回 {result.conn_recall * 100:.1f}%")
    else:
        print(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
