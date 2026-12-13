const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps) ? comps : [])) byRef[c.getState_Designator()] = c;
// 板框 x=2000..4500, y=200..2000；中心(3250,1100)
// 紧凑布局：J1左缘、U1中央、定时元件紧贴U1、LED右缘；全部0°顶层
const layout = {
  J1: { x: 2200, y: 1100, rotation: 0 },   // Type-C 左边缘
  C2: { x: 2750, y: 850,  rotation: 0 },   // 去耦电容：紧靠U1左上(电源)
  R1: { x: 2750, y: 1050, rotation: 0 },   // 定时电阻1
  R2: { x: 2750, y: 1250, rotation: 0 },   // 定时电阻2
  C1: { x: 3150, y: 1250, rotation: 0 },   // 定时电容：紧靠U1
  U1: { x: 3200, y: 1050, rotation: 0 },   // 555 中央
  D1: { x: 3900, y: 1050, rotation: 0 }    // LED 右缘
};
const results = [];
for (const [ref, pos] of Object.entries(layout)) {
  const c = byRef[ref];
  if (!c) { results.push({ref, error:'not found'}); continue; }
  await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { ...pos, layer: 1 });
}
// 回读确认
const after = await eda.pcb_PrimitiveComponent.get(ids || []);
for (const c of (Array.isArray(after) ? after : [])) {
  results.push({ ref: c.getState_Designator(), x: Math.round(c.getState_X()), y: Math.round(c.getState_Y()), layer: c.getState_Layer(), rot: c.getState_Rotation() });
}
return results;
