const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),700,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
async function purge(keys){
  const s = new Set(keys);
  for (let i=0;i<3;i++){
    const cur = await eda.pcb_PrimitiveLine.getAll();
    const k = (Array.isArray(cur)?cur:[]).filter(l=>s.has(norm(l))).map(l=>l.getState_PrimitiveId());
    if (!k.length) break;
    await eda.pcb_PrimitiveLine.delete(k);
  }
}
// 1) 清掉所有绕行 VCC（左绕 6 段 + 上方 U 形 3 段）
await purge(['2930,-713,2930,-497','2930,-497,2918,-486','2918,-486,2918,-462','2918,-462,2943,-437','2943,-437,3437,-437','3437,-437,3470,-470',
             '2930,-713,2930,-370','2930,-370,3194,-370','3194,-370,3194,-599']);
// 2) 左 VBUS 从母座内腔横穿接到右 VBUS（走连接器内部，不切割任何铜区）
await eda.pcb_PrimitiveLine.create('VCC', 1, 2930, -713, 2930, -747, 20);
await eda.pcb_PrimitiveLine.create('VCC', 1, 2930, -747, 3119, -747, 20);
await eda.pcb_PrimitiveLine.create('VCC', 1, 3119, -747, 3119, -713, 20);
out.vcc = 'inner-bridge';
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),600,r));
// 3) 重铺
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) { out.pourErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),1500,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drcTop = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out[net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratDetail = (rats?.items||[]).map(r=>({net:r.net, s:[Math.round(r.start.x),Math.round(r.start.y)], e:[Math.round(r.end.x),Math.round(r.end.y)]}));
return out;
