const all = await eda.pcb_PrimitiveAttribute.getAll();
const arr = Array.isArray(all) ? all : [];
const one = arr[1];
if (!one) return { empty: true };
let p = Object.getPrototypeOf(one), methods = [];
while (p && p !== Object.prototype) { for (const k of Object.getOwnPropertyNames(p)) if (typeof one[k]==='function') methods.push(k); p = Object.getPrototypeOf(p); }
methods = [...new Set(methods)];
const state = {};
for (const m of methods.filter(m=>/^getState_/.test(m))) { try { state[m] = one[m](); } catch(e) { state[m]='ERR'; } }
return { methods: methods.slice(0,40), state };
