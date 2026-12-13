const all = await eda.pcb_PrimitivePolyline.getAll();
const arr = all?.ok ? all.value : all;
return { count: Array.isArray(arr) ? arr.length : 'not-array', raw: JSON.stringify(arr).slice(0, 1200) };
