const ids=await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps=await eda.pcb_PrimitiveComponent.get(ids||[]);
const list=Array.isArray(comps)?comps:[];
for(const c of list){
  if(c.getState_Designator()==='J1')await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(),{x:2350});
}
// 清线重布
const lines=await eda.pcb_PrimitiveLine.getAll();
const vias=await eda.pcb_PrimitiveVia.getAll();
const lids=Array.isArray(lines)?lines.map(l=>l.getState_PrimitiveId()):[];
const vids=Array.isArray(vias)?vias.map(v=>v.getState_PrimitiveId()):[];
if(lids.length)await eda.pcb_PrimitiveLine.delete(lids);
if(vids.length)await eda.pcb_PrimitiveVia.delete(vids);
const job=await eda.pcb_Document.startAutoRouting({cornerStyle:EPCB_AutoRoutingCornerStyle.DEGREE_45,optimization:EPCB_AutoRoutingOptimization.COMPLETION});
return {jobId:job?.jobId};
