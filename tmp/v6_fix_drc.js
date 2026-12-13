const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const out = [];
for (const c of (Array.isArray(comps) ? comps : [])) {
  const ref = c.getState_Designator();
  let newX = null;
  if (ref === 'J1') newX = 2350;   // 从2200内移，离左板框2000达350mil
  if (newX) {
    await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { x: newX });
    const r = await eda.pcb_PrimitiveComponent.get(c.getState_PrimitiveId());
    out.push({ ref, x: Math.round(r.getState_X()) });
  }
}
// 重建覆铜
try {
  const pours = await eda.pcb_PrimitivePour.getAll();
  for (const p of (Array.isArray(pours) ? pours : [])) await p.rebuildCopperRegion?.();
} catch(e) {}
// 重跑 DRC
const drc = await eda.pcb_Drc.check(true, false, true);
return { moved: out, drcCategories: Array.isArray(drc) ? drc.length : drc, drcSample: JSON.stringify(drc).slice(0, 800) };
