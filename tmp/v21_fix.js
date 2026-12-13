const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),700,r));
// 找出之前加的短颈与 VCC 段，按坐标精确删除
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
const killKeys = new Set([
  '2930,-713,2930,-420','2930,-420,3194,-420','3194,-420,3194,-599',
  '3093,-470,3093,-435','3194,-907,3245,-907'
]);
const kill = la.filter(l=>killKeys.has(norm(l))).map(l=>l.getState_PrimitiveId());
if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
out.removed = kill.length;
while ((Array.isArray(await eda.pcb_PrimitiveLine.getAll())?await eda.pcb_PrimitiveLine.getAll():[]).some(l=>killKeys.has(norm(l)))) {
  const cur = await eda.pcb_PrimitiveLine.getAll();
  const k = (Array.isArray(cur)?cur:[]).filter(l=>killKeys.has(norm(l))).map(l=>l.getState_PrimitiveId());
  if (!k.length) break;
  await eda.pcb_PrimitiveLine.delete(k);
}
// VCC 改走 y=-370（让 R5 上方留出足够覆铜空间）
await eda.pcb_PrimitiveLine.create('VCC', 1, 2930, -713, 2930, -370, 20);
await eda.pcb_PrimitiveLine.create('VCC', 1, 2930, -370, 3194, -370, 20);
await eda.pcb_PrimitiveLine.create('VCC', 1, 3194, -370, 3194, -599, 20);
out.vcc = 'rewired';
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),500,r));
// 重铺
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
return out;
