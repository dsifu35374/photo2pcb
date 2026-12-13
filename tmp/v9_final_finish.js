const s=await eda.pcb_Document.getAutoJobStatus('autoroute-5');
if(s.state!=='completed')return{pending:s.state,progress:s.progress};
const out={};
// 覆铜
try{
  const p1=eda.pcb_MathPolygon.createPolygon(['R',2050,250,2400,1700,0,0]);
  const p2=eda.pcb_MathPolygon.createPolygon(['R',2050,250,2400,1700,0,0]);
  await eda.pcb_PrimitivePour.create('GND',1,p1,'solid',false,'TOP_GND',5,10,false);
  await eda.pcb_PrimitivePour.create('GND',2,p2,'solid',false,'BOT_GND',5,10,false);
  out.pour=true;
}catch(e){out.pourErr=e.message;}
// 丝印
try{
  const texts=[{x:3250,y:1880,t:'Photo2PCB 555 MULTI'},{x:3250,y:1810,t:'V1.0 AI Reconstructed'},
    {x:2250,y:350,t:'USB-C 5V'},{x:3100,y:350,t:'NE555 ASTABLE'},{x:4000,y:950,t:'BREATH LED'},
    {x:2800,y:1620,t:'SPEED POT'},{x:3600,y:1680,t:'TEST VCC GND OUT'}];
  for(const o of texts)await eda.pcb_PrimitiveString.create(3,o.x,o.y,o.t,'default',50,7,3,0,false,0,false,false);
  out.silk=true;
}catch(e){out.silkErr=e.message;}
// 重建覆铜
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('rb-'+Math.random(),1200,r));
try{const ps=await eda.pcb_PrimitivePour.getAll();for(const p of(Array.isArray(ps)?ps:[])){try{await p.rebuildCopperRegion();}catch(e){}}}catch(e){}
// 最终验证
const lines=await eda.pcb_PrimitiveLine.getAll();
const vias=await eda.pcb_PrimitiveVia.getAll();
const rats=await eda.pcb_Document.getRatlines();
const drc=await eda.pcb_Drc.check(true,false,true);
out.final={tracks:Array.isArray(lines)?lines.length:-1,vias:Array.isArray(vias)?vias.length:-1,
  ratlines:rats?.total??-1,drcCategories:Array.isArray(drc)?drc.length:drc,drcSample:JSON.stringify(drc).slice(0,600)};
return out;
