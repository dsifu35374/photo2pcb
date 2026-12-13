const out = {};
// 1. 测试矩形 R(2000,200,2500,1800) 的真实顶点
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2000, 200, 2500, 1800, 0, 0]);
try {
  const pts = poly.discretize();
  out.rectPoints = Array.isArray(pts) ? pts.slice(0, 6) : 'not-array';
  if (Array.isArray(pts)) {
    const xs = pts.map(p => Array.isArray(p) ? p[0] : p.x);
    const ys = pts.map(p => Array.isArray(p) ? p[1] : p.y);
    out.rectBBox = { xMin: Math.min(...xs), xMax: Math.max(...xs), yMin: Math.min(...ys), yMax: Math.max(...ys) };
  }
} catch(e) { out.discretizeErr = e.message; }
// 2. 实际板框折线的顶点
const pls = await eda.pcb_PrimitivePolyline.getAll();
const arr = Array.isArray(pls) ? pls : [];
const outline = arr.find(p => p.getState_Layer() === 11);
if (outline) {
  try {
    const poly2 = outline.getState_Polygon();
    const pts2 = poly2.discretize();
    const xs = pts2.map(p => Array.isArray(p) ? p[0] : p.x);
    const ys = pts2.map(p => Array.isArray(p) ? p[1] : p.y);
    out.outlineBBox = { xMin: Math.min(...xs), xMax: Math.max(...xs), yMin: Math.min(...ys), yMax: Math.max(...ys) };
  } catch(e) { out.outlineErr = e.message; }
}
// 3. 元件 bbox（含焊盘）
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
let xMin=1e9,xMax=-1e9,yMin=1e9,yMax=-1e9;
for (const c of (Array.isArray(comps)?comps:[])) {
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps)?ps:[])) {
    const x=p.getState_X?.(), y=p.getState_Y?.();
    if (x==null||y==null) continue;
    xMin=Math.min(xMin,x); xMax=Math.max(xMax,x); yMin=Math.min(yMin,y); yMax=Math.max(yMax,y);
  }
}
out.compBBox = { xMin:Math.round(xMin), xMax:Math.round(xMax), yMin:Math.round(yMin), yMax:Math.round(yMax) };
return out;
