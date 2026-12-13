const out = {};
// 新板框：元件 x2942..3857 y-627..-202，右侧给 J1 多留 → x2792..4157, y -827..-2
const pls = await eda.pcb_PrimitivePolyline.getAll();
const l11 = (Array.isArray(pls)?pls:[]).filter(p=>p.getState_Layer()===11).map(p=>p.getState_PrimitiveId());
if (l11.length) await eda.pcb_PrimitivePolyline.delete(l11);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2792, -2, 1365, 825, 0, 0]);
const ol = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
out.outline = !!ol;
// 清旧线重布
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
