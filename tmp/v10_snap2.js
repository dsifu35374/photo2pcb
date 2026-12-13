const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
try { await eda.pcb_Document.navigateToRegion({ x: 2030, y: 450, width: 2300, height: 1300 }); } catch(e) { out.navErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); out.size = img.size; }
out.tabId = tabId;
return out;
