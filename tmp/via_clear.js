const out={log:[]};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));

const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');

async function delTracks(keys){
  const s = new Set(keys);
  let n=0;
  for (let i=0;i<4;i++){
    const cur = await eda.pcb_PrimitiveLine.getAll();
    const hit = (Array.isArray(cur)?cur:[]).filter(l=>{
      const k = norm(l);
      const kr = k.split(',').map(Number);
      const rev = [kr[2],kr[3],kr[0],kr[1]].join(',');
      return s.has(k) || s.has(rev);
    }).map(l=>l.getState_PrimitiveId());
    if (!hit.length) break;
    await eda.pcb_PrimitiveLine.delete(hit);
    n += hit.length;
  }
  return n;
}

// ---------- 0. 清理零长度垃圾线 ----------
let junk=0;
for (let i=0;i<4;i++){
  const cur = await eda.pcb_PrimitiveLine.getAll();
  const arr = (Array.isArray(cur)?cur:[]);
  const bad = arr.filter(l=>Math.hypot(l.getState_EndX()-l.getState_StartX(), l.getState_EndY()-l.getState_StartY()) < 0.5).map(l=>l.getState_PrimitiveId());
  if (!bad.length) break;
  await eda.pcb_PrimitiveLine.delete(bad);
  junk += bad.length;
}
out.log.push('清理零长度线 '+junk);

// ---------- 1. NET_RC2：删掉贴着 U1.6 的过孔，改从 U1.2 内侧下底层 ----------
await eda.pcb_PrimitiveVia.delete(['2634d1eca76f9bb9']);
let n1 = await delTracks(['3669,-467,3669,-487','3669,-487,3645,-511','3804,-469,3672,-469','3672,-469,3669,-467']);
out.log.push('NET_RC2 删线 '+n1);
await eda.pcb_PrimitiveVia.create('NET_RC2', 3595, -613, 24, 12);
await eda.pcb_PrimitiveLine.create('NET_RC2', 2, 3595, -613, 3739, -469, 10);
await eda.pcb_PrimitiveLine.create('NET_RC2', 2, 3739, -469, 3804, -469, 10);

// ---------- 2. GND：删掉紧贴 R4.2 的过孔与冗余地线（整板有 GND 覆铜） ----------
await eda.pcb_PrimitiveVia.delete(['baa546cd60103c8d']);
let n2 = await delTracks(['2946,-475,2970,-475','2970,-475,2975,-470','2854,-567,2946,-475','2854,-743,2854,-567']);
out.log.push('GND 删线 '+n2);

// ---------- 3. NET_OUT：过孔移出 R6/D1 之间的缝 ----------
await eda.pcb_PrimitiveVia.delete(['32e5947cca7b48f4']);
let n3 = await delTracks(['3993,-637,4118,-762','4118,-762,4124,-762','4124,-762,4126,-760','4126,-760,4157,-760']);
out.log.push('NET_OUT 删线 '+n3);
await eda.pcb_PrimitiveVia.create('NET_OUT', 4118, -690, 24, 12);
await eda.pcb_PrimitiveLine.create('NET_OUT', 2, 3993, -637, 4046, -690, 10);
await eda.pcb_PrimitiveLine.create('NET_OUT', 2, 4046, -690, 4118, -690, 10);
await eda.pcb_PrimitiveLine.create('NET_OUT', 1, 4118, -690, 4118, -760, 10);
await eda.pcb_PrimitiveLine.create('NET_OUT', 1, 4118, -760, 4157, -760, 10);

await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),900,r));

// ---------- 4. 重铺双面覆铜 ----------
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

// ---------- 5. DRC + 飞线 ----------
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
for (const g of arr) if (/Spacing|Clearance/i.test(g.name)) { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix]); }
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratItems = (rats?.items||[]).map(r=>({net:r.net,s:[Math.round(r.start.x),Math.round(r.start.y)],e:[Math.round(r.end.x),Math.round(r.end.y)]}));
return out;
