const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const all = await eda.pcb_Drc.getAllRuleConfigurations();
out.names = (Array.isArray(all)?all:[]).map(c=>c.name);
out.count = (Array.isArray(all)?all:[]).length;
// 若存在自定义配置，尝试设为当前
if (out.names.includes('Photo2PCB_NoViaInPad')) {
  try { out.set = await eda.pcb_Drc.setAsDefaultRuleConfiguration('Photo2PCB_NoViaInPad'); } catch(e){ out.setErr=e.message; }
}
out.cur = await eda.pcb_Drc.getCurrentRuleConfigurationName();
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH)); out.png = btoa(bin); }
return out;
