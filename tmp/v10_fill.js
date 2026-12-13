const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
const out = [];
for (const p of arr) {
  const rec = { layer: p.getState_Layer() };
  try {
    const region = await p.getCopperRegion();
    if (region && region.getSource) {
      const rs = region.getSource();
      rec.type = Array.isArray(rs) ? rs[0] : typeof rs;
      rec.len = Array.isArray(rs) ? rs.length : -1;
      rec.sample = JSON.stringify(rs).slice(0, 120);
    } else rec.region = String(region);
  } catch(e) { rec.err = e.message; }
  out.push(rec);
}
return out;
