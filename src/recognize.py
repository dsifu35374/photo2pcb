"""元件识别层（可插拔 Provider 架构）

真实实现要调视觉大模型（Qwen-VL / GPT-4o / Gemini / GLM-4V ...），
但在没有 API Key、没有网络、或者只是跑测试的时候，我们不能让整条管线停摆。

所以这里定义统一的 Provider 接口：
  - MockProvider：读本地 JSON，模拟大模型返回结果（默认，零依赖、可离线跑）
  - VLProvider：真实视觉大模型调用（待实现，接入时只需实现 read_parts）

好处：上层的置信度模型、测量工单、报告生成完全不关心"零件是谁认出来的"，
换模型只改一个类，多厂商横评也因此变得容易。
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol


# ---------------------------------------------------------------- 数据结构

@dataclass
class Part:
    """一个被识别出来的元件。"""
    ref: str                 # 位号，如 R1 / U2
    value: str = ""          # 型号或参数，如 NE555P / 10k
    package: str = ""        # 封装，如 DIP-8 / 0603
    lcsc: str = ""           # 立创商城 C 号
    bbox: list[float] = field(default_factory=list)  # 照片中的位置 [x, y, w, h]
    confidence: float = 0.5
    evidence: str = ""       # 证据：丝印文字 / 芯片刻字 / 手册匹配

    def to_dict(self) -> dict:
        return {
            "ref": self.ref,
            "value": self.value,
            "package": self.package,
            "lcsc": self.lcsc,
            "bbox": self.bbox,
            "confidence": round(self.confidence, 3),
            "evidence": self.evidence,
        }


class VisionProvider(Protocol):
    """所有识别器的统一接口。"""

    name: str

    def read_parts(self, front: Path | None, back: Path | None) -> list[Part]:
        ...


# ---------------------------------------------------------------- 校验

def validate_parts(parts: list[Part]) -> list[str]:
    """识别结果的基本体检，返回问题清单（不抛异常，交给上层决定是否继续）。"""
    problems: list[str] = []
    seen: set[str] = set()
    for p in parts:
        if not p.ref:
            problems.append("存在没有位号的元件")
            continue
        if p.ref in seen:
            problems.append(f"位号重复：{p.ref}")
        seen.add(p.ref)
        if not (0.0 <= p.confidence <= 1.0):
            problems.append(f"{p.ref} 置信度越界：{p.confidence}")
        if p.bbox and len(p.bbox) != 4:
            problems.append(f"{p.ref} 位置框应为 4 个数：{p.bbox}")
        if p.bbox and any(v < 0 for v in p.bbox):
            problems.append(f"{p.ref} 位置框含负数")
        if not p.value and not p.lcsc:
            problems.append(f"{p.ref} 既无型号也无 C 号，无法采购")
    return problems


def merge_duplicates(parts: list[Part]) -> list[Part]:
    """同一块板的正反面可能重复认出同一个元件，按位号合并、置信度取高。"""
    merged: dict[str, Part] = {}
    for p in parts:
        old = merged.get(p.ref)
        if old is None:
            merged[p.ref] = p
            continue
        if p.confidence > old.confidence:
            p.evidence = "；".join(filter(None, [p.evidence, old.evidence]))
            merged[p.ref] = p
        else:
            old.evidence = "；".join(filter(None, [old.evidence, p.evidence]))
    return [merged[k] for k in sorted(merged)]


# ---------------------------------------------------------------- Provider 实现

class MockProvider:
    """离线识别器：读本地 JSON，模拟视觉大模型输出。

    用途：单元测试、演示视频的"离线跑通"、以及在没有 API Key 时验证管线。
    """

    name = "mock"

    def __init__(self, fixture: str | Path):
        self.fixture = Path(fixture)

    def read_parts(self, front: Path | None = None, back: Path | None = None) -> list[Part]:
        data = json.loads(self.fixture.read_text(encoding="utf-8"))
        rows = data.get("parts", data if isinstance(data, list) else [])
        return [
            Part(
                ref=r["ref"],
                value=r.get("value", ""),
                package=r.get("package", ""),
                lcsc=r.get("lcsc", ""),
                bbox=list(r.get("bbox", [])),
                confidence=float(r.get("confidence", 0.5)),
                evidence=r.get("evidence", ""),
            )
            for r in rows
        ]


class VLProvider:
    """真实视觉大模型识别器（待实现）。

    实现要点（接入时按这个顺序做）：
      1. 读照片 → base64 编码 → 按厂商 SDK 发多图请求；
      2. 提示词要求模型只输出 JSON 数组，每项含 ref/value/package/bbox/confidence/evidence；
      3. 用 validate_parts 体检，不合格的让模型重试一次；
      4. 交叉校验：同一元件在正反面都出现时，位号必须一致，否则降置信度。
    """

    name = "vl"

    def __init__(self, model: str, api_key: str | None = None):
        self.model = model
        self.api_key = api_key

    def read_parts(self, front: Path | None = None, back: Path | None = None) -> list[Part]:
        raise NotImplementedError(
            "视觉大模型接入尚未实现。当前可用 MockProvider 跑通全流程；"
            "接入时只需实现本方法，其余模块无需改动。"
        )


# ---------------------------------------------------------------- CLI

def get_provider(kind: str, fixture: str | None = None) -> VisionProvider:
    if kind == "mock":
        if not fixture:
            raise SystemExit("使用 mock 识别器时必须用 --fixture 指定 JSON")
        return MockProvider(fixture)
    if kind == "vl":
        raise SystemExit("视觉大模型识别器尚未接入，请先用 --provider mock 跑通流程")
    raise SystemExit(f"未知识别器：{kind}")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="识别电路板照片中的元件")
    ap.add_argument("--provider", default="mock", choices=["mock", "vl"])
    ap.add_argument("--fixture", help="mock 模式的输入 JSON")
    ap.add_argument("--front", help="正面照片路径")
    ap.add_argument("--back", help="背面照片路径")
    ap.add_argument("--out", help="输出元件清单 JSON")
    args = ap.parse_args(argv)

    provider = get_provider(args.provider, args.fixture)
    parts = merge_duplicates(
        provider.read_parts(Path(args.front) if args.front else None,
                            Path(args.back) if args.back else None)
    )
    problems = validate_parts(parts)

    payload = {"provider": provider.name, "parts": [p.to_dict() for p in parts], "problems": problems}
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
        print(f"识别到 {len(parts)} 个元件，问题 {len(problems)} 条 → {args.out}")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
