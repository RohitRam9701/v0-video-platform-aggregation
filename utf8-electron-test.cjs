const v = require('./node_modules/.pnpm/utf-8-validate@5.0.10/node_modules/utf-8-validate');

console.log('Electron version:', process.versions.electron);
console.log('Node ABI:', process.versions.modules);
console.log('N-API:', process.versions.napi);
console.log('utf-8-validate loaded:', typeof v === 'function');
console.log('Valid UTF-8 test:', v(Buffer.from('Hello World')));
console.log('Invalid UTF-8 test:', v(Buffer.from([0xFF])));
