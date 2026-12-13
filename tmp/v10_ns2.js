const out = {};
try { out.ready = await eda.dmt_Project.waitForReady(); } catch(e) { out.readyErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),3000,r));
let pcbs = [];
for (let i = 0; i < 8; i++) {
  try { pcbs = await eda.dmt_Pcb.getAllPcbsInfo() || []; } catch(e) { pcbs = []; }
  if (pcbs.length) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('r'+i, 1500, r));
}
out.pcbCount = pcbs.length;
if (!pcbs.length) return out;
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),2500,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) { out.zoomErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w3-'+Math.random(),2500,r));
try { out.comps = (await eda.pcb_PrimitiveComponent.getAllPrimitiveId() || []).length; } catch(e) { out.compErr = e.message; }
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
