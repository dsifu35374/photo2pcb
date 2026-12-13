const out = { wires: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
async function wire(net, pts) {
  try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line: pts, net});
    out.wires.push({net, ok: r.ok, d: r.ok ? undefined : r.error}); }
  catch(e) { out.wires.push({net, err: e.message}); }
}
// Type-C 电源与地
await wire('VCC', [[315,455],[300,455]]);   // A4B9 VBUS
await wire('VCC', [[315,365],[300,365]]);   // B4A9 VBUS
await wire('GND', [[315,465],[300,465]]);   // A1B12 GND
await wire('GND', [[315,355],[300,355]]);   // B1A12 GND
// 机械脚 2/3/4 接地
await wire('GND', [[385,375],[400,375]]);
await wire('GND', [[385,365],[400,365]]);
await wire('GND', [[385,385],[400,385]]);
// CC1 / CC2 下拉
await wire('CC1', [[315,435],[300,435]]);   // A5
await wire('CC2', [[315,375],[300,375]]);   // B5
await wire('CC1', [[240,250],[225,250]]);   // R4-1
await wire('GND', [[280,250],[295,250]]);   // R4-2
await wire('CC2', [[240,180],[225,180]]);   // R5-1
await wire('GND', [[280,180],[295,180]]);   // R5-2
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return out;
