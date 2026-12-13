const raw = await eda.pcb_Net.getNetlist();
const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
const out = [];
for (const [id, comp] of Object.entries(parsed.components || {})) {
  const props = comp.props || {};
  const pinMap = comp.pinInfoMap || {};
  const nets = new Set();
  for (const pin of Object.values(pinMap)) {
    const n = pin.net;
    if (n) nets.add(n);
  }
  out.push({ ref: props.Designator, footprint: props['Supplier Footprint'], pins: Object.keys(pinMap).length, nets: [...nets] });
}
return out;
