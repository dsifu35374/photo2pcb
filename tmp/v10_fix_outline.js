const out = {};
// 1. 删除旧板框，重画到元件所在区域 x=2000..4500, y=200..2000
const olds = await eda.pcb_PrimitivePolyline.getAll();
const arr = Array.isArray(olds) ? olds : [];
const oldIds = arr.filter(p => p.getState_Layer() === 11).map(p => p.getState_PrimitiveId());
if (oldIds.length) await eda.pcb_PrimitivePolyline.delete(oldIds);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2000, 200, 2500, 1800, 0, 0]);
const np = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
out.newOutline = !!np;
// 2. 确认新板框位置
const all2 = await eda.pcb_PrimitivePolyline.getAll();
const arr2 = Array.isArray(all2) ? all2 : [];
out.outlines = arr2.filter(p => p.getState_Layer() === 11).map(p => p.getState_Polygon()?.getSource());
// 3. 重建覆铜（铜皮跟随新板框）
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('rb-'+Math.random(),800,r));
try {
  const ps = await eda.pcb_PrimitivePour.getAll();
  for (const p of (Array.isArray(ps)?ps:[])) { try { await p.rebuildCopperRegion(); } catch(e){} }
  out.pourRebuilt = Array.isArray(ps) ? ps.length : -1;
} catch(e) { out.pourErr = e.message; }
// 4. DRC
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('drc-'+Math.random(),800,r));
try {
  const drc = await eda.pcb_Drc.check(true, false, true);
  out.drcCategories = Array.isArray(drc) ? drc.length : drc;
  out.drcSample = JSON.stringify(drc).slice(0, 800);
} catch(e) { out.drcErr = e.message; }
return out;
