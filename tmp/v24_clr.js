const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const d = await eda.pcb_Drc.check(true,false,true);
for (const g of (Array.isArray(d)?d:[])) {
  if (g.name==='Clearance Error') {
    out.clr = [];
    for (const cat of (g.list||[])) for (const e of (cat.list||[])) out.clr.push({ cat:cat.name, o1:e.obj1?.suffix, o2:e.obj2?.suffix, pos:e.pos });
  }
}
return out;
