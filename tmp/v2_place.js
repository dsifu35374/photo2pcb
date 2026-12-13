const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
// 居中布局：图纸1170x825，中心(585,410)。元件占 x=330..830, y=260..560
const parts = [
  { ref: 'U1', c: 'C46749',  x: 585, y: 410 },
  { ref: 'J1', c: 'C165948', x: 350, y: 410 },
  { ref: 'R1', c: 'C25804',  x: 470, y: 280 },
  { ref: 'R2', c: 'C25805',  x: 470, y: 540 },
  { ref: 'C1', c: 'C15850',  x: 700, y: 540 },
  { ref: 'C2', c: 'C1590',   x: 700, y: 280 },
  { ref: 'D1', c: 'C84256',  x: 830, y: 410 }
];
const results = [];
for (const p of parts) {
  const dev = await eda.lib_Device.getByLcscIds(p.c);
  const r = await eda.sch_SourcePrimitiveComponent.add({
    ...identity, libraryUuid: dev.libraryUuid, name: dev.name, x: p.x, y: p.y, designator: p.ref
  });
  results.push({ ref: p.ref, ok: r.ok, pid: r.ok ? r.value.primitiveId : r.error });
}
await eda.sch_SourceDocument.waitForPersistReady({ projectId });
return results;
