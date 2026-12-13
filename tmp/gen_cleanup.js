const out = { deleted: [], left: [], all: [] };
// 先打开探针工程，把工程树加载起来才能枚举
const probe = '8c70c49b92a9f294dc5d98f2cea2ddde44fefcb0b1c67a57222d4f2715f324a0';
try { await eda.dmt_Project.openProject(probe); } catch (e) { out.openErr = e.message; }
let ready = false;
for (let i = 0; i < 8 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('c' + Math.random(), 1000, r));
}
let ids = [];
try { ids = await eda.dmt_Project.getAllProjectsUuid() || []; } catch (e) { out.listErr = e.message; }
if (!ids.length) {
  // 列表仍为空时退回磁盘枚举
  try {
    const roots = await eda.sys_FileSystem.getProjectsPaths();
    out.roots = roots;
    out.fsFallback = true;
  } catch (e) { out.fsErr = e.message; }
}
for (const id of ids) {
  let info = null;
  try { info = await eda.dmt_Project.getProjectInfo(id); } catch (e) { continue; }
  const fn = String((info && (info.friendlyName || info.name)) || '');
  out.all.push(fn);
  if (fn.includes('拍板建探针') || fn.includes('拍板建重建 photo2pcb-555-rebuild')) {
    try { await eda.dmt_Project.deleteProject(id); out.deleted.push(fn); }
    catch (e) { out.left.push(fn + ': ' + e.message); }
  }
}
return out;
