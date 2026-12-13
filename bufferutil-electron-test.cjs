console.log('Electron version:', process.versions.electron);
console.log('Node ABI:', process.versions.modules);
console.log('N-API:', process.versions.napi);

const b = require('./node_modules/.pnpm/bufferutil@4.2.0/node_modules/bufferutil');

console.log('bufferutil loaded:', typeof b.mask === 'function' && typeof b.unmask === 'function');
console.log('exports:', Object.keys(b));
