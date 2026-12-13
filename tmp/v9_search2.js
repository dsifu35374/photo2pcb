const out = {};
const terms = [['pot','电位器 3296 10k'], ['sw','拨动开关 SPDT'], ['pin','排针 1x3 2.54']];
for (const [k, wd] of terms) {
  try {
    const r = await eda.lib_Device.search(wd, undefined, undefined, 3);
    const arr = Array.isArray(r) ? r : (r?.result?.lists || r?.list || r?.devices || []);
    out[k] = { type: typeof r, isArr: Array.isArray(r), keys: r ? Object.keys(r).slice(0,8) : [], count: Array.isArray(arr)?arr.length:-1, sample: JSON.stringify(arr).slice(0,600) };
  } catch(e) { out[k] = { error: e.message }; }
}
return out;
