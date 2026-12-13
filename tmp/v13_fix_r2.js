const out = { deleted: [], added: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const all = await eda.sch_PrimitiveWire.getAll();
const arr = Array.isArray(all) ? all : [];
const targets = [];
for (const w of arr) {
  let net='', path=[];
  try { net = w.getState_Net?.() ?? ''; } catch(e) {}
  try { const p = w.getState_Line?.() ?? w.getState_Path?.() ?? []; path = Array.isArray(p)?p:[]; } catch(e) {}
  // 找 NET_DIS 且路径经过 R2-2(490,540) 的线
  const touchesR2 = path.some((v,i)=> i%2===0 && v===490 && path[i+1]===540);
  if (net === 'NET_DIS' && touchesR2) targets.push(w.getState_PrimitiveId?.());
}
out.deleted = targets.length;
if (targets.length) { try { await eda.sch_PrimitiveWire.delete(targets); } catch(e) { out.delErr = e.message; } }
// 重画 U1-7（DIS）
try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line: [[630,415],[645,415]], net: 'NET_DIS'}); out.added.push({note:'U1-7->NET_DIS', ok:r.ok}); } catch(e) { out.added.push({err:e.message}); }
await eda.sch_SourceDocument.waitForPersistReady({projectId});
// 复核网表
const tabId = await eda.dmt_EditorControl.openDocument(sch.page[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),1800,r));
try { await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000}); } catch(e) {}
const f = await eda.sch_ManufactureData.getNetlistFile('chk3','JLCEDA');
const data = JSON.parse(await f.text());
const nets = {};
for (const [id,c] of Object.entries(data.components||{})) {
  const m = {};
  for (const [pin, info] of Object.entries(c.pinInfoMap||{})) m[pin] = info.net || '(空)';
  nets[c.props?.Designator] = m;
}
out.nets = nets;
return out;
