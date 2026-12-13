const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));
// 找 e3e36
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) {
    const pid = p.getState_PrimitiveId();
    if (pid && pid.endsWith('e3e36')) out.e3e36 = { ref:c.getState_Designator(), pad:String(p.getState_PadNumber?.()), net:p.getState_Net?.(), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y()) };
  }
}
try { await eda.pcb_Document.navigateToRegion(2900, 3300, -300, -560); } catch(e){ out.nav=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
