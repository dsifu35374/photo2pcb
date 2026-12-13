const ids = ['C9111','C21485','C124377','C124378','C476907','C39394','C160154','C233631','C99079','C118282','C14663','C14665','C26984','C72043','C9123','C9124'];
const out = {};
for (const id of ids) {
  try { const d = await eda.lib_Device.getByLcscIds(id); out[id] = d ? {name:d.name, fp:d.footprintName} : null; }
  catch(e) { out[id]='ERR'; }
}
return out;
