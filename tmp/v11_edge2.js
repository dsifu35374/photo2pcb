const out = {};
// 重新激活 PCB 文档（上下文丢失时先做这步）
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),1000,r));
// 清线
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
out.cleared = { lines: lids.length, vias: vids.length };
// J1 / D1 内移
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const moves = { J1: { x: 3080, y: -560 }, D1: { x: 3990, y: -480 } };
for (const [ref, p] of Object.entries(moves)) {
  if (byRef[ref]) { try { await eda.pcb_PrimitiveComponent.modify(byRef[ref].getState_PrimitiveId(), { x: p.x, y: p.y }); out[ref]=p.x; } catch(e) { out[ref]='ERR:'+e.message; } }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),800,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
