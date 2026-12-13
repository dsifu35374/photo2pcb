const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const pours = await eda.pcb_PrimitivePour.getAll();
// 过孔与焊盘最小间距复查
const vlist = Array.isArray(vias)?vias:[];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
let minDist=9999;
for(const c of (Array.isArray(comps)?comps:[])){
  const ps=await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for(const p of (Array.isArray(ps)?ps:[])){
    for(const v of vlist){
      const d=Math.hypot(p.getState_X?.()-v.getState_X(), p.getState_Y?.()-v.getState_Y());
      if(d<minDist)minDist=d;
    }
  }
}
return {
  tracks: Array.isArray(lines)?lines.length:-1,
  vias: vlist.length,
  pours: Array.isArray(pours)?pours.length:-1,
  ratlines: rats?.total ?? -1,
  viaMinPadDist: Math.round(minDist)
};
