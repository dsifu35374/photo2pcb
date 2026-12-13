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
    """真实视觉大模型识别器（OpenAI 兼容协议，五家厂商通用）。

    为什么要自建薄客户端而不是用各家 SDK：
      - 比赛要求同一作品横跨 ≥5 家厂商实测，SDK 依赖会打架；
      - DeepSeek / 通义千问 / 智谱 GLM / MiniMax / Kimi 都提供 OpenAI 兼容端点，
        同一段代码换 base_url + model 就能跑，横评天然公平。

    用法：
      provider = VLProvider(model="qwen-vl-max",
                            base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
                            api_key=os.environ["DASHSCOPE_API_KEY"])
      parts = provider.read_parts(Path("photos/555/front.jpg"), Path("photos/555/back.jpg"))
    """

    name = "vl"

    PROMPT = (
        "你是电路板逆向工程助手。请只输出一个 JSON 数组，不要任何解释文字。"
        "数组每项代表一个元件："
        '{"ref":"位号(如R1)","value":"型号或参数(如NE555/10k/100nF)","package":"封装(如0603/SOP-8)",'
        '"lcsc":"立创C号(不知道就留空)","bbox":[x,y,w,h],"confidence":0-1,'
        '"evidence":"依据(丝印文字/芯片刻字/封装特征)"}。'
        "看不清的字段留空，不要编造；位号以丝印为准，丝印缺失时按封装与位置给临时位号如 U?1。"
    )

    def __init__(self, model: str, base_url: str, api_key: str | None = None,
                 timeout: int = 120):
        self.model = model
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout

    def _encode(self, path: Path) -> str:
        import base64
        mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
        return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode()}"

    def _request(self, payload: dict) -> dict:
        import urllib.request
        req = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json",
                     "Authorization": f"Bearer {self.api_key or ''}"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    @staticmethod
    def _extract_json(text: str) -> list[dict]:
        import re
        fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
        body = fence.group(1) if fence else text
        start, end = body.find("["), body.rfind("]")
        if start < 0 or end < 0:
            raise ValueError(f"模型未返回 JSON 数组：{text[:200]}")
        return json.loads(body[start:end + 1])

    def read_parts(self, front: Path | None = None, back: Path | None = None) -> list[Part]:
        if not self.api_key:
            raise RuntimeError("未配置该厂商 API Key，无法调用视觉模型")
        content: list[dict] = [{"type": "text", "text": self.PROMPT}]
        for tag, p in (("正面", front), ("反面", back)):
            if p and Path(p).exists():
                content.append({"type": "text", "text": f"以下为电路板{tag}照片："})
                content.append({"type": "image_url", "image_url": {"url": self._encode(Path(p))}})
        resp = self._request({
            "model": self.model,
            "messages": [{"role": "user", "content": content}],
            "temperature": 0,
        })
        text = resp["choices"][0]["message"]["content"]
        rows = self._extract_json(text)
        return [
            Part(
                ref=r.get("ref", ""),
                value=r.get("value", ""),
                package=r.get("package", ""),
                lcsc=r.get("lcsc", ""),
                bbox=list(r.get("bbox") or []),
                confidence=float(r.get("confidence", 0.5)),
                evidence=r.get("evidence", ""),
            )
            for r in rows
        ]


# ---------------------------------------------------------------- 五家厂商注册表

VENDORS: dict[str, dict] = {
    "deepseek": {"base_url": "https://api.deepseek.com/v1", "model": "deepseek-vl2",
                 "env": "DEEPSEEK_API_KEY", "note": "以厂商当期多模态型号为准"},
    "qwen": {"base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
             "model": "qwen-vl-max", "env": "DASHSCOPE_API_KEY", "note": "通义千问视觉版"},
    "glm": {"base_url": "https://open.bigmodel.cn/api/paas/v4", "model": "glm-4v-plus",
            "env": "ZHIPU_API_KEY", "note": "智谱 GLM 视觉版"},
    "minimax": {"base_url": "https://api.minimaxi.com/v1", "model": "MiniMax-VL-01",
                "env": "MINIMAX_API_KEY", "note": "官方称其电路设计能力强"},
    "kimi": {"base_url": "https://api.moonshot.cn/v1", "model": "moonshot-v1-8k-vision-preview",
             "env": "MOONSHOT_API_KEY", "note": "Kimi 视觉预览版"},
}


def provider_for(vendor: str, model: str | None = None, api_key: str | None = None) -> "VLProvider":
    """按厂商名创建识别器；key 未显式传入时读环境变量。"""
    import os
    cfg = VENDORS.get(vendor)
    if not cfg:
        raise SystemExit(f"未知厂商：{vendor}（可选：{', '.join(VENDORS)}）")
    return VLProvider(model=model or cfg["model"], base_url=cfg["base_url"],
                      api_key=api_key or os.environ.get(cfg["env"]))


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
