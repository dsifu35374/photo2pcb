const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),2500,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) { out.zoomErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),2500,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
out.components = Array.isArray(ids) ? ids.length : -1;
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
