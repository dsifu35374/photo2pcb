const out = { parts: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const defs = [
  ['C3', 'C1590',  600, 700],   // 100nF 接 CV(5脚)
  ['R6', 'C21190', 720, 700]    // 1k LED 限流
];
for (const [ref, cno, x, y] of defs) {
  try {
    const dev = await eda.lib_Device.getByLcscIds(cno);
    const r = await eda.sch_SourcePrimitiveComponent.add({...identity, libraryUuid:dev.libraryUuid, name:dev.name, x, y, designator:ref});
    const item = {ref, ok:r.ok, pid:r.ok?r.value.primitiveId:r.error, dev: dev.name};
    if (r.ok) {
      const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId: r.value.primitiveId});
      item.pins = (g.ok?g.value:[]).map(p=>({n:p.pinNumber,x:Math.round(p.x),y:Math.round(p.y)}));
    }
    out.parts.push(item);
  } catch(e) { out.parts.push({ref, err:e.message}); }
}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return out;
