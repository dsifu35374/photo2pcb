const uuid = await eda.dmt_Project.createProject(
  'Photo2PCB 555 重建演示 ' + Date.now(),
  'photo2pcb-demo-' + Date.now(),
  undefined,
  undefined,
  'AI 照片反向重建演示工程',
  undefined,
  'eprj3'
);
if (!uuid) throw new Error('createProject 返回 undefined');
await new Promise(r => eda.sys_Timer.setTimeoutTimer('wait-' + Math.random(), 2000, r));
const info = await eda.dmt_Project.getProjectInfo(uuid);
return { uuid, info };
