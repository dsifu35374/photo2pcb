const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const vias = await eda.pcb_PrimitiveVia.getAll();
out.vias = (Array.isArray(vias)?vias:[]).map(v=>({id:v.getState_PrimitiveId(), x:Math.round(v.getState_X()), y:Math.round(v.getState_Y()), net:v.getState_Net?.(), d:v.getState_ViaDiameter?.(), hole:v.getState_HoleSize?.(), layer:v.getState_Layer?.()}));
out.drcMethods = (()=>{ const ms=[]; let o=eda.pcb_Drc; for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>typeof o[k]==='function')); o=Object.getPrototypeOf(o);} return [...new Set(ms)]; })();
out.regionApi = (()=>{ const ms=[]; let o=eda.pcb_PrimitiveRegion; for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>typeof o[k]==='function')); o=Object.getPrototypeOf(o);} return [...new Set(ms)]; })();
try { out.regionCreateSig = String(eda.pcb_PrimitiveRegion.create).slice(0,400); } catch(e){}
return out;
