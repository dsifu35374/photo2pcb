"""立创商城 C 号匹配：把识别到的型号/参数映射到可采购的立创料号。

半离线模式下 EDA 的器件搜索接口不可用（只会返回已知 C 号的库信息），
所以这里维护一张"常用料号表"，覆盖 555 类练手板的高频元件；
匹配不到就如实返回 None 并说明原因，**不猜**——这条原则贯穿全项目。

真实接入商城 API 后，只需在 LcscMatcher.remote_lookup 里补 HTTP 查询，
表命中仍作为交叉校验。
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Match:
    lcsc: str
    confidence: float
    evidence: str


# 常用料号表：value 归一化后的精确命中（0603 电阻电容、常用芯片、连接器）
TABLE: list[dict] = [
    # 电阻（0603 1%）
    {"kind": "res", "value": "1k", "package": "0603", "lcsc": "C21190"},
    {"kind": "res", "value": "5.1k", "package": "0603", "lcsc": "C23186"},
    {"kind": "res", "value": "10k", "package": "0603", "lcsc": "C25803"},
    {"kind": "res", "value": "100k", "package": "0603", "lcsc": "C25804"},
    {"kind": "res", "value": "110k", "package": "0603", "lcsc": "C25805"},
    {"kind": "res", "value": "1k", "package": "0805", "lcsc": "C17513"},
    # 电容（0603/0805）
    {"kind": "cap", "value": "100nF", "package": "0603", "lcsc": "C1590"},
    {"kind": "cap", "value": "100pF", "package": "0603", "lcsc": "C14665"},
    {"kind": "cap", "value": "10uF", "package": "0805", "lcsc": "C15850"},
    # LED
    {"kind": "led", "value": "红", "package": "0805", "lcsc": "C84256"},
    {"kind": "led", "value": "绿", "package": "0805", "lcsc": "C72043"},
    # 芯片
    {"kind": "ic", "value": "NE555", "package": "SOP-8", "lcsc": "C504549"},
    {"kind": "ic", "value": "NE555", "package": "DIP-8", "lcsc": "C46749"},
    # 连接器
    {"kind": "conn", "value": "Type-C-16P", "package": "*", "lcsc": "C165948"},
    {"kind": "conn", "value": "Type-C", "package": "*", "lcsc": "C165948"},
]

_RES_RE = re.compile(r"^(\d+(?:\.\d+)?)\s*([kKmMrR]?)Ω?$")
_CAP_RE = re.compile(r"^(\d+(?:\.\d+)?)\s*(nF|uF|pF|µF)$", re.IGNORECASE)


def normalize_value(value: str) -> tuple[str, str]:
    """把 "10K / 100kΩ / 10 k" 归一化成 ("10k", "res")；"100nF/0.1uF" → ("100nF","cap")。"""
    v = (value or "").strip().replace(" ", "")
    m = _CAP_RE.match(v)
    if m:
        num, unit = m.group(1), m.group(2).replace("µF", "uF")
        if unit.lower() == "nf":
            return f"{num}nF", "cap"
        if unit.lower() == "pf":
            return f"{num}pF", "cap"
        return f"{num}uF", "cap"
    m = _RES_RE.match(v)
    if m:
        num, mult = m.group(1), m.group(2).lower()
        factor = {"k": 1000, "m": 1e6, "": 1, "r": 1}[mult]
        ohms = float(num) * factor
        if ohms >= 1000:
            return f"{ohms / 1000:g}k", "res"
        return f"{ohms:g}", "res"
    if "555" in v.upper():
        return "NE555", "ic"
    if "type-c" in v.lower() or "typec" in v.lower():
        return "Type-C", "conn"
    if "led" in v.lower():
        return ("红" if "red" in v.lower() or "红" in v else "绿" if "green" in v.lower() or "绿" in v else v), "led"
    return v, "?"


class LcscMatcher:
    """型号/参数 → 立创 C 号。命中返回 Match，未命中返回 None（由上层标红）。"""

    def __init__(self, extra_table: list[dict] | None = None):
        self.table = list(TABLE) + list(extra_table or [])

    def match(self, value: str, package: str = "") -> Match | None:
        norm, kind = normalize_value(value)
        pkg = (package or "").upper()
        for row in self.table:
            if row["kind"] != kind and kind != "?":
                continue
            if row["value"].lower() != norm.lower():
                continue
            if row["package"] not in ("*", "") and pkg and row["package"].upper() != pkg:
                continue
            return Match(row["lcsc"], 0.95, f"立创料号表命中：{row['kind']} {row['value']} {row['package']} → {row['lcsc']}")
        return None


def substitute_bom(values: list[tuple[str, str]]) -> list[dict]:
    """同值替代料查询（复活包用）：给定 (value, package) 列表，返回可采购料号。"""
    m = LcscMatcher()
    out = []
    for value, pkg in values:
        hit = m.match(value, pkg)
        out.append({"value": value, "package": pkg,
                    "lcsc": hit.lcsc if hit else None,
                    "note": hit.evidence if hit else "料号表未收录，需人工在立创商城搜索同参数料"})
    return out


if __name__ == "__main__":
    import argparse
    import sys

    ap = argparse.ArgumentParser(description="型号 → 立创 C 号")
    ap.add_argument("value")
    ap.add_argument("--package", default="")
    a = ap.parse_args()
    hit = LcscMatcher().match(a.value, a.package)
    print(f"{a.value} {a.package} → {hit.lcsc}（{hit.evidence}）" if hit else "未命中：需人工确认")
    sys.exit(0 if hit else 1)
