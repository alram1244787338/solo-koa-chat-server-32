const request = require('supertest');
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const router = require('../index');
const middleware = require('../../middleware');
const { joinRoom, leaveRoom, _clearAllForTesting } = require('../../utils/room');

const makeApp = () => {
  const app = new Koa();
  app.use(bodyParser());
  middleware.forEach((mw) => app.use(mw));
  app.use(router.routes()).use(router.allowedMethods());
  return app.callback();
};

const makeMockWs = () => ({ readyState: 1, send: jest.fn(), close: jest.fn() });

describe('HTTP API 测试 (supertest)', () => {
  let app;

  beforeEach(() => {
    _clearAllForTesting();
    app = makeApp();
  });

  afterEach(() => {
    _clearAllForTesting();
  });

  describe('GET /', () => {
    test('返回 { message: "ok" }', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ message: 'ok' });
    });
  });

  describe('GET /api/rooms', () => {
    test('初始返回空数组', async () => {
      const res = await request(app).get('/api/rooms');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        code: 0,
        message: 'success',
        data: [],
      });
    });

    test('有用户加入后返回房间列表', async () => {
      const ws = makeMockWs();
      joinRoom('chat-room', ws, 'Alice', '聊天室');
      const res = await request(app).get('/api/rooms');
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({
        id: 'chat-room',
        name: '聊天室',
        userCount: 1,
      });
    });

    test('多个房间正确返回', async () => {
      joinRoom('r1', makeMockWs(), 'A');
      joinRoom('r2', makeMockWs(), 'B');
      joinRoom('r2', makeMockWs(), 'C');
      const res = await request(app).get('/api/rooms');
      expect(res.body.data).toHaveLength(2);
      const map = Object.fromEntries(res.body.data.map((r) => [r.id, r]));
      expect(map.r1.userCount).toBe(1);
      expect(map.r2.userCount).toBe(2);
    });
  });

  describe('GET /api/rooms/:roomId/users', () => {
    test('房间不存在返回 404', async () => {
      const res = await request(app).get('/api/rooms/notexist/users');
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        code: 404,
        message: 'Room not found',
        data: null,
      });
    });

    test('返回房间信息和用户列表', async () => {
      const ws1 = makeMockWs();
      const ws2 = makeMockWs();
      joinRoom('party', ws1, 'Alice', '派对房');
      joinRoom('party', ws2, 'Bob');
      const res = await request(app).get('/api/rooms/party/users');
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.roomId).toBe('party');
      expect(res.body.data.roomName).toBe('派对房');
      expect(res.body.data.users).toHaveLength(2);
      expect(res.body.data.users.map((u) => u.username)).toEqual(
        expect.arrayContaining(['Alice', 'Bob'])
      );
    });

    test('用户离开后列表更新', async () => {
      const ws1 = makeMockWs();
      const ws2 = makeMockWs();
      joinRoom('leave-test', ws1, 'A');
      joinRoom('leave-test', ws2, 'B');
      leaveRoom('leave-test', ws1);
      const res = await request(app).get('/api/rooms/leave-test/users');
      expect(res.body.data.users).toHaveLength(1);
      expect(res.body.data.users[0].username).toBe('B');
    });

    test('所有人离开后房间删除，404', async () => {
      const ws = makeMockWs();
      joinRoom('empty', ws, 'X');
      leaveRoom('empty', ws);
      const res = await request(app).get('/api/rooms/empty/users');
      expect(res.status).toBe(404);
    });
  });
});
