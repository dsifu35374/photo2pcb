const out = {};
// 1. 删掉旧覆铜
const olds = await eda.pcb_PrimitivePour.getAll();
const oarr = Array.isArray(olds) ? olds : [];
const oids = oarr.map(p => p.getState_PrimitiveId());
if (oids.length) { try { await eda.pcb_PrimitivePour.delete(oids); out.deleted = oids.length; } catch(e){ out.delErr = e.message; } }

// 2. 用板框内缩 40mil 建新覆铜：板框 x2000..4500 y200..2000
const poly1 = eda.pcb_MathPolygon.createPolygon(['R', 2040, 240, 2420, 1720, 0, 0]);
const poly2 = eda.pcb_MathPolygon.createPolygon(['R', 2040, 240, 2420, 1720, 0, 0]);
const p1 = await eda.pcb_PrimitivePour.create('GND', 1, poly1, 'solid', true, 'TOP_GND', 5, 8, false);
const p2 = await eda.pcb_PrimitivePour.create('GND', 2, poly2, 'solid', true, 'BOT_GND', 5, 8, false);
out.created = { top: !!p1, bottom: !!p2 };

// 3. 重建全部
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
try {
  const poured = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  out.rebuilt = Array.isArray(poured) ? poured.length : String(poured);
} catch(e) { out.rebuildErr = e.message; }

// 4. 逐个查铜皮
const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
out.detail = [];
for (const p of arr) {
  const rec = { layer: p.getState_Layer(), net: p.getState_Net() };
  try {
    const region = await p.getCopperRegion();
    if (Array.isArray(region)) rec.fillPrims = region.length;
    else if (region && region.getSource) { const s = region.getSource(); rec.fillPrims = Array.isArray(s) ? s.length : 1; }
    else rec.fillPrims = String(region);
  } catch(e) { rec.err = e.message; }
  out.detail.push(rec);
}
return out;
