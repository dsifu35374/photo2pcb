const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
const ids = {
  U1:'25d73cb816a0dd73', R1:'87cb554fed81f4ff', R2:'addae8e15ad90158',
  C1:'0328f3f2745916fc', C2:'9e0597764e0d0e75', D1:'d7c257f00427f426', J1:'79fd887c289ba4b9'
};
const out = [];
for (const [ref, pid] of Object.entries(ids)) {
  const g = await eda.sch_SourcePin.getGeometry({ ...identity, primitiveId: pid });
  const pins = g.ok ? g.value : [];
  out.push({ ref, pins: pins.map(p => ({ n: p.pinNumber, x: Math.round(p.x), y: Math.round(p.y), side: p.side })) });
}
return out;
