const keys = Object.keys(eda).filter(k => /pour/i.test(k));
const info = {};
for (const k of keys) {
  info[k] = { hasGetAll: typeof eda[k]?.getAll === 'function', methods: Object.keys(eda[k]||{}).filter(m=>/^(get|create|delete|modify)/.test(m)).slice(0,8) };
}
return info;
