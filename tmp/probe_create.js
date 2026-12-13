const out = {};
const friendly = '拍板建探针 ' + Date.now();
let uuid = null;
try {
  uuid = await eda.dmt_Project.createProject(friendly, undefined, undefined, undefined, 'probe', undefined, 'eprj3');
} catch (e) { out.createErr = e.message; }
out.uuid = uuid;
// 工程列表是否已收录
try { out.projects = await eda.dmt_Project.getAllProjectsUuid(); } catch (e) { out.projects = 'err:' + e.message; }
// 多次重试 waitForReady（工程树异步刷新）
let ready = false;
for (let i = 0; i < 8 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(uuid, 3000); } catch (e) { out.readyErr = e.message; }
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('w' + Math.random(), 1000, r));
}
out.readyWithUuid = ready;
// 无参版本
try { out.readyNoArg = await eda.dmt_Project.waitForReady(); } catch (e) { out.readyNoArg = 'err:' + e.message; }
// 就绪状态
try { out.readyState = await eda.dmt_Project.getReadyState(); } catch (e) { out.readyState = 'err:' + e.message; }
// 打开工程后再试
if (uuid) {
  try {
    await eda.dmt_Project.openProject(uuid);
    out.openOk = true;
  } catch (e) { out.openErr = e.message; }
  let r2 = false;
  for (let i = 0; i < 8 && !r2; i++) {
    try { r2 = await eda.dmt_Project.waitForReady(); } catch (e) { out.ready2Err = e.message; }
    if (!r2) await new Promise(r => eda.sys_Timer.setTimeoutTimer('w2' + Math.random(), 1000, r));
  }
  out.readyAfterOpen = r2;
  try { out.current = await eda.dmt_Project.getCurrentProjectInfo(); } catch (e) { out.current = 'err:' + e.message; }
}
return out;
