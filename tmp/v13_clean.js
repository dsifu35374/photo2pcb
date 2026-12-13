const out = { deleted: [], added: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const all = await eda.sch_PrimitiveWire.getAll();
const arr = Array.isArray(all) ? all : (all?.ok ? all.value : []);
const junkNets = new Set(['VCC2','GND2','NET_RC']);
const ids = [];
for (const w of arr) {
  let net = '', path = [];
  try { net = w.getState_Net?.() ?? ''; } catch(e) {}
  try { const p = w.getState_Line?.() ?? w.getState_Path?.() ?? []; path = Array.isArray(p) ? p : []; } catch(e) {}
  const xs = path.filter((_,i)=>i%2===0);
  const minX = xs.length ? Math.min(...xs) : 0;
  const isJunkNet = junkNets.has(net);
  const isOrphanZone = minX >= 780;   // 已删排针/旧实验留下的悬空线区域
  if (isJunkNet || isOrphanZone) ids.push({ id: w.getState_PrimitiveId?.(), net, minX });
}
out.deleted = ids.map(x=>x.net);
try { if (ids.length) await eda.sch_PrimitiveWire.delete(ids.map(x=>x.id)); } catch(e) { out.delErr = e.message; }
// 重画正确连接
async function w(net, pts, note) {
  try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line: pts, net}); out.added.push({note, ok:r.ok}); }
  catch(e) { out.added.push({note, err:e.message}); }
}
await w('VCC',     [[685,280],[700,280]], 'C2-1 -> VCC');
await w('LED_K',   [[850,410],[865,410]], 'D1-2 -> LED_K');
await w('NET_RC2', [[540,415],[525,415]], 'U1-2(TRIG) -> NET_RC2');
await w('NET_RC2', [[490,540],[475,540]], 'R2-2 -> NET_RC2');
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return out;
