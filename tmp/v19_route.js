const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
const lines = await eda.pcb_PrimitiveLine.getAll();
let la = Array.isArray(lines)?lines:[];
// 1) 删全部 GND 走线（含测试线）+ 左绕大圈的那 6 段 VCC
const kill = [];
for (const l of la) {
  const net = l.getState_Net?.()||'';
  const x1=Math.round(l.getState_StartX()), y1=Math.round(l.getState_StartY()), x2=Math.round(l.getState_EndX()), y2=Math.round(l.getState_EndY());
  if (net === 'GND') { kill.push(l.getState_PrimitiveId()); continue; }
  if (net === 'VCC') {
    const key = [x1,y1,x2,y2].join(',');
    const keys = ['2930,-713,2930,-497','2930,-497,2918,-486','2918,-486,2918,-462','2918,-462,2943,-437','2943,-437,3437,-437','3437,-437,3470,-470'];
    if (keys.includes(key)) kill.push(l.getState_PrimitiveId());
  }
}
if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
out.killed = kill.length;
// 2) 左侧 VBUS 焊盘改走 R4/R5 上方，T 接现有 VCC 主干
const added = [];
await eda.pcb_PrimitiveLine.create('VCC', 1, 2930, -713, 2930, -420, 20); added.push('A');
await eda.pcb_PrimitiveLine.create('VCC', 1, 2930, -420, 3194, -420, 20); added.push('B');
await eda.pcb_PrimitiveLine.create('VCC', 1, 3194, -420, 3194, -599, 20); added.push('C');
out.added = added;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),600,r));
// 3) 重铺（删死铜）
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) { out.pourErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) { out.rbErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),1500,r));
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratDetail = (rats?.items||[]).map(r=>({net:r.net, s:[Math.round(r.start.x),Math.round(r.start.y)], e:[Math.round(r.end.x),Math.round(r.end.y)]}));
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcNames = Array.isArray(d)?d.map(x=>x.name):null; out.drcSample=JSON.stringify(d).slice(0,260); } catch(e) { out.drcErr=e.message; }
return out;
