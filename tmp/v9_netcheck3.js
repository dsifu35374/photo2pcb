await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000});
const f=await eda.sch_ManufactureData.getNetlistFile('check','JLCEDA');
if(!f) return {empty:true};
const raw=await f.text();
const data=JSON.parse(raw);
const out=[];
for(const [id,c] of Object.entries(data.components||{})){
  const ref=c.props?.Designator||'?';
  const pinMap=c.pinInfoMap||c.pins||{};
  const nets=[];
  for(const p of Object.values(pinMap)){ if(p.net) nets.push(p.net); }
  out.push({ref,nets:[...new Set(nets)]});
}
return out;
