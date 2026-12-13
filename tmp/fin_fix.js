const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),700,r));
// 清旧覆铜，顶层+底层都铺 GND
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const polyT = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pT = await eda.pcb_PrimitivePour.create('GND', 1, polyT, 'solid', true, 'TOP_GND', 5, 10, false);
try { pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); } catch(e){ out.topErr=e.message; }
const polyB = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pB = await eda.pcb_PrimitivePour.create('GND', 2, polyB, 'solid', true, 'BOT_GND', 5, 10, false);
try { pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); } catch(e){ out.botErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),2500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2000,r));
// 丝印
try { const ss = await eda.pcb_PrimitiveString.getAll(); const sa=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(sa.length) await eda.pcb_PrimitiveString.delete(sa); } catch(e){}
const texts = [
  { x: 2840, y: -46, t: 'Photo2PCB 555 ASTABLE', size: 34 },
  { x: 2840, y: -108, t: 'U1 R1 R2 R3 R4 R5 R6 C1 C2 C3 D1 D2 J1', size: 16 },
  { x: 3432, y: -752, t: '1', size: 24 },
  { x: 4216, y: -800, t: 'K', size: 16 },
  { x: 3466, y: -178, t: 'K', size: 16 }
];
for (const o of texts) { try { await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', o.size, 0.16, 1, 0, false, 0, false, false); } catch(e){ out.silkErr = e.message; } }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),800,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
out.pours = (await eda.pcb_PrimitivePour.getAll()||[]).map(p=>({layer:p.getState_Layer?.(), net:p.getState_Net?.()}));
out.fills = (await eda.pcb_PrimitivePoured.getAll()||[]).length;
try { await eda.pcb_Document.save(); } catch(e){}
return out;
