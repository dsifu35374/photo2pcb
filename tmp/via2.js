const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
// U1 本体范围（SOP-8 5x4mm，中心 3620,-620）: x 3521..3719, y -698..-542
// 两个落在芯片正下方的 VCC 过孔移到芯片外侧
const moves = [
  { id:'35590f09a2731bfd', from:[3696,-677], to:[3772,-677] },
  { id:'dada39fa02a548ed', from:[3571,-619], to:[3470,-619] }
];
for (const m of moves) {
  try { await eda.pcb_PrimitiveVia.modify(m.id, { x:m.to[0], y:m.to[1] }); out[m.id]='moved'; }
  catch(e){ out[m.id]='ERR '+e.message.slice(0,100); }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),600,r));
// 补两段 VCC 走线把原端点接到新过孔
for (const m of moves) {
  try { await eda.pcb_PrimitiveLine.create('VCC', 1, m.from[0], m.from[1], m.to[0], m.to[1], 20); out['line_'+m.id]='ok'; }
  catch(e){ out['line_'+m.id]='ERR '+e.message.slice(0,100); }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),700,r));
const vias = await eda.pcb_PrimitiveVia.getAll();
out.viasNow = (Array.isArray(vias)?vias:[]).map(v=>({x:Math.round(v.getState_X()),y:Math.round(v.getState_Y()),net:v.getState_Net?.()}));
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
return out;
