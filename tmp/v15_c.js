const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
// 删除 GND 网络所有走线与过孔（整板已用 GND 覆铜连通，无需再拉地线）
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const gndLines = la.filter(l => (l.getState_Net?.()||'') === 'GND').map(l=>l.getState_PrimitiveId());
if (gndLines.length) await eda.pcb_PrimitiveLine.delete(gndLines);
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
const gndVias = va.filter(v => (v.getState_Net?.()||'') === 'GND').map(v=>v.getState_PrimitiveId());
if (gndVias.length) await eda.pcb_PrimitiveVia.delete(gndVias);
out.removed = { gndTracks: gndLines.length, gndVias: gndVias.length };
const after = await eda.pcb_PrimitiveLine.getAll();
const aa = Array.isArray(after)?after:[];
const byNet = {};
for (const l of aa) { const n=l.getState_Net?.()||'(none)'; byNet[n]=(byNet[n]||0)+1; }
out.remainNets = byNet; out.remainTracks = aa.length;
// 铺铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) { out.pourErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1000,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) { out.rbErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),2000,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),1500,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fills = Array.isArray(poured)?poured.length:-1;
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratDetail = rats?.items ? rats.items.slice(0,10) : null;
return out;
