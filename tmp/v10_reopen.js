const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
try { await eda.pcb_Document.save(); } catch(e) {}
// 关闭再打开，强制重绘
try { const tabs = await eda.dmt_EditorControl.getTabsBySplitScreenId(1); } catch(e) {}
try {
  const oldTab = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
  if (oldTab) { await eda.dmt_EditorControl.closeDocument(oldTab); out.closed = true; }
} catch(e) { out.closeErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),800,r));
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
out.tabId = tabId;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('o-'+Math.random(),1500,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('z-'+Math.random(),1500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
