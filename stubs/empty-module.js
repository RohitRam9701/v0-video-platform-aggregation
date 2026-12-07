// Empty stub used to satisfy bundlers for Node-only packages that GramJS
// pulls in transitively (node-localstorage → write-file-atomic → graceful-fs).
// OmniVid uses GramJS with a StringSession in the browser, so these Node
// filesystem paths are never exercised — the stub keeps the client bundle
// building without the `fs` module.
module.exports = {};
module.exports.default = {};
