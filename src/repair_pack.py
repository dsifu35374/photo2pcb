"""维修复活包（第⑤条标准）：输入故障症状 → 坏件定位 → 替代料 BOM → 打样工程 → 中文手册。

定位是"规则型初筛"，不是诊断保证：
  - 症状关键词 → 受影响网络（VCC/GND/输出/定时…）
  - 受影响网络上的元件按"失效概率"排序（连接器 > 电解/大容量电容 > LED > 有源器件 > 阻容）
  - 每条结论都写明依据与验证方法；不确定就写"需实测确认"，绝不装作知道
  - 替代料查立创料号表；打样直接用已有 genplan（同一块板重新生产）
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lcsc import substitute_bom  # noqa: E402

SYMPTOM_RULES = [
    {"name": "整机不通电", "keywords": ["不亮", "没电", "不通电", "插上没反应", "无反应", "死机"],
     "nets": ["VCC", "GND"], "hint": "先确认供电链路：接口→保险/电感→稳压→主芯片电源脚"},
    {"name": "输出异常", "keywords": ["不闪", "不亮灯", "闪", "输出", "没输出", "常亮", "常灭"],
     "nets": ["NET_OUT", "NET_RC2", "LED_K", "PWR_LED"], "hint": "先确认输出级与定时网络，再查驱动管/LED 限流"},
    {"name": "间歇/接触不良", "keywords": ["时好时坏", "接触", "动一下", "松", "抖"],
     "nets": ["VCC", "GND", "CC1", "CC2"], "hint": "重点查连接器焊点与 CC 下拉电阻"},
    {"name": "发热", "keywords": ["发热", "烫", "烧", "冒烟", "异味"],
     "nets": ["VCC", "GND"], "hint": "断电！先查输入极性/VBUS 对地短路，再查稳压与去耦电容"},
]

# 失效概率排序：连接器/机械件最易坏，无源小件最不易
WEAR_RANK = {"conn": 6, "cap_elec": 5, "diode": 4, "led": 3, "ic": 2, "res": 1, "cap": 1}


def classify(part: dict) -> str:
    text = f"{part.get('value', '')} {part.get('package', '')}".lower()
    if "type-c" in text or "usb" in text or "conn" in text:
        return "conn"
    if "555" in text or "ic" in text or "sop" in text or "dip" in text:
        return "ic"
    if "led" in text or part.get("value") in ("红", "绿"):
        return "led"
    if "uf" in text and ("10" in text or "22" in text or "47" in text):
        return "cap_elec"
    if "nf" in text or "pf" in text or part.get("package") in ("0603", "0805"):
        return "cap" if "f" in text.lower() else "res"
    return "res"


def parse_nets(plan: dict) -> dict[str, list[str]]:
    """genplan 的 nets：net -> [[ref,pin],...] → net -> {ref}. """
    out: dict[str, set[str]] = {}
    for net, pins in plan.get("nets", {}).items():
        for ref, _pin in pins:
            out.setdefault(net, set()).add(ref)
    return {k: sorted(v) for k, v in out.items()}


def diagnose(plan: dict, symptom: str) -> dict:
    """症状 → 受影响网络 + 候选坏件（按失效概率与网络关联度排序）。"""
    text = symptom or ""
    matched = [r for r in SYMPTOM_RULES if any(k in text for k in r["keywords"])]
    if not matched:
        matched = [SYMPTOM_RULES[0]]  # 描述不清时按"整机不通电"走通用供电链路
    nets = sorted({n for r in matched for n in r["nets"]})
    comps = {c["ref"]: c for c in plan.get("components", [])}
    net_members = parse_nets(plan)

    suspects = []
    for net in nets:
        for ref in net_members.get(net, []):
            if ref not in comps or any(s["ref"] == ref for s in suspects):
                continue
            kind = classify(comps[ref])
            suspects.append({
                "ref": ref,
                "value": comps[ref].get("value", ""),
                "lcsc": comps[ref].get("lcsc", ""),
                "kind": kind,
                "score": WEAR_RANK.get(kind, 1),
                "on_nets": [n for n in nets if ref in net_members.get(n, [])],
            })
    suspects.sort(key=lambda s: (-s["score"], s["ref"]))
    return {
        "症状": symptom,
        "命中规则": [r["name"] for r in matched],
        "排查提示": [r["hint"] for r in matched],
        "受影响网络": nets,
        "候选坏件": suspects,
        "_免责": "规则型初筛，不替代实测；每个候选都必须用万用表/替换法确认",
    }


def render_manual(diag: dict, plan: dict, title: str = "维修复活手册") -> str:
    suspects = diag["候选坏件"][:6]
    subs = substitute_bom([(s["value"], "") for s in suspects])
    lines = [
        f"# {title}", "",
        f"**症状**：{diag['症状'] or '（未填写）'}", "",
        f"**命中场景**：{'、'.join(diag['命中规则'])}", "",
        "> 定位口径：先按症状锁定受影响网络，再按失效概率排序候选件。",
        "> 这是初筛，不是诊断结论——每一项都要按下面的步骤实测确认。", "",
        "## 一、先做这三件事（不动烙铁）", "",
        "1. 断电、放电；目视检查：接口焊点开裂、电容鼓包、器件烧痕、板面进水腐蚀。",
        "2. 万用表蜂鸣档测 **VCC 与 GND 是否短路**：短路先查输入保护与去耦电容，不要直接换芯片。",
        "3. 上电测 **VCC 电压**：无电压 → 查接口/保险/稳压；有电压但整机不动 → 查主芯片供电脚与复位。", "",
        "## 二、候选坏件（按失效概率排序）", "",
        "| 顺序 | 位号 | 型号/参数 | 立创号 | 所在网络 | 检查方法 |",
        "|------|------|-----------|--------|----------|----------|",
    ]
    for i, s in enumerate(suspects, start=1):
        method = {"conn": "晃动接口看电压是否跳变；补焊/换座",
                  "cap_elec": "测容值与 ESR；鼓包直接换",
                  "led": "二极管档正反向测；不亮先查限流电阻",
                  "ic": "测供电脚电压、输出脚波形；确认外围正常再换",
                  "res": "断电测阻值是否漂移/开路"}.get(s["kind"], "断电测通断")
        lines.append(f"| {i} | {s['ref']} | {s['value']} | {s['lcsc'] or '待确认'} | "
                     f"{'/'.join(s['on_nets'])} | {method} |")
    lines += ["", "## 三、替代料 BOM（立创商城可直采）", "",
              "| 位号 | 原参数 | 替代料号 | 说明 |", "|------|--------|----------|------|"]
    for s, sub in zip(suspects, subs):
        lines.append(f"| {s['ref']} | {s['value']} | {sub['lcsc'] or '—'} | {sub['note']} |")
    lines += [
        "", "## 四、复活后复验（对应 G1）", "",
        "- 换件后重新跑本工具的 DRC 与连通自检，确认改动没有破坏其它网络；",
        "- 若要做新板：直接用本工程的生成计划重新打样（同一份 genplan，元件已带 C 号）；",
        "- 把实测结论回填进重建报告的证据链（`实测` 是最高级证据）。",
        "", "---", "",
        f"> {diag['_免责']}",
    ]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="维修复活包：症状 → 坏件定位 → 替代料 → 手册")
    ap.add_argument("--plan", required=True, help="genplan.json（含 components/nets）")
    ap.add_argument("--symptom", required=True, help="故障症状描述，如：插上电源不亮")
    ap.add_argument("--out", default="work/复活手册.md")
    args = ap.parse_args(argv)

    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    diag = diagnose(plan, args.symptom)
    manual = render_manual(diag, plan)
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(manual, encoding="utf-8")
    print(f"命中场景：{'、'.join(diag['命中规则'])}；候选坏件 {len(diag['候选坏件'])} 个 → {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
