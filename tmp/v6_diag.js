try {
  const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
  return { idsType: typeof ids, isArray: Array.isArray(ids), len: ids ? ids.length : -1, raw: JSON.stringify(ids).slice(0,200) };
} catch(e) { return { error: e.message, stack: String(e.stack).slice(0,300) }; }
