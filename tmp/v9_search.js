const groups = await eda.lib_Device.batchSearchDevices({
  queries: [
    { wd: '1k 0603 电阻 基础', limit: 2 },
    { wd: 'LED 0805 红 基础', limit: 2 },
    { wd: '3296W 电位器 10k', limit: 2 },
    { wd: '拨动开关 2位', limit: 2 },
    { wd: '排针 1x3 2.54', limit: 2 },
    { wd: '10k 0603 电阻 基础', limit: 2 }
  ]
});
const out = [];
for (const g of (Array.isArray(groups)?groups:[])) {
  out.push({
    wd: g.wd, total: g.total,
    items: (g.devices||[]).slice(0,2).map(d => ({
      name: d.name,
      title: d.displayTitle,
      uuid: d.uuid,
      libUuid: d.libraryUuid,
      supplier: d.supplierPart || d.supplierId || d.params?.['Supplier Part'],
      symbol: d.symbol ? d.symbol.displayTitle : null,
      footprint: d.footprint ? d.footprint.displayTitle : null
    }))
  });
}
return out;
