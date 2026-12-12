"""端到端流水线入口：识别 → 置信度报告 → 测量工单 → 汇总

不需要 API Key、不需要装 EDA，用 mock 识别器就能跑通全程（离线可演示）：
  python src/main.py --outdir work/demo

真实识别器接入后，只需把 --provider 换成 vl，其余不变。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from confidence import load_board, summarize  # noqa: E402
from measure_planner import Candidate, plan_tests, render_workorder  # noqa: E402
from recognize import get_provider, merge_duplicates, validate_parts  # noqa: E402


def run(fixture_parts: Path, fixture_board: Path, outdir: Path) -> dict:
    outdir.mkdir(parents=True, exist_ok=True)

    # 1. 识别元件
    provider = get_provider("mock", str(fixture_parts))
    parts = merge_duplicates(provider.read_parts())
    problems = validate_parts(parts)
    (outdir / "器件清单.json").write_text(
        json.dumps({"parts": [p.to_dict() for p in parts], "problems": problems}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # 2. 载入连线证据，生成重建报告
    board = load_board(fixture_board)
    board.components = [p.to_dict() for p in parts]
    (outdir / "重建报告.md").write_text(board.report(), encoding="utf-8")

    # 3. 导出测量工单
    payload = board.to_workorder_input()
    cands = [
        Candidate(c["a"], c["b"], net=c.get("net"), confidence=c["confidence"], reason=c["reason"])
        for c in payload["uncertain"]
    ]
    steps = plan_tests(cands, {k: set(v) for k, v in payload["known_nets"].items()})
    (outdir / "测量工单.md").write_text(render_workorder(steps, cands), encoding="utf-8")

    # 4. 汇总
    stats = board.stats
    summary = {
        "器件数": len(parts),
        "识别问题": problems,
        "连线总数": stats["total"],
        "绿档": stats["green"],
        "黄档": stats["yellow"],
        "红档": stats["red"],
        "证据覆盖率": stats["coverage"],
        "待测量次数": len(steps),
        "输出目录": str(outdir),
    }
    (outdir / "汇总.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="拍板建 Photo2PCB 流水线（离线演示模式）")
    ap.add_argument("--parts", default="tests/fixtures/parts_555.json", help="识别结果（mock 输入）")
    ap.add_argument("--board", default="tests/fixtures/board_555.json", help="连线证据 JSON")
    ap.add_argument("--outdir", default="work/demo", help="输出目录")
    args = ap.parse_args(argv)

    summary = run(Path(args.parts), Path(args.board), Path(args.outdir))
    print(f"器件 {summary['器件数']} 个（问题 {len(summary['识别问题'])} 条）")
    print(f"连线 {summary['连线总数']} 条：绿 {summary['绿档']} / 黄 {summary['黄档']} / 红 {summary['红档']}")
    print(f"证据覆盖 {summary['证据覆盖率'] * 100:.0f}%，待测量 {summary['待测量次数']} 次")
    print(f"产物见 {summary['输出目录']}/：器件清单.json、重建报告.md、测量工单.md、汇总.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
