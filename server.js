const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const http = require('http');
const { WebSocketServer } = require('ws');

const app = new Koa();

const router = require('./src/routes');
const middleware = require('./src/middleware');
const { handleConnection, startHeartbeatChecker } = require('./src/wsHandler');

app.use(bodyParser());

middleware.forEach((mw) => app.use(mw));

app.use(router.routes()).use(router.allowedMethods());

const PORT = process.env.PORT || 3000;

const server = http.createServer(app.callback());

const wss = new WebSocketServer({ server });

wss.on('connection', handleConnection);

startHeartbeatChecker(wss);

server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`WebSocket is ready on ws://localhost:${PORT}`);
});

module.exports = { app, server, wss };
