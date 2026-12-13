const ids = ['C21190','C21189','C25091','C25197','C11702','C22775','C25804','C14665','C1590','C15850'];
const out = {};
for (const id of ids) {
  try { const d = await eda.lib_Device.getByLcscIds(id); out[id] = d ? { name: d.name, fp: d.footprintName } : null; }
  catch(e) { out[id] = 'ERR'; }
}
return out;
