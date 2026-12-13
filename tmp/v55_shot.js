const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH)); out.png=btoa(bin); }
// 顺带把 U1 区域放大一张
try { await eda.pcb_Document.navigateToRegion(3450, 3800, -360, -720); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),2200,r));
const img2 = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img2) { const buf=await img2.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH)); out.png2=btoa(bin); }
try { await eda.pcb_Document.save(); } catch(e){}
return out;
