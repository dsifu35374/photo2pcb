const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),700,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
// 1) 清掉所有 GND 走线（我加的缝合线全部在内）
for (let i=0;i<3;i++){
  const cur = await eda.pcb_PrimitiveLine.getAll();
  const k = (Array.isArray(cur)?cur:[]).filter(l=>(l.getState_Net?.()||'')==='GND').map(l=>l.getState_PrimitiveId());
  if (!k.length) break;
  await eda.pcb_PrimitiveLine.delete(k);
}
// 2) 清掉我改过的 CC1/CC2，R4/R5 回到 -500
async function purge(keys){
  const s = new Set(keys);
  for (let i=0;i<3;i++){
    const cur = await eda.pcb_PrimitiveLine.getAll();
    const k = (Array.isArray(cur)?cur:[]).filter(l=>s.has(norm(l))).map(l=>l.getState_PrimitiveId());
    if (!k.length) break;
    await eda.pcb_PrimitiveLine.delete(k);
  }
}
await purge(['2975,-713,2975,-590','3093,-713,3093,-590','2975,-530,3093,-530','3093,-530,3093,-680','3093,-680,3140,-680','3140,-680,3140,-713','3093,-680,3212,-680','3194,-907,3290,-907']);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
await eda.pcb_PrimitiveComponent.modify(byRef['R4'].getState_PrimitiveId(), { x: 2975, y: -500, rotation: 90, layer: 1 });
await eda.pcb_PrimitiveComponent.modify(byRef['R5'].getState_PrimitiveId(), { x: 3093, y: -500, rotation: 90, layer: 1 });
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),600,r));
await eda.pcb_PrimitiveLine.create('CC1', 1, 2975, -713, 2975, -530, 20);
await eda.pcb_PrimitiveLine.create('CC2', 1, 3093, -713, 3093, -530, 20);
out.state = 'reset';
// 3) 重铺
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) {}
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
return out;
