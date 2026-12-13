const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const j1 = (comps||[]).find(c=>c.getState_Designator()==='J1');
const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
const arr = Array.isArray(pads)?pads:[];
const p2 = arr.find(p=>String(p.getState_PadNumber?.())==='2') || arr[0];
const ms=[]; let o=p2;
for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get|^set/.test(k))); o=Object.getPrototypeOf(o); }
out.methods=[...new Set(ms)];
const vals={};
for (const m of out.methods.filter(k=>k.startsWith('getState_'))) { try { vals[m]=p2[m](); } catch(e){ vals[m]='ERR'; } }
out.vals=vals;
return out;
