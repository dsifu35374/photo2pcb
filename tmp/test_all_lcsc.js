const ids = ['C15850','C1590','C84256','C165948','C25804','C25805','C46749'];
const out = {};
for (const id of ids) {
  try {
    const r = await eda.lib_Device.getByLcscIds(id);
    out[id] = r ? { name: r.name, lib: r.libraryUuid, sym: r.symbolUuid, fp: r.footprintName } : null;
  } catch (e) { out[id] = 'ERR: ' + e.message; }
}
return out;
