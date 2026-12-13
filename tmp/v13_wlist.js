const all = await eda.sch_PrimitiveWire.getAll();
const arr = Array.isArray(all) ? all : (all?.ok ? all.value : []);
const out = [];
for (const w of arr) {
  const rec = { id: w.getState_PrimitiveId?.() };
  try { rec.net = w.getState_Net?.() ?? w.getState_NetName?.(); } catch(e) { rec.net = 'ERR'; }
  try { rec.path = JSON.stringify(w.getState_Line?.() ?? w.getState_Path?.() ?? w.getState_Polyline?.() ?? null).slice(0,160); } catch(e) { rec.path = 'ERR'; }
  out.push(rec);
}
return { count: out.length, wires: out };
