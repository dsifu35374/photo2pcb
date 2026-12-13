const out={};
const r = await eda.lib_Device.search('NE555');
const arr = Array.isArray(r)?r:[];
out.items = arr.slice(0,15).map(d=>({name:d.name, mfrId:d.manufacturerId, sup:d.supplierId, fp:d.footprintName, desc:(d.description||'').slice(0,40), cls:JSON.stringify(d.classification||[]).slice(0,40)}));
return out;
