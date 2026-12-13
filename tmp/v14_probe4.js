const out={step:'start'};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
out.step='open';
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
out.tabId=tabId;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('p-'+Math.random(),1500,r));
out.step='getAllPrimitiveId';
try { const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId(); out.idsIsNull = ids===null; out.idsLen = ids?ids.length:-1;
  out.step='get';
  const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
  out.compsLen = comps?comps.length:-1;
  out.step='map';
  const arr = Array.isArray(comps)?comps:[];
  out.comps = arr.map(c=>({ ref:c.getState_Designator(), x:Math.round(c.getState_X()), y:Math.round(c.getState_Y()) }));
} catch(e){ out.err = e.message; out.stack=(e.stack||'').slice(0,300); }
return out;
