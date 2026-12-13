const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try { await eda.dmt_EditorControl.activateDocument(tabId); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),1200,r));
try { await eda.pcb_Document.navigateToRegion(2790, 3340, -560, -1000); out.nav=1; } catch(e){ out.navErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2600,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH)); out.png=btoa(bin); }
return out;
