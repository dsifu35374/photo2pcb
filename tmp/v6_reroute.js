// 删旧线
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids = Array.isArray(lines) ? lines.map(l=>l.getState_PrimitiveId()) : [];
const vids = Array.isArray(vias) ? vias.map(v=>v.getState_PrimitiveId()) : [];
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
// 重布
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
return { clearedLines: lids.length, clearedVias: vids.length, jobId: job?.jobId };
