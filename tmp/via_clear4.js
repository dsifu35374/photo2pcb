const out={log:[]};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));

const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
async function delTracks(keys){
  const s=new Set(keys); let n=0;
  for (let i=0;i<4;i++){
    const cur=await eda.pcb_PrimitiveLine.getAll();
    const hit=(Array.isArray(cur)?cur:[]).filter(l=>{const k=norm(l);const r=k.split(',').map(Number);
      return s.has(k)||s.has([r[2],r[3],r[0],r[1]].join(','));}).map(l=>l.getState_PrimitiveId());
    if(!hit.length) break; await eda.pcb_PrimitiveLine.delete(hit); n+=hit.length;
  }
  return n;
}
async function delViasAt(pts){
  const cur=await eda.pcb_PrimitiveVia.getAll();
  const hit=(Array.isArray(cur)?cur:[]).filter(v=>pts.some(p=>Math.hypot(v.getState_X()-p[0],v.getState_Y()-p[1])<4)).map(v=>v.getState_PrimitiveId());
  if(hit.length){ try{ await eda.pcb_PrimitiveVia.delete(hit); }catch(e){ out.log.push('viaDel '+e.message.slice(0,50)); } }
  return hit.length;
}

// 1. NET_DIS 改走：pad7 -> 上方 y=-385 -> 空白区过孔 -> 底层斜穿 -> 过孔 -> R1.2 顶部
out.log.push('删 NET_DIS 旧段 '+await delTracks([
  '3595,-511,3595,-400','3595,-400,3742,-400','3742,-400,3930,-588','3930,-588,3930,-620'
]));
await eda.pcb_PrimitiveLine.create('NET_DIS', 1, 3595, -511, 3595, -385, 10);
await eda.pcb_PrimitiveLine.create('NET_DIS', 1, 3595, -385, 3742, -385, 10);
await eda.pcb_PrimitiveVia.create('NET_DIS', 3742, -385, 12, 24);
await eda.pcb_PrimitiveLine.create('NET_DIS', 2, 3742, -385, 3960, -545, 10);
await eda.pcb_PrimitiveVia.create('NET_DIS', 3960, -545, 12, 24);
await eda.pcb_PrimitiveLine.create('NET_DIS', 1, 3960, -545, 3930, -575, 10);
await eda.pcb_PrimitiveLine.create('NET_DIS', 1, 3930, -575, 3930, -620, 10);
out.log.push('NET_DIS 改走空白区双过孔');

// 2. NET_RC2 过孔上移到 y=-427（距 U1 焊盘 32mil）
out.log.push('删 NET_RC2 旧孔 '+await delViasAt([[3670,-437]]));
out.log.push('删 NET_RC2 旧段 '+await delTracks(['3645,-511,3645,-437','3645,-437,3670,-437','3670,-437,3702,-469']));
await eda.pcb_PrimitiveVia.create('NET_RC2', 3670, -427, 12, 24);
await eda.pcb_PrimitiveLine.create('NET_RC2', 1, 3645, -511, 3645, -427, 10);
await eda.pcb_PrimitiveLine.create('NET_RC2', 1, 3645, -427, 3670, -427, 10);
await eda.pcb_PrimitiveLine.create('NET_RC2', 2, 3670, -427, 3708, -469, 10);
out.log.push('NET_RC2 过孔@(3670,-427)');

await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),900,r));

// 3. 重铺
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const pT = await eda.pcb_PrimitivePour.create('GND', 1, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]),'solid',true,'TOP_GND',5,10,false);
try{ pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); }catch(e){}
const pB = await eda.pcb_PrimitivePour.create('GND', 2, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]),'solid',true,'BOT_GND',5,10,false);
try{ pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); }catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1600,r));
try{ await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); }catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2600,r));
try{ await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); }catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),2000,r));

// 4. DRC
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
for (const g of arr) if (/Spacing|Clearance/i.test(g.name)) { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix]); }
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratItems = (rats?.items||[]).map(r=>({net:r.net,s:[Math.round(r.start.x),Math.round(r.start.y)],e:[Math.round(r.end.x),Math.round(r.end.y)]}));
const vias = await eda.pcb_PrimitiveVia.getAll();
out.vias = (Array.isArray(vias)?vias:[]).map(v=>[Math.round(v.getState_X()),Math.round(v.getState_Y()),v.getState_Net?.()]);
return out;
