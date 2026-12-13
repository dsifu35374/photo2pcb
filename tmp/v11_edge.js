const out = {};
// 清线
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
// J1 右移、D1 左移
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const moves = { J1: { x: 3080, y: -560 }, D1: { x: 3990, y: -480 } };
for (const [ref, p] of Object.entries(moves)) {
  if (byRef[ref]) { try { await eda.pcb_PrimitiveComponent.modify(byRef[ref].getState_PrimitiveId(), { x: p.x, y: p.y }); out[ref]=p.x; } catch(e) { out[ref]='ERR'; } }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),700,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
