const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
const parts = [
  { ref: 'U1', c: 'C46749', x: 100, y: 100 },
  { ref: 'R1', c: 'C25804', x: 60,  y: 60  },
  { ref: 'R2', c: 'C25805', x: 60,  y: 140 },
  { ref: 'C1', c: 'C15850', x: 140, y: 140 },
  { ref: 'C2', c: 'C1590',  x: 140, y: 60  },
  { ref: 'D1', c: 'C84256', x: 180, y: 100 },
  { ref: 'J1', c: 'C165948', x: 30, y: 100 }
];
const results = [];
for (const p of parts) {
  const dev = await eda.lib_Device.getByLcscIds(p.c);
  const r = await eda.sch_SourcePrimitiveComponent.add({
    ...identity,
    libraryUuid: dev.libraryUuid,
    name: dev.name,
    x: p.x, y: p.y,
    designator: p.ref
  });
  results.push({ ref: p.ref, c: p.c, dev: dev.name, ok: r.ok, id: r.ok ? r.value : r.error });
}
await eda.sch_SourceDocument.waitForPersistReady({ projectId });
return results;
