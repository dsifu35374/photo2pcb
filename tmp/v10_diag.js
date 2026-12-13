const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),400,r));
// 板框（layer 11）折线
const all = await eda.pcb_PrimitivePolyline.getAll();
const arr = Array.isArray(all) ? all : [];
const outlines = arr.filter(p => p.getState_Layer() === 11).map(p => {
  const poly = p.getState_Polygon();
  return { id: p.getState_PrimitiveId(), src: poly ? poly.getSource() : null };
});
// 覆铜（pour）
const pours = await eda.pcb_PrimitivePour.getAll();
const pourList = Array.isArray(pours) ? pours.map(p => ({ id: p.getState_PrimitiveId(), net: p.getState_Net?.(), layer: p.getState_Layer?.(), src: p.getState_Polygon ? p.getState_Polygon()?.getSource() : null })) : [];
// 元件范围
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const compsPos = (Array.isArray(comps) ? comps : []).map(c => ({ ref: c.getState_Designator(), x: Math.round(c.getState_X()), y: Math.round(c.getState_Y()) }));
return { outlines, pourCount: pourList.length, pours: pourList, compsPos };
