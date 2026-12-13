const out = { changes: [] };
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps)?comps:[];
async function getPads(ref) {
  const c = list.find(x=>x.getState_Designator()===ref);
  if (!c) return [];
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  return Array.isArray(pads)?pads:[];
}
async function setNet(ref, padNum, net) {
  const pads = await getPads(ref);
  const pad = pads.find(p=>String(p.getState_PadNumber?.() ?? '') === String(padNum));
  if (!pad) { out.changes.push({ref, padNum, err:'pad not found'}); return; }
  const pid = pad.getState_PrimitiveId?.();
  const before = pad.getState_Net?.();
  try { await eda.pcb_PrimitivePad.modify(pid, { net }); out.changes.push({ref, padNum, from: before||'(空)', to: net}); }
  catch(e) { out.changes.push({ref, padNum, err: e.message}); }
}
await setNet('U1','4','VCC');
await setNet('U1','5','CV');
await setNet('U1','2','NET_RC2');
await setNet('R1','2','NET_DIS');
await setNet('R2','1','NET_DIS');
await setNet('R2','2','NET_RC2');
await setNet('C2','1','VCC');
await setNet('C2','2','GND');
await setNet('D1','2','LED_K');
await setNet('J1','1','GND');
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1800,r));
// 复核
const verify = {};
for (const ref of ['U1','R1','R2','C2','D1','C3','R6']) {
  const pads = await getPads(ref);
  verify[ref] = pads.map(p=>String(p.getState_PadNumber?.()??'')+'='+(p.getState_Net?.()||'(空)'));
}
out.verify = verify;
try { await eda.pcb_Document.save(); } catch(e) {}
return out;
