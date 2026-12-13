const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),800,r));
try { out.imp = await eda.pcb_Document.importChanges(undefined, true); } catch(e){ out.impErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2500,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const r3 = list.find(c=>c.getState_Designator()==='R3');
if (r3) {
  out.r3 = { x:Math.round(r3.getState_X()), y:Math.round(r3.getState_Y()), mfr:r3.getState_ManufacturerId?.(), lcsc:r3.getState_SupplierId?.() };
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(r3.getState_PrimitiveId());
  out.r3pads = (Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()), net:p.getState_Net?.(), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y())}));
} else out.r3 = 'MISSING';
out.compCount = list.length;
out.refs = list.map(c=>c.getState_Designator()).sort();
return out;
