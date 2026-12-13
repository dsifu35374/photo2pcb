const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
const out = [];
for (const p of arr) {
  const rec = { id: p.getState_PrimitiveId(), net: p.getState_Net(), layer: p.getState_Layer(),
                method: p.getState_PourFillMethod?.(), name: p.getState_PourName?.() };
  try {
    const src = p.getState_ComplexPolygon()?.getSource();
    rec.border = JSON.stringify(src).slice(0, 160);
  } catch(e) { rec.borderErr = e.message; }
  try {
    const region = p.getCopperRegion();
    if (region && region.getSource) {
      const rs = region.getSource();
      rec.fillSrc = JSON.stringify(rs).slice(0, 200);
      rec.fillType = Array.isArray(rs) ? rs[0] : typeof rs;
    } else rec.fillSrc = String(region);
  } catch(e) { rec.fillErr = e.message; }
  out.push(rec);
}
// 板框
const pls = await eda.pcb_PrimitivePolyline.getAll();
const arr2 = Array.isArray(pls) ? pls : [];
const outlines = arr2.filter(p => p.getState_Layer() === 11).map(p => p.getState_Polygon()?.getSource());
return { pours: out, outlines };
