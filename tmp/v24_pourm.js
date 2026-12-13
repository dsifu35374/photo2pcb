const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const pours = await eda.pcb_PrimitivePour.getAll();
const p = (Array.isArray(pours)?pours:[])[0];
const ms=[]; let o=p;
for(let i=0;i<4&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get|^set/.test(k))); o=Object.getPrototypeOf(o); }
out.methods=[...new Set(ms)];
const vals={};
for (const m of out.methods.filter(k=>k.startsWith('getState_'))) { try { vals[m]=p[m](); } catch(e){ vals[m]='ERR'; } }
out.vals=vals;
return out;
