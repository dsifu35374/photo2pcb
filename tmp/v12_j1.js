const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
const j1 = list.find(c => c.getState_Designator() === 'J1');
out.j1 = j1 ? { x: Math.round(j1.getState_X()), y: Math.round(j1.getState_Y()) } : null;
if (j1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
  out.pads = (Array.isArray(pads)?pads:[]).map(p => ({
    n: p.getState_PadNumber?.() ?? p.getState_Number?.(),
    net: p.getState_Net?.(),
    x: Math.round(p.getState_X?.()), y: Math.round(p.getState_Y?.())
  }));
}
// 其他元件位置，检查 R3/D2 与 J1 距离
out.others = list.filter(c=>c.getState_Designator()!=='J1').map(c=>({ r:c.getState_Designator(), x:Math.round(c.getState_X()), y:Math.round(c.getState_Y()) }));
return out;
