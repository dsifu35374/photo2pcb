const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
const out = { count: list.length, items: [] };
for (const c of list) {
  out.items.push({ ref: c.getState_Designator(), x: Math.round(c.getState_X()), y: Math.round(c.getState_Y()), layer: c.getState_Layer() });
}
// 板框
const pls = await eda.pcb_PrimitivePolyline.getAll();
out.outlines = (Array.isArray(pls)?pls:[]).filter(p=>p.getState_Layer()===11).map(p=>p.getState_Polygon()?.getSource());
// 视图缩放
try { out.canvas = await eda.pcb_Document.getCanvasOrigin(); } catch(e) {}
return out;
