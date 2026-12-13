const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
try { const r = await eda.sch_SourcePrimitiveComponent.remove({...identity, primitiveId:'9abaff775270d597'}); out.remove = r&&r.ok?'ok':JSON.stringify(r).slice(0,200); } catch(e){ out.removeErr=e.message; }
const dev = await eda.lib_Device.getByLcscIds('C504549');
try {
  const r = await eda.sch_SourcePrimitiveComponent.add({...identity, libraryUuid:dev.libraryUuid, name:dev.name, x:585, y:410, designator:'U1'});
  out.add = r&&r.ok?'ok':JSON.stringify(r).slice(0,300);
  if (r&&r.ok) {
    out.newPid = r.value.primitiveId;
    const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId:r.value.primitiveId});
    out.pins = g.ok ? g.value.map(p=>({n:String(p.pinNumber), nm:p.pinName, x:Math.round(p.x), y:Math.round(p.y)})) : g;
  }
} catch(e){ out.addErr=e.message; }
try { await eda.sch_SourceDocument.waitForPersistReady({projectId}); out.persist='ok'; } catch(e){}
return out;
