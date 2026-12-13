const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps)?comps:[];
const u1 = list.find(c=>c.getState_Designator()==='U1');
out.u1 = u1 ? { x: Math.round(u1.getState_X()), y: Math.round(u1.getState_Y()), rot: u1.getState_Rotation?.(), layer: u1.getState_Layer?.() } : null;
if (u1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(u1.getState_PrimitiveId());
  out.pads = (Array.isArray(pads)?pads:[]).map(p=>({
    n: String(p.getState_PadNumber?.() ?? p.getState_Number?.()),
    net: p.getState_Net?.(),
    x: Math.round(p.getState_X?.()), y: Math.round(p.getState_Y?.())
  })).sort((a,b)=>Number(a.n)-Number(b.n));
}
// 元件外形（判断1脚方向）：读封装包围盒可由焊盘推出
return out;
