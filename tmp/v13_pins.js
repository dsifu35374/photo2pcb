const out = {};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
out.identity = identity;
const pids = {
  U1:'9abaff775270d597', C1:'2a330a46877dbc92', C2:'ead6627dbe806a5c', D1:'b91117c78d455a28',
  R1:'1c5a811ec6a234b3', R2:'4779b8b1e5954393', R3:'38ab263e2e669c62', D2:'563a12e1bac4cf3c',
  C3:'a42b60877674f35c', R6:'75f3f526fd357855', R4:'12851db4cd8fb049', R5:'ba80fd77d2c0eaf4',
  J1:'800dc4ca5b3c2190'
};
out.parts = {};
for (const [ref,pid] of Object.entries(pids)) {
  try {
    const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId: pid});
    out.parts[ref] = (g.ok?g.value:[]).map(p=>({n:String(p.pinNumber), x:Math.round(p.x), y:Math.round(p.y)}));
  } catch(e) { out.parts[ref] = 'ERR:'+e.message; }
}
return out;
