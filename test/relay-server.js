// The relay on this computer for pages: bun test/relay-server.js <port> <origins>
require('./relay-local.js').start(+process.argv[2] || 8787, { ORIGINS: process.argv[3] }).then(s => console.log('relay on ' + s.url));
