const out={};
out.methods = Object.keys(eda.lib_Device);
try { out.searchSig = String(eda.lib_Device.search).slice(0,200); } catch(e){}
// 试搜索贴片 555
const tries = [
  ['search', ()=>eda.lib_Device.search({keyword:'NE555', pageSize:10})],
  ['search2', ()=>eda.lib_Device.search('NE555')],
  ['searchByName', ()=>eda.lib_Device.searchByName?.({keyword:'NE555'})]
];
for (const [k,f] of tries) {
  try { const r = await f(); out[k] = JSON.stringify(r).slice(0,600); } catch(e){ out[k]='ERR '+e.message.slice(0,150); }
}
return out;
