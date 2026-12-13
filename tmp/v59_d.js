const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const d = await eda.pcb_Drc.check(true,false,true);
for (const g of (Array.isArray(d)?d:[])) if (/Spacing|Clearance|Drill/i.test(g.name)) {
  for (const c of (g.list||[])) for (const e of (c.list||[])) out.x=(out.x||[]).concat([[c.name, e.obj1?.suffix, e.obj2?.suffix, e.objs]]);
}
return out;
