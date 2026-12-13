const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.top = arr.map(x=>({name:x.name, n:(x.list||[]).length}));
for (const g of arr) {
  if (g.name==='Connection Error') {
    for (const net of (g.list||[])) {
      out[net.name] = (net.list||[]).map(e=>({t:e.errorObjType, s:e.obj1?.suffix, free:e.isFree}));
    }
  }
}
return out;
