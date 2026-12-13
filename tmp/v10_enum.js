const out = { globals: {}, nets: [] };
for (const k of Object.keys(globalThis)) {
  if (/PourFill|PourMethod/i.test(k) && typeof globalThis[k] === 'object') out.globals[k] = globalThis[k];
}
// 也检查常见枚举
for (const k of ['EPCB_PrimitivePourFillMethod','EPCB_AutoRoutingCornerStyle']) {
  if (typeof globalThis[k] !== 'undefined') out.globals[k] = globalThis[k];
}
// PCB 网络名
try {
  const raw = await eda.pcb_Net.getNetlist();
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const set = new Set();
  for (const c of Object.values(data.components || {})) {
    for (const p of Object.values(c.pinInfoMap || {})) if (p.net) set.add(p.net);
  }
  out.nets = [...set];
} catch(e) { out.netErr = e.message; }
return out;
