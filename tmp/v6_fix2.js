const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const arr = ids || [];
let moved = null;
for (const id of arr) {
  const c = await eda.pcb_PrimitiveComponent.get(id);
  if (c && c.getState_Designator?.() === 'J1') {
    await eda.pcb_PrimitiveComponent.modify(id, { x: 2350 });
    const r = await eda.pcb_PrimitiveComponent.get(id);
    moved = { x: Math.round(r.getState_X()), y: Math.round(r.getState_Y()) };
  }
}
// 重跑 DRC
let drc = 'err';
try {
  const d = await eda.pcb_Drc.check(true, false, true);
  drc = { categories: Array.isArray(d) ? d.length : d, sample: JSON.stringify(d).slice(0, 700) };
} catch(e) { drc = e.message; }
return { moved, drc };
