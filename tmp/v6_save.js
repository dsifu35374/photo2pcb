// 用 base64 读取二进制文件（Gerber 是 ZIP）
async function toB64(f) {
  if (!f) return null;
  const buf = await f.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
const out = {};
try { const g = await eda.pcb_ManufactureData.getGerberFile('Photo2PCB_Gerber'); out.gerber = { name: g?.name, b64: await toB64(g) }; } catch(e) { out.gerberErr = e.message; }
try { const p = await eda.pcb_ManufactureData.getPickAndPlaceFile('Photo2PCB_PnP', 'csv', 'mm'); out.pnp = { name: p?.name, text: p ? await p.text() : null }; } catch(e) { out.pnpErr = e.message; }
try { const b = await eda.pcb_ManufactureData.getBomFile('Photo2PCB_BOM', 'csv'); out.bom = { name: b?.name, text: b ? await b.text() : null }; } catch(e) { out.bomErr = e.message; }
return out;
