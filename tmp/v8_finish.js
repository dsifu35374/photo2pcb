const s = await eda.pcb_Document.getAutoJobStatus('autoroute-4');
if (s.state !== 'completed') return { pending: s.state, progress: s.progress };
const out = {};

// 1. 过孔 vs 焊盘 距离复查（DFM：过孔不得压贴片焊盘）
const vias = await eda.pcb_PrimitiveVia.getAll();
const vlist = Array.isArray(vias)?vias:[];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const allPads = [];
for(const c of (Array.isArray(comps)?comps:[])){
  const ref=c.getState_Designator();
  const ps=await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for(const p of (Array.isArray(ps)?ps:[])) allPads.push({ref, x:p.getState_X?.(), y:p.getState_Y?.()});
}
let minDist=9999, minPair='';
for(const v of vlist){
  const vx=v.getState_X(), vy=v.getState_Y();
  for(const p of allPads){
    if(p.x==null||p.y==null) continue;
    const d=Math.hypot(p.x-vx,p.y-vy);
    if(d<minDist){minDist=d;minPair=p.ref;}
  }
}
out.viaCheck={ viaCount:vlist.length, minDistMil:Math.round(minDist), nearestPad:minPair, safe:minDist>40 };

// 2. 双面 GND 覆铜
try{
  const poly1=eda.pcb_MathPolygon.createPolygon(['R',2050,250,2400,1700,0,0]);
  const poly2=eda.pcb_MathPolygon.createPolygon(['R',2050,250,2400,1700,0,0]);
  const p1=await eda.pcb_PrimitivePour.create('GND',1,poly1,'solid',false,'TOP_GND',5,10,false);
  const p2=await eda.pcb_PrimitivePour.create('GND',2,poly2,'solid',false,'BOT_GND',5,10,false);
  out.pour={top:!!p1,bottom:!!p2};
}catch(e){out.pourErr=e.message;}

// 3. 丝印
try{
  const texts=[
    {x:3250,y:1880,t:'Photo2PCB 555'},
    {x:3250,y:1810,t:'AI Reconstructed'},
    {x:2300,y:320,t:'USB-C 5V'},
    {x:3250,y:320,t:'NE555 ASTABLE'},
    {x:4050,y:920,t:'LED'}
  ];
  const made=[];
  for(const o of texts){
    const r=await eda.pcb_PrimitiveString.create(3,o.x,o.y,o.t,'default',55,7,3,0,false,0,false,false);
    made.push(!!r);
  }
  out.silk=made;
}catch(e){out.silkErr=e.message;}

// 4. 重建覆铜
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('rb-'+Math.random(),1200,r));
try{
  const pours=await eda.pcb_PrimitivePour.getAll();
  for(const p of (Array.isArray(pours)?pours:[])){try{await p.rebuildCopperRegion();}catch(e){}}
}catch(e){}

// 5. 最终验证
const lines=await eda.pcb_PrimitiveLine.getAll();
const rats=await eda.pcb_Document.getRatlines();
const drc=await eda.pcb_Drc.check(true,false,true);
out.final={
  tracks:Array.isArray(lines)?lines.length:-1,
  vias:vlist.length,
  ratlines:rats?.total??-1,
  drcCategories:Array.isArray(drc)?drc.length:drc,
  drcSample:JSON.stringify(drc).slice(0,500)
};
return out;
