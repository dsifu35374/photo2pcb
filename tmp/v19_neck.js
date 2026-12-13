const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
// 两条 GND 短颈：R5 顶端 -> 上方铜区；J1 pad2 -> 右侧铜区
try { await eda.pcb_PrimitiveLine.create('GND', 1, 3093, -470, 3093, -435, 20); out.neck1='ok'; } catch(e){ out.neck1=e.message; }
try { await eda.pcb_PrimitiveLine.create('GND', 1, 3194, -907, 3245, -907, 20); out.neck2='ok'; } catch(e){ out.neck2=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),600,r));
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratDetail = (rats?.items||[]).map(r=>({net:r.net, s:[Math.round(r.start.x),Math.round(r.start.y)], e:[Math.round(r.end.x),Math.round(r.end.y)]}));
const d = await eda.pcb_Drc.check(true,false,true);
out.drc = Array.isArray(d)?d.length:String(d);
out.drcNames = Array.isArray(d)?d.map(x=>x.name):null;
out.sample = JSON.stringify(d).slice(0,300);
return out;
