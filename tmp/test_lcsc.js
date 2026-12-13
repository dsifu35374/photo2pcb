const r = await eda.lib_Device.getByLcscIds('C46749');
return { ok: !!r, keys: r ? Object.keys(r).slice(0, 12) : [], sample: r ? JSON.stringify(r).slice(0, 500) : '' };
