const out={log:[]};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));

const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
async function delTracks(keys){
  const s = new Set(keys); let n=0;
  for (let i=0;i<4;i++){
    const cur = await eda.pcb_PrimitiveLine.getAll();
    const hit = (Array.isArray(cur)?cur:[]).filter(l=>{
      const k=norm(l); const r=k.split(',').map(Number);
      return s.has(k) || s.has([r[2],r[3],r[0],r[1]].join(','));
    }).map(l=>l.getState_PrimitiveId());
    if (!hit.length) break;
    await eda.pcb_PrimitiveLine.delete(hit); n+=hit.length;
  }
  return n;
}
async function delVia(ids){
  const cur = await eda.pcb_PrimitiveVia.getAll();
  const arr = Array.isArray(cur)?cur:[];
  const hit = arr.filter(v=>ids.includes(v.getState_PrimitiveId())).map(v=>v.getState_PrimitiveId());
  if (hit.length) { try { await eda.pcb_PrimitiveVia.delete(hit); } catch(e){ out.log.push('via del err '+e.message.slice(0,60)); } }
  return hit.length;
}

// 1. NET_RC2：新建过孔（孔12 外径24）+ 底层斜线
await eda.pcb_PrimitiveVia.create('NET_RC2', 3595, -613, 12, 24);
await eda.pcb_PrimitiveLine.create('NET_RC2', 2, 3595, -613, 3739, -469, 10);
await eda.pcb_PrimitiveLine.create('NET_RC2', 2, 3739, -469, 3804, -469, 10);
out.log.push('NET_RC2 过孔@(3595,-613) + 底层斜线 完成');

// 2. GND：删掉紧贴 R4.2 的过孔与冗余地线
out.log.push('GND 删过孔 '+await delVia(['baa546cd60103c8d']));
out.log.push('GND 删线 '+await delTracks(['2946,-475,2970,-475','2970,-475,2975,-470','2854,-567,2946,-475','2854,-743,2854,-567']));

// 3. NET_OUT：过孔移出 R6/D1 之间的缝
out.log.push('NET_OUT 删过孔 '+await delVia(['32e5947cca7b48f4']));
out.log.push('NET_OUT 删线 '+await delTracks(['3993,-637,4118,-762','4118,-762,4124,-762','4124,-762,4126,-760','4126,-760,4157,-760']));
await eda.pcb_PrimitiveVia.create('NET_OUT', 4118, -690, 12, 24);
await eda.pcb_PrimitiveLine.create('NET_OUT', 2, 3993, -637, 4046, -690, 10);
await eda.pcb_PrimitiveLine.create('NET_OUT', 2, 4046, -690, 4118, -690, 10);
await eda.pcb_PrimitiveLine.create('NET_OUT', 1, 4118, -690, 4118, -760, 10);
await eda.pcb_PrimitiveLine.create('NET_OUT', 1, 4118, -760, 4157, -760, 10);
out.log.push('NET_OUT 过孔@(4118,-690) + 短线 完成');

await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),900,r));

// 4. 重铺双面覆铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const pT = await eda.pcb_PrimitivePour.create('GND', 1, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'TOP_GND', 5, 10, false);
try { pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); } catch(e){}
const pB = await eda.pcb_PrimitivePour.create('GND', 2, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'BOT_GND', 5, 10, false);
try { pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1600,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2600,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),2000,r));

// 5. DRC + 飞线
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
const lines = await eda.pcb_PrimitiveLine.getAll();
out.tracks = (Array.isArray(lines)?lines:[]).length;
try { await eda.pcb_Document.save(); } catch(e){}
return out;
