const poured = await eda.pcb_PrimitivePoured.getAll();
const arr = Array.isArray(poured) ? poured : [];
const one = arr[0];
if (!one) return { empty: true };
const proto = Object.getPrototypeOf(one);
const methods = [];
let p = proto;
while (p && p !== Object.prototype) {
  for (const k of Object.getOwnPropertyNames(p)) if (typeof one[k] === 'function') methods.push(k);
  p = Object.getPrototypeOf(p);
}
const state = {};
for (const k of methods.filter(m => /^getState_/.test(m))) {
  try { state[k] = one[k](); } catch(e) { state[k] = 'ERR'; }
}
return { methods: [...new Set(methods)].slice(0, 40), state };
