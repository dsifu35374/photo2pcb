const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
out.tabId=tabId;
let ok=false, last='';
for (let i=0;i<25;i++){
  try { const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
    if (ids) { ok=true; out.waitedMs=i*1200; out.count=ids.length; break; }
    last='null';
  } catch(e){ last=e.message; }
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w'+i+'-'+Math.random(),1200,r));
}
out.ok=ok; out.last=last;
return out;
