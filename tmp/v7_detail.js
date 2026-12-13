// 过孔到最近焊盘的精确距离
const vias = await eda.pcb_PrimitiveVia.getAll();
const v = Array.isArray(vias) ? vias[0] : null;
const vx = v?.getState_X?.(), vy = v?.getState_Y?.();
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const all = [];
for (const c of (Array.isArray(comps) ? comps : [])) {
  const ref = c.getState_Designator();
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps) ? ps : [])) {
    const px = p.getState_X?.(), py = p.getState_Y?.();
    if (px != null && py != null && vx != null) {
      all.push({ ref: ref + '-' + (p.getState_PadNumber?.()||'?'), dist: Math.round(Math.hypot(px-vx, py-vy)) });
    }
  }
}
all.sort((a,b)=>a.dist-b.dist);
// 飞线、DRC、在线数
const rats = await eda.pcb_Document.getRatlines();
const lines = await eda.pcb_PrimitiveLine.getAll();
const drc = await eda.pcb_Drc.check(true, false, true);
return {
  via: { x: Math.round(vx), y: Math.round(vy), diameter: v?.getState_Diameter?.() },
  nearest5: all.slice(0,5),
  ratlines: rats?.total ?? -1,
  trackCount: Array.isArray(lines) ? lines.length : -1,
  drcCategories: Array.isArray(drc) ? drc.length : drc
};
