const poly = eda.pcb_MathPolygon.createPolygon([2000, 2000, 2000, 3500, 4000, 3500, 4000, 2000]);
const r = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
const pid = r ? r.getState_PrimitiveId() : null;
const all = await eda.pcb_PrimitivePolyline.getAll();
return { created: !!r, pid, count: Array.isArray(all) ? all.length : -1, layer11: Array.isArray(all) ? all.filter(p => p.getState_Layer() === 11).length : -1 };
