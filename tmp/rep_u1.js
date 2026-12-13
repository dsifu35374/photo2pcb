const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const r0 = await eda.sch_SourcePrimitiveComponent.get({...identity, primitiveId:'9abaff775270d597'});
out.cur = r0.ok ? {designator:r0.value.designator, name:r0.value.subPartName, fp:r0.value.properties['Footprint'], sym:r0.value.properties['Symbol'], pins:r0.value.pins} : r0;
const dev = await eda.lib_Device.getByLcscIds('C504549');
out.dev = {name:dev.name, libraryUuid:dev.libraryUuid, fp:dev.footprintName};
try {
  const r = await eda.sch_SourcePrimitiveComponent.replace({...identity, primitiveId:'9abaff775270d597', libraryUuid:dev.libraryUuid, name:dev.name});
  out.replace = r && r.ok ? 'ok' : JSON.stringify(r).slice(0,400);
} catch(e){ out.replaceErr = e.message; }
return out;
