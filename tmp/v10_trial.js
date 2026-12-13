const out = { enums: Object.keys(eda).filter(k => /^EPCB_/.test(k)).slice(0,15) };
const fillEnum = eda.EPCB_PrimitivePourFillMethod;
out.fillEnum = fillEnum ? Object.keys(fillEnum) : null;
// 小范围实验：只在 C1 的 GND 焊盘周围铺一块 300x300mil 的铜，看能否填上
const poly = eda.pcb_MathPolygon.createPolygon(['R', 3439, 1050, 300, 300, 0, 0]);
const p = await eda.pcb_PrimitivePour.create('GND', 1, poly, fillEnum?.SOLID ?? 'solid', false, 'TEST_GND', 0, 10, false);
out.created = !!p;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),400,r));
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(r)?r.length:String(r); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1200,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fillCount = Array.isArray(poured) ? poured.length : -1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); } catch(e) { out.drcErr = e.message; }
return out;
