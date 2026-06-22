const {
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomUsers,
  getRoom,
  getAllRooms,
  getUserRoomId,
  updateHeartbeat,
  cleanupInactiveUsers,
  MAX_ROOM_NAME_LENGTH,
  MAX_USERNAME_LENGTH,
  _clearAllForTesting,
} = require('../room');

const makeMockWs = () => ({ readyState: 1, send: jest.fn(), close: jest.fn() });

describe('room.js - 纯函数测试', () => {
  beforeEach(() => {
    _clearAllForTesting();
  });

  afterEach(() => {
    _clearAllForTesting();
  });

  describe('createRoom', () => {
    test('正常创建房间', () => {
      const room = createRoom('room1', '我的房间');
      expect(room).not.toBe(false);
      expect(room.id).toBe('room1');
      expect(room.name).toBe('我的房间');
      expect(room.users.size).toBe(0);
    });

    test('默认 roomName 等于 roomId', () => {
      const room = createRoom('default-room');
      expect(room.name).toBe('default-room');
    });

    test('重复创建返回同一个房间', () => {
      const r1 = createRoom('same');
      const r2 = createRoom('same');
      expect(r1).toBe(r2);
    });

    test('roomId 为空返回 false', () => {
      expect(createRoom('')).toBe(false);
      expect(createRoom(null)).toBe(false);
      expect(createRoom(undefined)).toBe(false);
    });

    test('roomName 超过 50 字符返回 false', () => {
      const longName = 'a'.repeat(MAX_ROOM_NAME_LENGTH + 1);
      expect(createRoom('room-x', longName)).toBe(false);
    });

    test('roomName 等于 50 字符正常', () => {
      const okName = 'a'.repeat(MAX_ROOM_NAME_LENGTH);
      const room = createRoom('room-50', okName);
      expect(room).not.toBe(false);
      expect(room.name).toBe(okName);
    });
  });

  describe('joinRoom', () => {
    test('正常加入房间', () => {
      const ws = makeMockWs();
      const room = joinRoom('chat1', ws, 'Alice');
      expect(room).not.toBe(false);
      expect(room.id).toBe('chat1');
      expect(room.users.has(ws)).toBe(true);
      expect(room.users.get(ws).username).toBe('Alice');
    });

    test('username 为空返回 false', () => {
      const ws = makeMockWs();
      expect(joinRoom('r1', ws, '')).toBe(false);
      expect(joinRoom('r1', ws, null)).toBe(false);
    });

    test('username 超过 30 字符返回 false', () => {
      const ws = makeMockWs();
      const longUser = 'a'.repeat(MAX_USERNAME_LENGTH + 1);
      expect(joinRoom('r1', ws, longUser)).toBe(false);
    });

    test('username 等于 30 字符正常', () => {
      const ws = makeMockWs();
      const okUser = 'a'.repeat(MAX_USERNAME_LENGTH);
      const room = joinRoom('r1', ws, okUser);
      expect(room).not.toBe(false);
      expect(room.users.get(ws).username).toBe(okUser);
    });

    test('roomName 超长通过 joinRoom 传入时返回 false', () => {
      const ws = makeMockWs();
      const longName = 'x'.repeat(MAX_ROOM_NAME_LENGTH + 1);
      expect(joinRoom('r-long', ws, 'Bob', longName)).toBe(false);
    });

    test('多人加入同房间', () => {
      const ws1 = makeMockWs();
      const ws2 = makeMockWs();
      joinRoom('multi', ws1, 'A');
      joinRoom('multi', ws2, 'B');
      const users = getRoomUsers('multi');
      expect(users).toHaveLength(2);
      expect(users.map((u) => u.username)).toEqual(expect.arrayContaining(['A', 'B']));
    });
  });

  describe('leaveRoom', () => {
    test('正常离开房间', () => {
      const ws = makeMockWs();
      joinRoom('leave1', ws, 'Alice');
      const info = leaveRoom('leave1', ws);
      expect(info).not.toBeNull();
      expect(info.username).toBe('Alice');
      expect(info.roomId).toBe('leave1');
      expect(getRoomUsers('leave1')).toEqual([]);
    });

    test('最后一个人离开后房间被删除', () => {
      const ws = makeMockWs();
      joinRoom('del1', ws, 'X');
      leaveRoom('del1', ws);
      expect(getRoom('del1')).toBeNull();
      expect(getAllRooms().find((r) => r.id === 'del1')).toBeUndefined();
    });

    test('房间不存在返回 null', () => {
      expect(leaveRoom('notexist', makeMockWs())).toBeNull();
    });

    test('ws 不在该房间返回 null', () => {
      const ws1 = makeMockWs();
      const ws2 = makeMockWs();
      joinRoom('diff', ws1, 'A');
      expect(leaveRoom('diff', ws2)).toBeNull();
    });
  });

  describe('getRoomUsers', () => {
    test('房间不存在返回空数组', () => {
      expect(getRoomUsers('nope')).toEqual([]);
    });

    test('返回用户列表包含 username 和 joinedAt', () => {
      const ws = makeMockWs();
      const before = Date.now();
      joinRoom('users1', ws, 'Charlie');
      const users = getRoomUsers('users1');
      expect(users).toHaveLength(1);
      expect(users[0].username).toBe('Charlie');
      expect(typeof users[0].joinedAt).toBe('number');
      expect(users[0].joinedAt).toBeGreaterThanOrEqual(before);
    });
  });

  describe('getRoom / getAllRooms', () => {
    test('getRoom 不存在时返回 null', () => {
      expect(getRoom('nope')).toBeNull();
    });

    test('getAllRooms 初始为空', () => {
      expect(getAllRooms()).toEqual([]);
    });

    test('getAllRooms 返回房间概要信息', () => {
      const ws = makeMockWs();
      joinRoom('summary', ws, 'A', '房间一');
      const list = getAllRooms();
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({
        id: 'summary',
        name: '房间一',
        userCount: 1,
      });
      expect(typeof list[0].createdAt).toBe('number');
    });
  });

  describe('getUserRoomId', () => {
    test('用户不在任何房间返回 null', () => {
      expect(getUserRoomId(makeMockWs())).toBeNull();
    });

    test('返回用户所在房间 id', () => {
      const ws = makeMockWs();
      joinRoom('myroom', ws, 'Z');
      expect(getUserRoomId(ws)).toBe('myroom');
    });
  });

  describe('updateHeartbeat', () => {
    test('不在房间返回 false', () => {
      expect(updateHeartbeat(makeMockWs())).toBe(false);
    });

    test('在房间时更新 lastHeartbeat', () => {
      const ws = makeMockWs();
      joinRoom('hb', ws, 'HB');
      const room = getRoom('hb');
      const old = room.users.get(ws).lastHeartbeat;
      jest.useFakeTimers().setSystemTime(old + 5000);
      const result = updateHeartbeat(ws);
      jest.useRealTimers();
      expect(result).toBe(true);
      expect(room.users.get(ws).lastHeartbeat).toBe(old + 5000);
    });
  });

  describe('cleanupInactiveUsers', () => {
    test('无超时用户返回空数组', () => {
      const ws = makeMockWs();
      joinRoom('active', ws, 'A');
      const removed = cleanupInactiveUsers(100000);
      expect(removed).toEqual([]);
      expect(getRoom('active')).not.toBeNull();
    });

    test('超时用户被移除并关闭连接', () => {
      const ws = makeMockWs();
      joinRoom('timeout', ws, 'Bad');
      const room = getRoom('timeout');
      room.users.get(ws).lastHeartbeat = Date.now() - 200000;
      const removed = cleanupInactiveUsers(60000);
      expect(removed).toHaveLength(1);
      expect(removed[0].username).toBe('Bad');
      expect(removed[0].roomId).toBe('timeout');
      expect(ws.close).toHaveBeenCalled();
      expect(getRoom('timeout')).toBeNull();
    });
  });
});
