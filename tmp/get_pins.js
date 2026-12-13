const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
const comps = await eda.sch_SourcePrimitiveComponent.get(identity);
const out = [];
for (const c of (comps.ok ? comps.value : comps)) {
  const g = await eda.sch_SourcePin.getGeometry({ ...identity, primitiveId: c.primitiveId || c.id });
  out.push({
    ref: c.designator || c.properties?.Designator,
    pid: c.primitiveId || c.id,
    pins: (g.ok ? g.value : g).map(p => ({ n: p.pinNumber, x: Math.round(p.x), y: Math.round(p.y), side: p.side }))
  });
}
return out;
