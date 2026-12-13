const name = 'Photo2PCB_555_V2_' + Date.now();
const uuid = await eda.dmt_Project.createProject(name, 'p2p-v2-' + Date.now(), undefined, undefined, '居中完整版：原理图+PCB+板框+BOM', undefined, 'eprj3');
if (!uuid) throw new Error('createProject 失败');
await new Promise(r => eda.sys_Timer.setTimeoutTimer('w1-'+Math.random(), 2000, r));
// createBoard 自动生成配套原理图+PCB
const boardName = await eda.dmt_Board.createBoard();
if (!boardName) throw new Error('createBoard 失败');
await new Promise(r => eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(), 1500, r));
const schs = await eda.dmt_Schematic.getAllSchematicsInfo();
return { uuid, name, boardName, schs: schs.map(s => ({ uuid: s.uuid, name: s.name, pages: (s.page||[]).map(p=>p.name) })) };
