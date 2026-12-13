const poly = eda.pcb_MathPolygon.createPolygon(['R', 2000, 2000, 2500, 1800, 0, 0]);
if (!poly) throw new Error('createPolygon 返回 undefined');
const r = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
if (!r) throw new Error('Polyline.create 失败');
const pid = r.getState_PrimitiveId();
const all = await eda.pcb_PrimitivePolyline.getAll();
return { created: true, pid, layer: r.getState_Layer(), count: Array.isArray(all) ? all.length : -1, layer11: Array.isArray(all) ? all.filter(p => p.getState_Layer() === 11).length : -1 };
