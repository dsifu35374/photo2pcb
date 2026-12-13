const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const vias = await eda.pcb_PrimitiveVia.getAll();
const v0=(Array.isArray(vias)?vias:[])[0];
if (v0) { const ms=[]; let o=v0; for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get/.test(k))); o=Object.getPrototypeOf(o);} out.viaMethods=[...new Set(ms)];
  const vals={}; for (const m of out.viaMethods) { try{ const r=v0[m](); if (typeof r!=='function') vals[m]= (r&&typeof r==='object')? JSON.stringify(r).slice(0,160): r; }catch(e){} } out.viaVals=vals; }
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const r1 = list.find(c=>c.getState_Designator()==='R1');
const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(r1.getState_PrimitiveId());
out.r1pads = (Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()), x:+p.getState_X().toFixed(1), y:+p.getState_Y().toFixed(1), rot:p.getState_Rotation?.(), type:p.getState_PadType?.(), pad: p.getState_Pad?.()}));
return out;
