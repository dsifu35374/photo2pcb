const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
// 引脚坐标（实测）
// U1左: 1@540,425 2@540,415 3@540,405 4@540,395 ; U1右: 5@630,395 6@630,405 7@630,415 8@630,425
// R1: 1@450,280 2@490,280 ; R2: 1@450,540 2@490,540 ; C1: 1@680,540 2@720,540
// C2: 1@685,280 2@715,280 ; D1: 1@810,410 2@850,410 ; J1右: 1@385,355 2@385,365 3@385,375 4@385,385
const nets = [
  { name: 'VCC',    pts: [[630,425],[660,425],[660,260],[450,260],[450,280]] },           // U1-8 -> R1-1
  { name: 'VCC2',   pts: [[660,260],[685,260],[685,280]] },                                // VCC -> C2-1
  { name: 'GND',    pts: [[540,425],[500,425],[500,570],[720,570],[720,540]] },            // U1-1 -> C1-2
  { name: 'GND2',   pts: [[500,570],[850,570],[850,410]] },                                // GND -> D1-2
  { name: 'NET_RC', pts: [[540,415],[520,415],[520,540],[490,540]] },                      // U1-2 -> R2-2
  { name: 'NET_RC2',pts: [[630,405],[650,405],[650,540],[680,540]] },                      // U1-6 -> C1-1
  { name: 'NET_DIS',pts: [[630,415],[640,415],[640,540],[490,540]] },                      // U1-7 -> R2-2 (共享)
  { name: 'NET_OUT',pts: [[540,405],[510,405],[510,410],[810,410]] },                      // U1-3 -> D1-1
  { name: 'VUSB',   pts: [[385,355],[420,355],[420,260],[450,260]] }                       // J1-1 -> VCC通道
];
const results = [];
for (const n of nets) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...identity, line: n.pts, net: n.name });
  results.push({ net: n.name, ok: r.ok, detail: r.ok ? r.value?.net : r.error });
}
await eda.sch_SourceDocument.waitForPersistReady({ projectId });
return results;
