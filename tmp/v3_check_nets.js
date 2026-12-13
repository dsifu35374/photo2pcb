const raw = await eda.pcb_Net.getNetlist();
let parsed = {};
try { parsed = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch(e) { parsed = {parseError: e.message}; }
const netObj = parsed.nets || {};
const netNames = Array.isArray(netObj) ? netObj.map(n => n.name || n.net || JSON.stringify(n).slice(0,50)) : Object.keys(netObj);
// 也检查 PCB 连接线（飞线是逻辑连接，不一定是可编辑图元）
const comps = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
let padCount = 0;
try { const pads = await eda.pcb_PrimitivePad.getAll(); padCount = Array.isArray(pads) ? pads.length : -1; } catch(e) {}
return { netNames, netCount: netNames.length, components: Array.isArray(comps) ? comps.length : -1, padCount, keys: Object.keys(parsed).slice(0,10), rawSample: JSON.stringify(parsed).slice(0,600) };
