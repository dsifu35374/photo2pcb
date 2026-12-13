const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
const out = [];
for (const c of list) {
  const ref = c.getState_Designator();
  const layer = c.getState_Layer();
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  const padInfo = (Array.isArray(pads) ? pads : []).slice(0, 4).map(p => ({
    n: p.getState_PadNumber?.() ?? p.getState_Number?.(),
    layer: p.getState_Layer?.(),
    net: p.getState_Net?.(),
    x: Math.round(p.getState_X?.()), y: Math.round(p.getState_Y?.())
  }));
  out.push({ ref, compLayer: layer, padCount: Array.isArray(pads)?pads.length:-1, pads: padInfo });
}
// 覆铜状态
const pours = await eda.pcb_PrimitivePour.getAll();
const parr = Array.isArray(pours) ? pours : [];
const pourInfo = parr.map(p => ({ layer: p.getState_Layer(), net: p.getState_Net(), name: p.getState_PourName?.(), silos: p.getState_PreserveSilos?.(), priority: p.getState_PourPriority?.(), width: p.getState_LineWidth?.() }));
return { comps: out, pours: pourInfo };
