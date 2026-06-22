const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');
const http = require('http');
const { WebSocketServer } = require('ws');

const app = new Koa();
const router = new Router();

const routes = require('./src/routes');
const middleware = require('./src/middleware');

app.use(bodyParser());

middleware.forEach((mw) => app.use(mw));

router.use('/', routes.routes(), routes.allowedMethods());

app.use(router.routes()).use(router.allowedMethods());

const PORT = process.env.PORT || 3000;

const server = http.createServer(app.callback());

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.on('message', (message) => {});
  ws.on('close', () => {});
});

server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

module.exports = { app, server, wss };
