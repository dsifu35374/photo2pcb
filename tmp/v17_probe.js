const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
out.pcbModules = Object.keys(eda).filter(k=>k.startsWith('pcb_')).sort();
return out;
