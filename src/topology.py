"""拓扑推理：照片证据 × 芯片典型电路先验，交叉验证出"带证据的候选网表"。

这是第①-③条标准的连接点：
  - 照片看得见的铜箔/走线 → photo 证据（弱，0.55）
  - 芯片手册引脚定义、典型应用电路 → datasheet 证据（强，0.75）
  - 两者指向同一条线 → ≥0.80 绿档，自动进工程
  - 只有其一 → 黄档（建议确认）或红档（挂起待测）
  - **没有任何证据的推断一律拦下**（red），绝不写入工程——从机制上杜绝大模型臆造

与国外同类工具的区别：同类只在图上画 UNKNOWN，我们把每条线变成
"可核对的一句人话 + 一张待测清单"（见 measure_planner）。
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from confidence import Board, Connection, Evidence
from recognize import Part

# 常用芯片引脚定义（手册证据的来源）
PINOUTS: dict[str, dict[str, str]] = {
    "NE555": {"1": "GND", "2": "TRIG", "3": "OUT", "4": "RESET", "5": "CV",
              "6": "THR", "7": "DIS", "8": "VCC"},
    "LM358": {"1": "OUT1", "2": "IN1-", "3": "IN1+", "4": "GND",
              "5": "IN2+", "6": "IN2-", "7": "OUT2", "8": "VCC"},
    "LM7805": {"1": "IN", "2": "GND", "3": "OUT"},
}


def _pin(ref: str, num: str) -> str:
    return f"{ref}-{num}"


def _split_pin(pin: str) -> tuple[str, str]:
    ref, _, num = pin.rpartition("-")
    return ref, num


def _center(part: Part) -> tuple[float, float] | None:
    if part.bbox and len(part.bbox) == 4:
        x, y, w, h = part.bbox
        return (x + w / 2, y + h / 2)
    return None


def _distance(a: Part, b: Part) -> float:
    ca, cb = _center(a), _center(b)
    if ca is None or cb is None:
        return float("inf")
    return math.hypot(ca[0] - cb[0], ca[1] - cb[1])


@dataclass
class InferenceNote:
    rule: str
    detail: str


class TopologyInferer:
    """输入识别结果 + 可选照片观察，输出带证据链的 Board。"""

    def __init__(self, parts: list[Part], photo_links: list[dict] | None = None,
                 hints: list[str] | None = None):
        self.parts = parts
        self.by_ref = {p.ref: p for p in parts}
        self.photo_links = photo_links or []
        self.hints = hints or []
        self.notes: list[InferenceNote] = []

    # ------------------------------------------------ 先验规则

    def _chip_family(self, part: Part) -> str | None:
        text = f"{part.value} {part.package}".upper()
        for name in PINOUTS:
            if name in text:
                return name
        return None

    def _rule_chip_power(self, out: list[Connection]) -> None:
        """芯片电源/地：手册引脚定义 → datasheet 证据。"""
        for part in self.parts:
            fam = self._chip_family(part)
            if not fam:
                continue
            pins = PINOUTS[fam]
            vcc = [n for n, f in pins.items() if f in ("VCC", "IN")]
            gnd = [n for n, f in pins.items() if f == "GND"]
            # 同一芯片的电源脚互连（VCC 网络内部短接）
            if len(vcc) >= 2:
                for i in range(1, len(vcc)):
                    out.append(Connection(_pin(part.ref, vcc[0]), _pin(part.ref, vcc[i]), net="VCC",
                                          evidence=[Evidence("datasheet", f"{fam} pin{vcc[0]}/pin{vcc[i]} 均为 VCC",
                                                             "手册引脚定义")]))
            for n in gnd:
                self.notes.append(InferenceNote("chip_power", f"{part.ref} pin{n} 定义为 GND（作为 GND 锚点）"))
            self.notes.append(InferenceNote("chip_power", f"{part.ref}（{fam}）识别到电源脚 {vcc}、地脚 {gnd}"))

    def _gnd_anchor(self) -> str | None:
        for part in self.parts:
            fam = self._chip_family(part)
            if fam:
                for n, f in PINOUTS[fam].items():
                    if f == "GND":
                        return _pin(part.ref, n)
        return None

    def _vcc_anchor(self) -> str | None:
        for part in self.parts:
            fam = self._chip_family(part)
            if fam:
                for n, f in PINOUTS[fam].items():
                    if f in ("VCC", "IN"):
                        return _pin(part.ref, n)
        for part in self.parts:  # 退而求其次：连接器的 VBUS/电源脚
            if part.package and "type-c" in (part.value + part.package).lower():
                return _pin(part.ref, "A4B9")
        return None

    def _rule_decoupling(self, out: list[Connection], exclude_refs: set[str] | None = None) -> None:
        """去耦电容：离芯片最近的电容接 VCC-GND（手册典型应用 + 位置推断）。

        exclude_refs：已被定时/功能规则占用的电容不再参与去耦判定，
        否则同一颗电容会被两条规则拉进两个网络，触发假冲突。
        """
        ic = next((p for p in self.parts if self._chip_family(p)), None)
        if not ic:
            return
        caps = [p for p in self.parts if p.ref.startswith("C") and p.ref not in (exclude_refs or set())]
        if not caps:
            return
        cap = min(caps, key=lambda c: _distance(c, ic))
        vcc, gnd = self._vcc_anchor(), self._gnd_anchor()
        if vcc and gnd:
            ev = [Evidence("datasheet", "数字/模拟芯片 VCC 就近去耦", "典型应用电路"),
                  Evidence("inferred", f"{cap.ref} 为距 {ic.ref} 最近的电容", "位置推断")]
            out.append(Connection(_pin(cap.ref, "1"), vcc, net="VCC", evidence=list(ev)))
            out.append(Connection(_pin(cap.ref, "2"), gnd, net="GND", evidence=list(ev)))
            self.notes.append(InferenceNote("decoupling", f"{cap.ref} 判定为 {ic.ref} 的 VCC 去耦电容"))

    def _rule_555_timing(self, out: list[Connection]) -> None:
        """NE555 定时/驱动网络：**只给候选，不定结论**。

        555 的接法有多个合法变体（标准无稳态 / DIS-电阻-OUT 闪烁器 / 单稳态…），
        先验硬套必错。这里按"可能角色"给出带 tentative net 的候选边，
        全部标 inferred（0.35 → 红档），交给照片证据与测量工单去剪枝。
        数据手册确认的只有：pin8/pin4 = VCC、pin1 = GND、pin2/pin6 常短接。
        """
        ic = next((p for p in self.parts if self._chip_family(p) == "NE555"), None)
        if not ic:
            return
        rs = [p for p in self.parts if p.ref.startswith("R")]
        cs = [p for p in self.parts if p.ref.startswith("C")]
        cand = lambda a, b, net, why: Connection(a, b, net=net,
                                                 evidence=[Evidence("inferred", why, "候选接法，待确认")])
        # 定时三脚：DIS(7) / TRIG(2) / THR(6)
        out.append(cand(_pin(ic.ref, "2"), _pin(ic.ref, "6"), "NET_RC",
                        "NE555 非稳态时 TRIG(2) 与 THR(6) 常短接"))
        for r in rs:
            for pin in ("1", "2"):
                out.append(cand(_pin(ic.ref, "7"), _pin(r.ref, pin), "NET_DIS", f"DIS 可能接 {r.ref}.{pin}"))
                out.append(cand(_pin(ic.ref, "8"), _pin(r.ref, pin), "VCC", f"{r.ref}.{pin} 可能接 VCC"))
                out.append(cand(_pin(ic.ref, "3"), _pin(r.ref, pin), "NET_OUT", f"OUT 可能接 {r.ref}.{pin}"))
                out.append(cand(_pin(ic.ref, "6"), _pin(r.ref, pin), "NET_RC", f"THR 可能接 {r.ref}.{pin}"))
        for c in cs:
            out.append(cand(_pin(c.ref, "1"), _pin(ic.ref, "6"), "NET_RC", f"{c.ref}.1 可能为定时电容"))
            out.append(cand(_pin(c.ref, "1"), _pin(ic.ref, "8"), "VCC", f"{c.ref}.1 可能为去耦电容"))
            out.append(cand(_pin(c.ref, "1"), _pin(ic.ref, "5"), "CV", f"{c.ref}.1 可能为 CV 滤波电容"))
            out.append(cand(_pin(c.ref, "2"), _pin(ic.ref, "1"), "GND", f"{c.ref}.2 可能接地"))
        leds = [p for p in self.parts if "LED" in p.value.upper()]
        for led in leds:
            out.append(cand(_pin(led.ref, "1"), _pin(ic.ref, "3"), "NET_OUT", "LED 可能由 OUT 驱动"))
            out.append(cand(_pin(led.ref, "1"), _pin(ic.ref, "8"), "VCC", "LED 可能直接接 VCC"))
            out.append(cand(_pin(led.ref, "2"), _pin(ic.ref, "1"), "GND", "LED 阴极可能接地"))
            for r in rs:
                out.append(cand(_pin(led.ref, "1"), _pin(r.ref, "2"), None, f"LED 可能串 {r.ref}"))
        self.notes.append(InferenceNote("ne555_candidates",
                                        f"按 {len(rs)} 只电阻 + {len(cs)} 只电容 + {len(leds)} 只 LED 生成候选边，"
                                        "由照片证据与测量工单剪枝（不硬套某一种接法）"))

    def _rule_led_series(self, out: list[Connection]) -> None:
        """LED + 限流电阻成对出现（功能推断，弱证据 → 需要照片或实测确认）。"""
        leds = [p for p in self.parts if "LED" in p.value.upper()]
        rs = [p for p in self.parts if p.ref.startswith("R")]
        for led in leds:
            if not rs:
                break
            r = min(rs, key=lambda x: _distance(x, led))
            out.append(Connection(_pin(r.ref, "2"), _pin(led.ref, "1"), net=None,
                                  evidence=[Evidence("inferred", f"{r.ref} 与 {led.ref} 相邻",
                                                     "LED 必串限流电阻")]))

    def _rule_typec_power(self, out: list[Connection]) -> None:
        """Type-C 电源/地：VBUS 引脚接 VCC、外壳与 GND 引脚接地（连接器引脚定义，手册证据）。

        VBUS/接地脚与芯片相距远，照片上看不到铜箔，只能靠手册引脚定义 + 实测确认，
        否则这几条线永远没有候选、量化召回会被它们卡住。
        """
        conn = next((p for p in self.parts if "type-c" in (p.value + p.package).lower()), None)
        if not conn:
            return
        vcc, gnd = self._vcc_anchor(), self._gnd_anchor()
        typec_pinout = {
            "VBUS": ["A4B9", "B4A9"],
            "GND": ["A1B12", "B1A12", "2", "3", "4"],
        }
        for pin in typec_pinout["VBUS"]:
            if vcc:
                out.append(Connection(_pin(conn.ref, pin), vcc, net="VCC",
                                      evidence=[Evidence("datasheet", f"Type-C 16P 引脚 {pin}=VBUS",
                                                         "连接器引脚定义")]))
        for pin in typec_pinout["GND"]:
            if gnd:
                out.append(Connection(_pin(conn.ref, pin), gnd, net="GND",
                                      evidence=[Evidence("datasheet", f"Type-C 16P 引脚 {pin}=GND/外壳",
                                                         "连接器引脚定义")]))
        self.notes.append(InferenceNote("typec_power",
                                        f"{conn.ref} 的 VBUS({typec_pinout['VBUS']}) 与接地脚按引脚定义接入电源/地"))

    def _rule_typec_cc(self, out: list[Connection]) -> None:
        """Type-C 受电端：CC1/CC2 各 5.1k 下拉到 GND（USB-C 规范）。"""
        conn = next((p for p in self.parts if "type-c" in (p.value + p.package).lower()), None)
        if not conn:
            return
        rs = [p for p in self.parts if p.ref.startswith("R") and "5.1" in p.value]
        if len(rs) < 2:
            return
        gnd = self._gnd_anchor()
        for i, cc in enumerate(("A5", "B5")):
            r = rs[i]
            out.append(Connection(_pin(conn.ref, cc), _pin(r.ref, "1"), net=f"CC{i + 1}",
                                  evidence=[Evidence("datasheet", "USB-C 受电端 Rd=5.1k", "USB Type-C 规范")]))
            if gnd:
                out.append(Connection(_pin(r.ref, "2"), gnd, net="GND",
                                      evidence=[Evidence("datasheet", "Rd 另一端接 GND", "USB Type-C 规范")]))
        self.notes.append(InferenceNote("typec_cc", "判定 2 只 5.1k 为 CC1/CC2 下拉电阻"))

    # ------------------------------------------------ 融合

    def infer(self) -> Board:
        raw: list[Connection] = []
        self._rule_chip_power(raw)
        self._rule_555_timing(raw)
        # 定时规则占用的电容不能再去充当去耦电容
        used_caps = {_split_pin(p)[0] for c in raw if c.net in ("NET_RC2", "NET_DIS", "CV")
                     for p in c.pair}
        self._rule_decoupling(raw, exclude_refs=used_caps)
        self._rule_led_series(raw)
        self._rule_typec_power(raw)
        self._rule_typec_cc(raw)

        # 照片证据：VLM 观察到的连通（必须带照片坐标）。
        # clarity=clear 表示铜箔连续可辨（0.85 → 直接绿档），否则按弱照片证据（0.55）。
        for link in self.photo_links:
            a, b = link.get("a"), link.get("b")
            if not a or not b:
                continue
            kind = "photo_trace" if link.get("clarity") == "clear" else "photo"
            raw.append(Connection(a, b, net=link.get("net"),
                                  evidence=[Evidence(kind, link.get("ref", ""),
                                                     link.get("detail", "照片可见连通"))]))

        # 文本补充（用户口头描述）
        for h in self.hints:
            for link in self._parse_hint(h):
                raw.append(Connection(link[0], link[1], net=None,
                                      evidence=[Evidence("inferred", "用户描述", h)]))

        merged = self._merge(raw)
        self._resolve_pin_conflicts(merged)
        board = Board(connections=merged, components=[p.to_dict() for p in self.parts])
        return board

    @staticmethod
    def _parse_hint(text: str) -> list[tuple[str, str]]:
        """从 "U2 第3脚和 C5 相连" 这类描述里抽出引脚对（宽松解析）。"""
        import re
        pairs = []
        m = re.findall(r"([A-Z]+\d+)\D*?(\d+)?.{0,6}?(?:和|与|跟|连).{0,6}?([A-Z]+\d+)", text)
        for a, an, b in m:
            if a != b:
                pairs.append((f"{a}-{an}" if an else a, b))
        return pairs

    @staticmethod
    def _merge(raw: list[Connection]) -> list[Connection]:
        """按证据优先级合并同一条引脚对：网络名取最强证据给出的那个。

        优先级：实测/人工确认 > 清晰照片 > 手册 > 弱照片 > 推断。
        推断（候选接法）只是建议，不能覆盖照片给出的网络名。
        """
        PRIORITY = {"measured": 5, "confirmed": 5, "photo_trace": 4, "datasheet": 3,
                    "photo": 2, "inferred": 1}
        bucket: dict[tuple[str, str], dict] = {}
        for c in raw:
            if c.a == c.b:
                continue
            prio = max((PRIORITY[e.kind] for e in c.evidence), default=0)
            rec = bucket.setdefault(c.pair, {"a": c.a, "b": c.b, "evidence": [], "nets": {}})
            for ev in c.evidence:
                if all((e.kind, e.ref) != (ev.kind, ev.ref) for e in rec["evidence"]):
                    rec["evidence"].append(ev)
            if c.net:
                rec["nets"][c.net] = max(rec["nets"].get(c.net, 0), prio)

        out: list[Connection] = []
        for rec in bucket.values():
            best_net, best_prio = None, -1
            for net, prio in rec["nets"].items():
                if prio > best_prio:
                    best_net, best_prio = net, prio
            conn = Connection(rec["a"], rec["b"], evidence=rec["evidence"], net=best_net)
            # 同一对引脚被同等强度的证据指向两个网络 → 冲突，作废待人工判断
            top = [n for n, p in rec["nets"].items() if p == best_prio and p >= 2]
            if len(top) > 1:
                conn.reason = f"证据冲突：同一引脚对同时指向 {sorted(top)}"
                conn.voided = True
            out.append(conn)
        return out

    @staticmethod
    def _resolve_pin_conflicts(conns: list[Connection]) -> None:
        """引脚级冲突：一个引脚被两条强证据拉进不同网络（物理上不可能）。"""
        pin_nets: dict[str, set[str]] = {}
        for c in conns:
            if not c.net or c.voided:
                continue
            # 仅采信强度 ≥ 弱照片 的证据给出的网络名，忽略推断候选
            strong = any(e.kind in ("measured", "confirmed", "photo_trace", "datasheet", "photo")
                         for e in c.evidence)
            if not strong:
                continue
            for p in c.pair:
                pin_nets.setdefault(p, set()).add(c.net)
        conflict_pins = {p: nets for p, nets in pin_nets.items() if len(nets) > 1}
        for c in conns:
            hit = [p for p in c.pair if p in conflict_pins and not c.voided and c.net in conflict_pins[p]]
            if hit and len(conflict_pins[hit[0]]) > 1:
                c.voided = True
                c.reason = f"引脚冲突：{hit[0]} 同时被指向 {sorted(conflict_pins[hit[0]])}，需人工/实测裁决"

    # ------------------------------------------------ 报告

    def inference_report(self) -> str:
        lines = ["# 拓扑推理说明", "", "## 触发的先验规则", ""]
        if not self.notes:
            lines.append("- （无）")
        for n in self.notes:
            lines.append(f"- **{n.rule}**：{n.detail}")
        if self.photo_links:
            lines += ["", "## 照片证据", ""]
            for link in self.photo_links:
                lines.append(f"- {link.get('a')} ↔ {link.get('b')}：`{link.get('ref', '')}`")
        lines += ["", "> 只有照片/手册/实测证据的连线才会进入工程；纯推断一律挂起。",
                  "> 无证据或证据冲突的连线会进入测量工单（measure_planner）。"]
        return "\n".join(lines)


def infer_board(parts: list[Part], photo_links: list[dict] | None = None,
                hints: list[str] | None = None) -> tuple[Board, TopologyInferer]:
    inf = TopologyInferer(parts, photo_links, hints)
    return inf.infer(), inf
