const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const dev = await eda.lib_Device.getByLcscIds('C21190');
out.dev = {name: dev.name, libraryUuid: dev.libraryUuid, fp: dev.footprintName};
try {
  const r = await eda.sch_SourcePrimitiveComponent.replace({...identity, primitiveId:'38ab263e2e669c62', libraryUuid:dev.libraryUuid, name:dev.name});
  out.replace = r && r.ok ? 'ok' : JSON.stringify(r).slice(0,300);
} catch(e) { out.replaceErr = e.message; }
try { await eda.sch_SourceDocument.waitForPersistReady({projectId}); out.persist='ok'; } catch(e){ out.persistErr=e.message; }
return out;
