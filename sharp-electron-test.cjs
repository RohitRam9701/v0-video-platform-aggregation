const sharp = require('./node_modules/.pnpm/sharp@0.34.5/node_modules/sharp');

console.log('Electron:', process.versions.electron);
console.log('Sharp version:', sharp.versions.sharp);
console.log('Sharp native module loaded:', typeof sharp === 'function');

sharp({
    create: {
        width: 2,
        height: 2,
        channels: 3,
        background: { r: 255, g: 0, b: 0 }
    }
})
.png()
.toBuffer()
.then(buffer => {
    console.log('Image processing successful:', buffer.length > 0);
})
.catch(error => {
    console.error('Sharp test failed:', error);
    process.exitCode = 1;
});
