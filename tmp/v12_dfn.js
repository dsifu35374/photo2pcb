const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
// 隐藏 Designator 位号
const attrs = await eda.pcb_PrimitiveAttribute.getAll();
let hidden = 0;
for (const a of (Array.isArray(attrs)?attrs:[])) {
  try { if (a.getState_Key?.()==='Designator' && a.getState_ValueVisible?.()) { a.setState_ValueVisible(false); if (a.done) await a.done(); hidden++; } } catch(e) {}
}
out.hidden = hidden;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),500,r));
// 元件焊盘坐标 → 计算最小间距
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps)?comps:[];
const padsByComp = {};
for (const c of list) {
  const ref = c.getState_Designator();
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  padsByComp[ref] = (Array.isArray(pads)?pads:[]).map(p=>({ n:p.getState_PadNumber?.(), x:p.getState_X?.(), y:p.getState_Y?.() }));
}
// J1 与其他元件最小焊盘间距
const j1pads = padsByComp['J1'] || [];
const dist = [];
for (const [ref, pads] of Object.entries(padsByComp)) {
  if (ref === 'J1') continue;
  let min = 9999;
  for (const a of j1pads) for (const b of pads) {
    if (a.x==null||b.x==null) continue;
    const d = Math.hypot(a.x-b.x, a.y-b.y);
    if (d < min) min = d;
  }
  dist.push({ ref, minPadGapMil: Math.round(min) });
}
dist.sort((a,b)=>a.minPadGapMil-b.minPadGapMil);
out.j1Gaps = dist.slice(0,5);
// 所有焊盘到板边的最小距离（板 x2792..4157, y-827..-2）
let edge = 9999, edgeItem = null;
for (const [ref, pads] of Object.entries(padsByComp)) {
  for (const p of pads) {
    if (p.x==null) continue;
    const d = Math.min(p.x-2792, 4157-p.x, p.y-(-827), (-2)-p.y);
    if (d < edge) { edge = d; edgeItem = ref + '-' + p.n; }
  }
}
out.minPadToEdge = { mil: Math.round(edge), item: edgeItem };
try { await eda.pcb_Document.save(); } catch(e) {}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),2200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
