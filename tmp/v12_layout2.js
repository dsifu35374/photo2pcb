const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
// 清线
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
// 移动 R4/R5 到 J1 下方空区；D1 内收
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const moves = { R4: {x:2960,y:-740}, R5: {x:3090,y:-740}, D1: {x:4040,y:-560} };
for (const [ref,p] of Object.entries(moves)) {
  if (byRef[ref]) { try { await eda.pcb_PrimitiveComponent.modify(byRef[ref].getState_PrimitiveId(), {x:p.x,y:p.y}); out[ref]=p; } catch(e) { out[ref]='ERR'; } }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),900,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
