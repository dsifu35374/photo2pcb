const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const out = [];
for (const c of (Array.isArray(comps)?comps:[])) {
  const ref = c.getState_Designator();
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  out.push({ ref, pads: (Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()??''), net:p.getState_Net?.()||'(空)'})) });
}
out.sort((a,b)=>a.ref.localeCompare(b.ref));
return out;
