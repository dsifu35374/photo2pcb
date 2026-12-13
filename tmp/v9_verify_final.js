const s=await eda.pcb_Document.getAutoJobStatus('autoroute-6');
if(s.state!=='completed')return{pending:s.state};
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('rb-'+Math.random(),1200,r));
try{const ps=await eda.pcb_PrimitivePour.getAll();for(const p of(Array.isArray(ps)?ps:[])){try{await p.rebuildCopperRegion();}catch(e){}}}catch(e){}
const lines=await eda.pcb_PrimitiveLine.getAll();
const vias=await eda.pcb_PrimitiveVia.getAll();
const rats=await eda.pcb_Document.getRatlines();
const drc=await eda.pcb_Drc.check(true,false,true);
return {tracks:Array.isArray(lines)?lines.length:-1,vias:Array.isArray(vias)?vias.length:-1,ratlines:rats?.total??-1,drcCategories:Array.isArray(drc)?drc.length:drc,drcSample:JSON.stringify(drc).slice(0,700)};
