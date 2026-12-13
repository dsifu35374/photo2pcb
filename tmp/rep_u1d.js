const out={wires:[]};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const links = [
  ['GND', [[525,430],[540,430],[540,425]]],
  ['NET_RC2', [[525,420],[540,420],[540,415]]],
  ['NET_OUT', [[525,410],[540,410],[540,405]]],
  ['VCC', [[525,400],[540,400],[540,395]]],
  ['CV', [[635,400],[630,400],[630,395]]],
  ['NET_RC2', [[635,410],[630,410],[630,405]]],
  ['NET_DIS', [[635,420],[630,420],[630,415]]],
  ['VCC', [[635,430],[630,430],[630,425]]]
];
for (const [net,line] of links) {
  try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line, net}); out.wires.push(net+':'+(r.ok?'ok':JSON.stringify(r.error).slice(0,90))); }
  catch(e){ out.wires.push(net+':ERR '+e.message.slice(0,80)); }
}
try { await eda.sch_SourceDocument.waitForPersistReady({projectId}); } catch(e){}
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),900,r));
try { out.imp = await eda.pcb_Document.importChanges(undefined, true); } catch(e){ out.impErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2500,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const u1 = (Array.isArray(comps)?comps:[]).find(c=>c.getState_Designator()==='U1');
if (u1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(u1.getState_PrimitiveId());
  out.u1pads = (Array.isArray(pads)?pads:[]).map(p=>String(p.getState_PadNumber?.())+'='+(p.getState_Net?.()||'(空)')).sort();
}
return out;
