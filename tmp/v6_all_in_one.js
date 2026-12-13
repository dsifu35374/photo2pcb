const out = {};
// 确保 PCB 激活
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }

// 1. 覆铜：顶层 GND + 底层 GND（板内 x=2050..4450, y=250..1950）
try {
  const topPoly = eda.pcb_MathPolygon.createPolygon(['R', 2050, 250, 2400, 1700, 0, 0]);
  const botPoly = eda.pcb_MathPolygon.createPolygon(['R', 2050, 250, 2400, 1700, 0, 0]);
  const top = await eda.pcb_PrimitivePour.create('GND', 1, topPoly, 'solid', false, 'TOP_GND', 5, 10, false);
  const bot = await eda.pcb_PrimitivePour.create('GND', 2, botPoly, 'solid', false, 'BOT_GND', 5, 10, false);
  out.pour = { top: !!top, bottom: !!bot };
} catch (e) { out.pourError = e.message; }

// 2. 丝印文字
try {
  const texts = [
    { x: 3250, y: 1850, text: 'Photo2PCB 555' },
    { x: 3250, y: 1780, text: 'AI Reconstructed' },
    { x: 2200, y: 350,  text: 'USB-C' },
    { x: 3250, y: 350,  text: 'NE555' }
  ];
  const made = [];
  for (const t of texts) {
    const r = await eda.pcb_PrimitiveString.create(3, t.x, t.y, t.text, 'default', 60, 8, 3, 0, false, 0, false, false);
    made.push(!!r);
  }
  out.silkscreen = made;
} catch (e) { out.silkError = e.message; }

// 3. 重建覆铜 + 刷新
try { await eda.pcb_Document.save && await eda.pcb_Document.save(); } catch(e) {}
await new Promise(r => eda.sys_Timer.setTimeoutTimer('pour-'+Math.random(), 1500, r));

// 4. PCB DRC
try {
  const drc = await eda.pcb_Drc.check(true, false, true);
  out.drc = Array.isArray(drc) ? drc.length : drc;
  out.drcSample = JSON.stringify(drc).slice(0, 600);
} catch (e) { out.drcError = e.message; }

// 5. 导出制造文件（读为文本返回）
async function fileText(promise) {
  try { const f = await promise; return f ? { name: f.name, size: f.size, text: await f.text() } : null; }
  catch(e) { return { error: e.message }; }
}
out.manufacture = {};
try {
  out.manufacture.gerber = await fileText(eda.pcb_ManufactureData.getGerberFile('Photo2PCB_Gerber'));
} catch (e) { out.manufacture.gerber = { error: e.message }; }
try {
  out.manufacture.pnp = await fileText(eda.pcb_ManufactureData.getPickAndPlaceFile('Photo2PCB_PnP', 'csv', 'mm'));
} catch (e) { out.manufacture.pnp = { error: e.message }; }
try {
  out.manufacture.bom = await fileText(eda.pcb_ManufactureData.getBomFile('Photo2PCB_BOM', 'csv'));
} catch (e) { out.manufacture.bom = { error: e.message }; }

return out;
