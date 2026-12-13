const out={};
const codes = ['C14665','C15850','C25804','C25805','C21190','C84256','C72043','C1590','C46749'];
for (const c of codes) {
  try {
    const r = await eda.lib_Device.getByLcscIds(c);
    const arr = Array.isArray(r)?r:[r];
    out[c] = arr.filter(Boolean).map(d=>({
      name: d.name || d.deviceName || d.title,
      desc: d.description || d.desc || d.comment,
      fp: d.footprintName || d.footprint,
      keys: Object.keys(d).slice(0,14)
    }));
  } catch(e) { out[c] = 'ERR ' + e.message; }
}
return out;
