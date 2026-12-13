const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),1200,r));
try { out.importOk = await eda.pcb_Document.importChanges(undefined, true); } catch(e) { out.importErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),2500,r));
// 清线/过孔/覆铜
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
const pours = await eda.pcb_PrimitivePour.getAll();
const pids=(Array.isArray(pours)?pours:[]).map(p=>p.getState_PrimitiveId());
if (pids.length) await eda.pcb_PrimitivePour.delete(pids);
// 复核 U1 与 D1/C2
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps)?comps:[];
for (const ref of ['U1','D1','C2','R2']) {
  const c = list.find(x=>x.getState_Designator()===ref);
  if (!c) continue;
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  out[ref] = (Array.isArray(pads)?pads:[]).map(p=>String(p.getState_PadNumber?.())+'='+(p.getState_Net?.()||'(空)')).sort();
}
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
