const all = await eda.pcb_PrimitivePoured.getAll();
const arr = Array.isArray(all) ? all : [];
const out = [];
for (const p of arr) {
  const rec = { id: p.getState_PrimitiveId?.(), layer: p.getState_Layer?.(), net: p.getState_Net?.() };
  try {
    const poly = p.getState_ComplexPolygon?.();
    if (poly && poly.getSource) rec.src = JSON.stringify(poly.getSource()).slice(0,120);
  } catch(e) {}
  out.push(rec);
}
return { count: arr.length, items: out };
