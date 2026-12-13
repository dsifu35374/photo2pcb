const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const t=Date.now();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
out.tabId=tabId; out.ms=Date.now()-t;
return out;
