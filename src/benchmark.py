"""公开基准榜：同一作品、同一组样例，跨 ≥5 家厂商的实测对比（第⑥条标准）。

规则要求"同一作品版本 + 同一组样例，实测通过的厂商越多兼容性加分越多"，
所以这里固定三件事：
  1. 样例固定：同一份 photo_links / 照片 / 基准网表；
  2. 口径固定：器件匹配率、连通准确率、连通召回、F1、耗时；
  3. 结果公开：docs/model-benchmark.md 由本模块生成，仓库可查。

没有 API Key 的厂商如实标注"未配置 Key"，绝不填假数据。
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from netlist_diff import Netlist, diff_netlists  # noqa: E402
from recognize import VENDORS, merge_duplicates, provider_for, validate_parts  # noqa: E402
from pipeline import build_nets, netlist_from_nets, staged_evaluation  # noqa: E402


def metrics_for_parts(parts, photo_links, truth_path: str | Path) -> dict:
    """给定某家模型识别出的元件，跑完整推理+证据链，算出四项指标。"""
    from topology import infer_board
    board, _ = infer_board(parts, photo_links)
    truth = Netlist.load(truth_path)
    d = diff_netlists(truth, netlist_from_nets(build_nets(board), parts))
    return {
        "器件匹配率": round(d.comp_recall, 4),
        "连通准确率": round(d.conn_precision, 4),
        "连通召回率": round(d.conn_recall, 4),
        "连通F1": round(d.conn_f1, 4),
        "多连": len(d.extra_connections),
        "漏连": len(d.missing_connections),
    }


def vendor_row(vendor: str, parts_path: str | Path | None, photo_links, truth_path: str | Path,
               elapsed_s: float, model: str | None = None) -> dict:
    """一行基准数据。parts_path 为空/不存在时标记未运行，不编造指标。"""
    cfg = VENDORS[vendor]
    row = {"厂商": vendor, "模型": model or cfg["model"], "状态": "", "耗时秒": round(elapsed_s, 1)}
    if not parts_path or not Path(parts_path).exists():
        row.update({"状态": "未配置 Key / 无识别结果", "器件匹配率": None, "连通准确率": None,
                    "连通召回率": None, "连通F1": None, "备注": cfg.get("note", "")})
        return row
    from recognize import MockProvider
    parts = merge_duplicates(MockProvider(str(parts_path)).read_parts())
    problems = validate_parts(parts)
    row.update(metrics_for_parts(parts, photo_links, truth_path))
    row["状态"] = "已实测" if not problems else f"实测（识别问题 {len(problems)} 条）"
    row["备注"] = cfg.get("note", "")
    return row


def render_matrix(rows: list[dict], title: str = "跨厂商实测对比（公开基准榜）") -> str:
    pct = lambda v: "—" if v is None else f"{v * 100:.1f}%"
    lines = [
        f"# {title}", "",
        "| 厂商 | 模型 | 状态 | 器件匹配率 | 连通准确率 | 连通召回率 | 连通F1 | 耗时 | 备注 |",
        "|------|------|------|-----------|-----------|-----------|--------|------|------|",
    ]
    for r in rows:
        lines.append(
            f"| {r['厂商']} | {r['模型']} | {r['状态']} | {pct(r.get('器件匹配率'))} | "
            f"**{pct(r.get('连通准确率'))}** | {pct(r.get('连通召回率'))} | {pct(r.get('连通F1'))} | "
            f"{r.get('耗时秒', '—')}s | {r.get('备注', '')} |")
    ran = sum(1 for r in rows if r["状态"].startswith("已实测"))
    lines += ["",
              f"- 本轮已实测厂商：**{ran} / {len(rows)}**（≥5 家达标：{'是' if ran >= 5 else '否，待配置 Key'}）",
              "- 口径：同一作品版本、同一组照片与基准网表；指标定义见 `docs/benchmark.md`。",
              "- 未配置 Key 的厂商不填任何数字；真实运行命令见本文件生成脚本 `src/benchmark.py`。"]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="跨厂商实测对比与公开基准榜")
    ap.add_argument("--truth", required=True, help="基准网表 JSON")
    ap.add_argument("--photo-links", help="照片观察 JSON")
    ap.add_argument("--results-dir", help="各厂商识别结果目录：<vendor>.json 由识别阶段产出")
    ap.add_argument("--front", help="正面照片（真实调用时需要）")
    ap.add_argument("--back", help="反面照片")
    ap.add_argument("--out", default="docs/model-benchmark.md")
    args = ap.parse_args(argv)

    links = None
    if args.photo_links:
        data = json.loads(Path(args.photo_links).read_text(encoding="utf-8"))
        links = data.get("links", data)

    rows = []
    for vendor, cfg in VENDORS.items():
        parts_path = Path(args.results_dir, f"{vendor}.json") if args.results_dir else None
        t0 = time.time()
        row = vendor_row(vendor, parts_path, links, args.truth, time.time() - t0)
        rows.append(row)
        print(f"{vendor:<9} {cfg['model']:<34} {row['状态']}")

    report = render_matrix(rows)
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(report, encoding="utf-8")
    print(f"基准榜已写入 {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
