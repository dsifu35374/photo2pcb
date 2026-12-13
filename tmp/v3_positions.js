const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const out = [];
for (const c of (Array.isArray(comps) ? comps : [])) {
  out.push({
    ref: c.getState_Designator?.(),
    x: c.getState_X?.(),
    y: c.getState_Y?.(),
    layer: c.getState_Layer?.()
  });
}
return out;
