// 确保 PCB 激活
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r => eda.sys_Timer.setTimeoutTimer('a-'+Math.random(), 500, r));

// 过孔位置
const vias = await eda.pcb_PrimitiveVia.getAll();
const viaList = Array.isArray(vias) ? vias.map(v => ({ x: v.getState_X(), y: v.getState_Y(), d: v.getState_Diameter?.() })) : [];

// 所有元件焊盘位置
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const pads = [];
for (const c of (Array.isArray(comps) ? comps : [])) {
  const ref = c.getState_Designator();
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps) ? ps : [])) {
    try {
      pads.push({ ref, pad: p.getState_PadNumber?.() || p.getState_Number?.(), x: p.getState_X?.(), y: p.getState_Y?.(), type: p.getState_Type?.() });
    } catch(e) {}
  }
}
return { viaCount: viaList.length, vias: viaList, padCount: pads.length, pads: pads.slice(0,40) };
