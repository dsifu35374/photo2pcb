const out = {};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
out.identity = identity;
// J1 引脚几何
const j1pid = '800dc4ca5b3c2190';
try {
  const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId: j1pid});
  out.j1pins = (g.ok?g.value:[]).map(p=>({n:p.pinNumber,x:Math.round(p.x),y:Math.round(p.y)}));
} catch(e) { out.j1err = e.message; }
// 放 R4/R5（5.1k 0603）
const made = [];
for (const [ref, x, y] of [['R4', 260, 250], ['R5', 260, 180]]) {
  try {
    const dev = await eda.lib_Device.getByLcscIds('C23186');
    const r = await eda.sch_SourcePrimitiveComponent.add({...identity, libraryUuid:dev.libraryUuid, name:dev.name, x, y, designator:ref});
    made.push({ref, ok:r.ok, pid:r.ok?r.value.primitiveId:r.error});
  } catch(e) { made.push({ref, err:e.message}); }
}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
out.resistors = made;
// R4/R5 引脚几何
for (const m of made) {
  if (!m.pid) continue;
  try {
    const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId: m.pid});
    m.pins = (g.ok?g.value:[]).map(p=>({n:p.pinNumber,x:Math.round(p.x),y:Math.round(p.y)}));
  } catch(e) { m.pinErr = e.message; }
}
return out;
