// 板框层 = 11，用 Polyline 绘制矩形
const poly = eda.pcb_MathPolygon.createPolygon([2000, 2000, 2000, 3500, 4000, 3500, 4000, 2000]);
const r = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
if (!r) throw new Error('板框创建失败');
return { ok: true, primitiveId: r.getState_PrimitiveId(), layer: r.getState_Layer(), source: r.getState_Polygon().getSource().join(',') };
