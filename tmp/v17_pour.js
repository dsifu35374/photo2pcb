const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
// 用保留孤岛的设置重铺：Type-C 固定脚所在铜区被信号线割开，必须保留才能连上
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(true); await pour.done(); } catch(e) { out.err=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) { out.rb=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),2500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),1500,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fills = Array.isArray(poured)?poured.length:-1;
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratDetail = (rats?.items||[]).map(r=>({net:r.net, s:[Math.round(r.start.x),Math.round(r.start.y)], e:[Math.round(r.end.x),Math.round(r.end.y)]}));
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcNames = Array.isArray(d)?d.map(x=>x.name):null; } catch(e) { out.drcErr=e.message; }
return out;
