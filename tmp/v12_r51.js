const ids = ['C23186','C23179','C25905','C105579','C2907146','C25900','C25917','C25879','C22935','C23162'];
const out = {};
for (const id of ids) {
  try { const d = await eda.lib_Device.getByLcscIds(id); out[id] = d ? { name: d.name, fp: d.footprintName } : null; }
  catch(e) { out[id] = 'ERR'; }
}
return out;
