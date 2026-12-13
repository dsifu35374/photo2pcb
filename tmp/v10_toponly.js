const out = {};
// 清空所有覆铜
const pours = await eda.pcb_PrimitivePour.getAll();
const ids = (Array.isArray(pours)?pours:[]).map(p => p.getState_PrimitiveId());
if (ids.length) { try { await eda.pcb_PrimitivePour.delete(ids); } catch(e) { out.delErr = e.message; } }
out.deleted = ids.length;
// 只建顶层一块，保留孤岛=true（此客户端唯一能正常出铜的参数组合）
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2040, 240, 2420, 1720, 0, 0]);
const p = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
out.created = !!p;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),500,r));
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(r)?r.length:String(r); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1500,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fillCount = Array.isArray(poured) ? poured.length : -1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,400); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
return out;
