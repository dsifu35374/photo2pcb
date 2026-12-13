const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
out.srcMethods = Object.keys(eda.sch_SourcePrimitiveWire||{});
out.primMethods = Object.keys(eda.sch_PrimitiveWire||{});
try { const a = await eda.sch_PrimitiveWire.getAll(identity); out.primGetAll = Array.isArray(a)?a.length:JSON.stringify(a).slice(0,200); } catch(e){ out.primErr=e.message; }
try { const b = await eda.sch_SourcePrimitiveWire.getAll(identity); out.srcGetAll = Array.isArray(b)?b.length:JSON.stringify(b).slice(0,200); } catch(e){ out.srcErr=e.message; }
// 试一次带详细错误
try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line:[[525,430],[540,425]], net:'GND'}); out.addDebug = JSON.stringify(r).slice(0,400); } catch(e){ out.addErr = e.message; }
return out;
