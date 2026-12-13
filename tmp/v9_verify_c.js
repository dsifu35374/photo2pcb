// 常见立创标准件 C 号，实测哪些能查到
const ids = ['C25804','C25805','C84256','C1590','C15850','C46749','C165948',
             'C124378','C319194','C476907','C39394','C124378','C31881','C14663','C77079','C9111','C8635'];
const out = {};
for (const id of ids) {
  try {
    const d = await eda.lib_Device.getByLcscIds(id);
    out[id] = d ? { name: d.name, sym: !!d.symbolUuid, fp: d.footprintName } : null;
  } catch(e) { out[id] = 'ERR'; }
}
return out;
