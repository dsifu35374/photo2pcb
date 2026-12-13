const out={};
try { const pcbs = await eda.dmt_Pcb.getAllPcbsInfo(); out.pcbs = (pcbs||[]).map(p=>p.name);
  const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid); out.tabId=tabId;
  const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId(); out.count = ids?ids.length:'null';
} catch(e){ out.err=e.message; }
return out;
