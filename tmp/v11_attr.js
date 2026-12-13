const out = {};
try {
  const all = await eda.pcb_PrimitiveAttribute.getAll();
  const arr = Array.isArray(all) ? all : [];
  out.count = arr.length;
  out.sample = arr.slice(0, 6).map(a => ({
    id: a.getState_PrimitiveId?.(),
    text: a.getState_Text?.(),
    layer: a.getState_Layer?.(),
    x: Math.round(a.getState_X?.() ?? 0),
    y: Math.round(a.getState_Y?.() ?? 0),
    size: a.getState_FontSize?.()
  }));
} catch(e) { out.err = e.message; }
return out;
