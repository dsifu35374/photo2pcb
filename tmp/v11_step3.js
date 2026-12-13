const out = {};
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-4');
out.routeState = s.state;
if (s.state !== 'completed') { out.p = s.progress; return out; }
// 板框收紧到元件包围盒+150mil：元件 x2942..3857, y-627..-202
// R 参数 = (左上角x, 上边y, 宽, 高)，Y向上 → 覆盖 y: 上边-52 下边-777
const outlinePoly = eda.pcb_MathPolygon.createPolygon(['R', 2792, -52, 1215, 725, 0, 0]);
// 先删旧板框
const pls = await eda.pcb_PrimitivePolyline.getAll();
const l11 = (Array.isArray(pls)?pls:[]).filter(p=>p.getState_Layer()===11).map(p=>p.getState_PrimitiveId());
if (l11.length) await eda.pcb_PrimitivePolyline.delete(l11);
const ol = await eda.pcb_PrimitivePolyline.create('', 11, outlinePoly, 10, false);
out.outline = !!ol;
// 覆铜内缩 40mil：左上(2832, -92) 宽1135 高645
const oldPours = await eda.pcb_PrimitivePour.getAll();
const opids = (Array.isArray(oldPours)?oldPours:[]).map(p=>p.getState_PrimitiveId());
if (opids.length) await eda.pcb_PrimitivePour.delete(opids);
const pourPoly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -92, 1135, 645, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, pourPoly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),800,r));
try { const r1 = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rb1 = Array.isArray(r1)?r1.length:String(r1); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1500,r));
try { const r2 = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rb2 = Array.isArray(r2)?r2.length:String(r2); } catch(e) {}
// 丝印：1.5mm 高，放在板子上部空白带
const texts = [
  { x: 2830, y: -90, t: 'Photo2PCB 555' },
  { x: 3900, y: -90, t: 'USB-C' }
];
const made = [];
for (const o of texts) {
  try { const r = await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', 1.5, 0.2, 1, 0, false, 0, false, false); made.push(!!r); }
  catch(e) { made.push('ERR:'+e.message); }
}
out.silk = made;
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const poured = await eda.pcb_PrimitivePoured.getAll();
out.tracks = Array.isArray(lines)?lines.length:-1;
out.vias = Array.isArray(vias)?vias.length:-1;
out.ratlines = rats?.total ?? -1;
out.fills = Array.isArray(poured)?poured.length:-1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,300); } catch(e) {}
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
return out;
