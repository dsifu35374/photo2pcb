const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps) ? comps : [])) byRef[c.getState_Designator()] = c;
// 板框 x=2000..4500, y=200..2000。元件布局在内部，留边 150+
const layout = {
  J1: { x: 2250, y: 1100, rotation: 0 },
  C2: { x: 2600, y: 600,  rotation: 0 },
  R1: { x: 2600, y: 800,  rotation: 0 },
  U1: { x: 3200, y: 1100, rotation: 0 },
  R2: { x: 2600, y: 1400, rotation: 0 },
  C1: { x: 3800, y: 1400, rotation: 0 },
  D1: { x: 4100, y: 1100, rotation: 0 }
};
const results = [];
for (const [ref, pos] of Object.entries(layout)) {
  const c = byRef[ref];
  if (!c) { results.push({ref, error:'not found'}); continue; }
  await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), pos);
  const r = await eda.pcb_PrimitiveComponent.get(c.getState_PrimitiveId());
  results.push({ ref, x: Math.round(r.getState_X()), y: Math.round(r.getState_Y()) });
}
return results;
