const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
out.pcbs = (pcbs||[]).map(p=>({uuid:p.uuid,name:p.name}));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
out.compCount = (ids||[]).length;
return out;
