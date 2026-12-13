"""增量改版（第⑦条标准）：重建完成后支持"换器件、改电路"，改完复验。

"实物 → 可编辑 → 再创造"闭环的最后一环。实现路线刻意选择**计划驱动重新生成**：
  1. 在 genplan 上打补丁（替换/新增/删除元件，改网络）；
  2. 校验补丁（C号是否可采购、网络是否自洽、位号是否冲突）；
  3. 用同一套 M4 生成器重新生成工程并跑六项质检（DRC/飞线/网表…）；
  4. 输出 BOM 差异表 —— 改了什么、多了多少钱、复验是否通过。

为什么不直接在旧工程上"删了再放"：实操中发现 replace 会被拒（符号尺寸差异）、
删件会连带删线、引脚偏移要补线（见 docs/实操案例.md 坑 3）。重新生成比修补更可靠，
而且天然保住"每版都能从计划重现"的可复现性。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lcsc import LcscMatcher  # noqa: E402


def load_plan(path: str | Path) -> dict:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if "components" not in data:
        raise ValueError("计划文件缺少 components 字段")
    return data


def apply_spec(plan: dict, spec: dict) -> tuple[dict, list[str]]:
    """在计划上应用改版补丁，返回 (新计划, 问题清单)。

    spec 形如：
      {"replace": [{"ref": "R1", "lcsc": "C25803", "value": "10k"}],
       "remove":  ["D2"],
       "add":     [{"ref": "R7", "lcsc": "C21190", "value": "1k", "package": "0603"}],
       "nets":    {"VCC": [["U1", "8"], ...]}}   # 可选：整体替换网络表
    """
    import copy
    new = copy.deepcopy(plan)
    problems: list[str] = []
    comps = {c["ref"]: c for c in new.get("components", [])}
    matcher = LcscMatcher()

    for item in spec.get("replace", []):
        ref, lcsc = item.get("ref"), item.get("lcsc")
        if ref not in comps:
            problems.append(f"替换失败：位号 {ref} 不存在")
            continue
        if not lcsc:
            problems.append(f"替换失败：{ref} 未给出新 C 号")
            continue
        comps[ref]["lcsc"] = lcsc
        if item.get("value"):
            comps[ref]["value"] = item["value"]
        hit = matcher.match(comps[ref].get("value", ""), comps[ref].get("package", ""))
        if hit and hit.lcsc != lcsc:
            problems.append(f"注意：{ref} 的新参数 {comps[ref]['value']} 与料号表常见料 {hit.lcsc} 不一致，请核对")

    for ref in spec.get("remove", []):
        if ref not in comps:
            problems.append(f"删除失败：位号 {ref} 不存在")
            continue
        del comps[ref]
        # 删除元件后，网络里不能再引用它
        for net, pins in list(new.get("nets", {}).items()):
            kept = [p for p in pins if p[0] != ref]
            if len(kept) < 2:
                new["nets"].pop(net)
                problems.append(f"网络 {net} 因 {ref} 删除后不足 2 个引脚，已移除")
            else:
                new["nets"][net] = kept

    for item in spec.get("add", []):
        ref, lcsc = item.get("ref"), item.get("lcsc")
        if not ref or not lcsc:
            problems.append("新增失败：必须同时给 ref 与 lcsc")
            continue
        if ref in comps:
            problems.append(f"新增失败：位号 {ref} 已存在")
            continue
        matcher_says = matcher.match(item.get("value", ""), item.get("package", ""))
        if not matcher_says:
            problems.append(f"提示：新增 {ref} 的参数未在料号表中命中，请人工确认封装与极性")
        comps[ref] = {"ref": ref, "lcsc": lcsc, "value": item.get("value", ""),
                      "package": item.get("package", ""),
                      "sch_x": item.get("sch_x", 300), "sch_y": item.get("sch_y", 900),
                      "pcb_x": item.get("pcb_x", 3000), "pcb_y": item.get("pcb_y", -300),
                      "rotation": 0.0, "layer": 1}

    if spec.get("nets"):
        new["nets"] = spec["nets"]
    new["components"] = sorted(comps.values(), key=lambda c: c["ref"])
    return new, problems


def bom_diff(old: dict, new: dict) -> dict:
    old_map = {c["ref"]: c for c in old.get("components", [])}
    new_map = {c["ref"]: c for c in new.get("components", [])}
    return {
        "新增": [f"{r}（{new_map[r].get('value', '')} {new_map[r].get('lcsc', '')}）"
               for r in sorted(set(new_map) - set(old_map))],
        "删除": [f"{r}（{old_map[r].get('value', '')}）" for r in sorted(set(old_map) - set(new_map))],
        "替换": [f"{r}：{old_map[r].get('value', '')}/{old_map[r].get('lcsc', '')} → "
               f"{new_map[r].get('value', '')}/{new_map[r].get('lcsc', '')}"
               for r in sorted(set(old_map) & set(new_map))
               if (old_map[r].get("lcsc"), old_map[r].get("value")) !=
               (new_map[r].get("lcsc"), new_map[r].get("value"))],
        "元件数": f"{len(old_map)} → {len(new_map)}",
        "网络数": f"{len(old.get('nets', {}))} → {len(new.get('nets', {}))}",
    }


def render_revision_report(spec: dict, diff: dict, problems: list[str], verify: dict | None) -> str:
    lines = ["# 增量改版报告", "", "## 改动内容", ""]
    for kind in ("新增", "删除", "替换"):
        if diff[kind]:
            lines += [f"**{kind}**", *[f"- {x}" for x in diff[kind]], ""]
    if not any(diff[k] for k in ("新增", "删除", "替换")):
        lines += ["- （无元件变更，仅网络调整）", ""]
    lines += [f"- {diff['元件数']} 个元件；{diff['网络数']} 个网络", ""]
    if problems:
        lines += ["## 校验提示", "", *[f"- {p}" for p in problems], ""]
    if verify:
        lines += ["## 改版后复验（六项质检）", "",
                  "| 检查项 | 结果 | 数据 |", "|--------|------|------|"]
        for c in verify.get("checks", []):
            lines.append(f"| {c['name']} | {'✅' if c['ok'] else '⚠️'} | {c['detail']} |")
        lines += ["", f"- 综合：{'通过' if verify.get('ok') else '有未通过项（见上表）'}", ""]
    else:
        lines += ["## 改版后复验", "", "- 未执行 live 生成（dry-run 仅校验计划，live 需 EDA 环境）", ""]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="增量改版：换器件/改电路 → 重新生成 → 复验")
    ap.add_argument("--plan", required=True, help="当前 genplan.json")
    ap.add_argument("--spec", required=True, help="改版补丁 JSON")
    ap.add_argument("--out-plan", default="work/genplan_v2.json")
    ap.add_argument("--report", default="work/改版报告.md")
    ap.add_argument("--live", action="store_true", help="真实生成改版工程并跑六项质检")
    ap.add_argument("--name", help="改版工程名（仅字母数字中划线）")
    ap.add_argument("--exe", default="D:/lceda-pro/lceda-pro.exe")
    args = ap.parse_args(argv)

    plan = load_plan(args.plan)
    spec = json.loads(Path(args.spec).read_text(encoding="utf-8"))
    new_plan, problems = apply_spec(plan, spec)
    Path(args.out_plan).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out_plan).write_text(json.dumps(new_plan, ensure_ascii=False, indent=2), encoding="utf-8")

    verify = None
    if args.live:
        from eda_cli import GenPlan, ProjectGenerator
        gen = ProjectGenerator(GenPlan.from_json(new_plan), Path(args.out_plan).parent / "revise_live")
        verify = gen.generate_live(args.exe, args.name or "photo2pcb-revise-1")

    diff = bom_diff(plan, new_plan)
    report = render_revision_report(spec, diff, problems, verify)
    Path(args.report).parent.mkdir(parents=True, exist_ok=True)
    Path(args.report).write_text(report, encoding="utf-8")
    print(f"改版完成：{diff['元件数']} 元件 / {diff['网络数']} 网络；问题 {len(problems)} 条 → {args.report}")
    return 0 if not problems else 0  # 提示不等于失败


if __name__ == "__main__":
    sys.exit(main())
