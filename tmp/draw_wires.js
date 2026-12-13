const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };

// 引脚坐标表（从上一步读取的真实坐标）
const P = {
  'U1-4':[55,85], 'U1-8':[145,115], 'U1-1':[55,115], 'U1-2':[55,105],
  'U1-6':[145,95], 'U1-3':[55,95], 'U1-7':[145,105],
  'R1-1':[40,60], 'R1-2':[80,60], 'R2-1':[40,140], 'R2-2':[80,140],
  'C1-1':[120,140], 'C1-2':[160,140], 'C2-1':[125,60], 'C2-2':[155,60],
  'D1-1':[160,100], 'D1-2':[200,100]
};
// 每条网络：用直角折线连接各引脚，走线通道 y 值统一
const nets = [
  { name: 'VCC',   pts: [[145,115],[220,115],[220,40],[40,40],[40,60]], },
  { name: 'GND',   pts: [[55,115],[30,115],[30,160],[200,160],[200,100]], },
  { name: 'NET_RC',pts: [[55,105],[70,105],[70,120],[120,120],[120,140]] },
  { name: 'NET_RC2',pts:[[145,95],[165,95],[165,120],[120,120]] },
  { name: 'NET_OUT',pts:[[55,95],[90,95],[90,100],[160,100]] },
  { name: 'NET_DIS',pts:[[145,105],[175,105],[175,140],[80,140]] }
];
const results = [];
for (const n of nets) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...identity, line: n.pts, net: n.name });
  results.push({ net: n.name, ok: r.ok, detail: r.ok ? r.value?.net : r.error });
}
await eda.sch_SourceDocument.waitForPersistReady({ projectId });
return results;
