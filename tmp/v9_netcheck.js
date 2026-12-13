await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000});
const nl = await eda.sch_Netlist.getNetlist();
const parsed = typeof nl==='string'?JSON.parse(nl):nl;
const nets = parsed.nets||parsed.netlist||[];
const out=[];
for(const n of (Array.isArray(nets)?nets:Object.values(nets))){
  const name=n.name||n.net||'';
  const pins=(n.pins||n.nodes||[]).map(p=>typeof p==='string'?p:(p.ref||p.designator||'')+'-'+(p.pin||p.number||''));
  out.push({name,count:pins.length,pins:pins.slice(0,12)});
}
return {netCount:out.length,nets:out};
