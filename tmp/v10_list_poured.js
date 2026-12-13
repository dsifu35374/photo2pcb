const out = {};
for (const name of ['PCB_PrimitivePoured','PCB_PrimitiveCopperRegion','PCB_PrimitiveFill']) {
  try {
    const cls = eda[name];
    if (!cls) { out[name] = 'not-exist'; continue; }
    const all = await cls.getAll?.();
    const arr = Array.isArray(all) ? all : [];
    out[name] = { count: arr.length, sample: arr.slice(0,4).map(p => ({ id: p.getState_PrimitiveId?.(), layer: p.getState_Layer?.() })) };
  } catch(e) { out[name] = 'ERR: ' + e.message; }
}
return out;
