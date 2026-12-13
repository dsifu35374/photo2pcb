const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const byLayer = {};
for (const l of la) { const k = l.getState_Layer?.(); byLayer[k] = (byLayer[k]||0)+1; }
out.trackLayers = byLayer;
const pours = await eda.pcb_PrimitivePour.getAll();
out.pours = (Array.isArray(pours)?pours:[]).map(p=>({layer:p.getState_Layer?.(), net:p.getState_Net?.(), name:p.getState_PourName?.()}));
out.boardLayers = null;
try { out.layers = await eda.pcb_Layer.getAllLayers?.(); } catch(e){}
// 原理图 R3 属性
const schs = await eda.dmt_Schematic.getAllSchematicInfo?.();
out.schs = schs;
try {
  const comps = await eda.sch_SourcePrimitiveComponent.getAll?.();
  const arr = Array.isArray(comps)?comps:[];
  out.schCompCount = arr.length;
  const r3 = arr.find(c=>(c.getState_Designator?.()==='R3'));
  if (r3) {
    const ms=[]; let o=r3;
    for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get|^set/.test(k))); o=Object.getPrototypeOf(o); }
    out.r3methods=[...new Set(ms)];
    const vals={};
    for (const m of out.r3methods.filter(k=>k.startsWith('getState_'))) { try{ vals[m]=r3[m](); }catch(e){ vals[m]='ERR'; } }
    out.r3 = vals;
  }
} catch(e) { out.schErr = e.message; }
return out;
