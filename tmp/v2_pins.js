const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
const ids = { U1:'9abaff775270d597', J1:'800dc4ca5b3c2190', R1:'1c5a811ec6a234b3', R2:'4779b8b1e5954393', C1:'2a330a46877dbc92', C2:'ead6627dbe806a5c', D1:'b91117c78d455a28' };
const out = [];
for (const [ref, pid] of Object.entries(ids)) {
  const g = await eda.sch_SourcePin.getGeometry({ ...identity, primitiveId: pid });
  out.push({ ref, pins: (g.ok ? g.value : []).map(p => ({ n: p.pinNumber, x: Math.round(p.x), y: Math.round(p.y), side: p.side })) });
}
return out;
