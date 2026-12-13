const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
try { out.importOk = await eda.pcb_Document.importChanges(undefined, true); } catch(e) { out.importErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),2200,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
out.refs = list.map(c=>c.getState_Designator()).sort();
const j1 = list.find(c=>c.getState_Designator()==='J1');
if (j1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
  out.j1nets = (Array.isArray(pads)?pads:[]).map(p=>({n:p.getState_PadNumber?.(), net:p.getState_Net?.()}));
}
for (const r of ['R4','R5']) {
  const c = list.find(x=>x.getState_Designator()===r);
  if (c) {
    const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
    out[r] = (Array.isArray(pads)?pads:[]).map(p=>({n:p.getState_PadNumber?.(), net:p.getState_Net?.()}));
  }
}
return out;
