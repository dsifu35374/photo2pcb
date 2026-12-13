const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// D2 引脚（PWR_LED 另一端）
const d2 = await eda.sch_SourcePin.getGeometry({...identity, primitiveId:'563a12e1bac4cf3c'});
out.d2pins = d2.ok ? d2.value.map(p=>({n:String(p.pinNumber),x:Math.round(p.x),y:Math.round(p.y)})) : d2;
// 删除旧 R3（100pF 电容）
try { const r = await eda.sch_SourcePrimitiveComponent.remove({...identity, primitiveId:'38ab263e2e669c62'}); out.remove = r&&r.ok?'ok':JSON.stringify(r).slice(0,200); }
catch(e){ out.removeErr = e.message; }
// 添加 1k 电阻 R3
const dev = await eda.lib_Device.getByLcscIds('C21190');
try {
  const r = await eda.sch_SourcePrimitiveComponent.add({...identity, libraryUuid:dev.libraryUuid, name:dev.name, x:700, y:300, designator:'R3'});
  out.add = r&&r.ok?'ok':JSON.stringify(r).slice(0,300);
  if (r&&r.ok) {
    out.newPid = r.value.primitiveId;
    const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId:r.value.primitiveId});
    out.newPins = g.ok ? g.value.map(p=>({n:String(p.pinNumber),x:Math.round(p.x),y:Math.round(p.y)})) : g;
  }
} catch(e){ out.addErr = e.message; }
try { await eda.sch_SourceDocument.waitForPersistReady({projectId}); out.persist='ok'; } catch(e){ out.persistErr=e.message; }
return out;
