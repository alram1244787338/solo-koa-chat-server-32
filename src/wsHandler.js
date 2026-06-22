const {
  joinRoom,
  leaveRoom,
  broadcastToRoom,
  getRoomUsers,
  updateHeartbeat,
  cleanupInactiveUsers,
  getRoom,
  getUserRoomId,
} = require('./utils/room');

const HEARTBEAT_CHECK_INTERVAL = 30000;
const HEARTBEAT_TIMEOUT = 60000;

const MAX_ROOM_NAME_LENGTH = 50;
const MAX_USERNAME_LENGTH = 30;

const handleJoin = (ws, data) => {
  const { roomId, roomName, username } = data;
  if (!roomId || !username) {
    ws.send(JSON.stringify({ type: 'error', message: 'roomId and username are required' }));
    return;
  }

  const actualRoomName = (roomName || roomId).toString();
  const actualUsername = username.toString();

  if (actualRoomName.length > MAX_ROOM_NAME_LENGTH) {
    ws.send(JSON.stringify({ type: 'error', message: `roomName too long (max ${MAX_ROOM_NAME_LENGTH})` }));
    return;
  }
  if (actualUsername.length > MAX_USERNAME_LENGTH) {
    ws.send(JSON.stringify({ type: 'error', message: `username too long (max ${MAX_USERNAME_LENGTH})` }));
    return;
  }

  const room = joinRoom(roomId, ws, actualUsername, actualRoomName);
  if (!room) {
    ws.send(JSON.stringify({ type: 'error', message: 'Invalid room or username' }));
    return;
  }

  ws.send(JSON.stringify({
    type: 'joined',
    roomId,
    username: actualUsername,
    users: getRoomUsers(roomId),
    timestamp: Date.now(),
  }));

  broadcastToRoom(roomId, {
    type: 'system',
    action: 'user_join',
    roomId,
    username: actualUsername,
    users: getRoomUsers(roomId),
    message: `${actualUsername} 加入了房间`,
    timestamp: Date.now(),
  }, ws);

  console.log(`[WS] ${actualUsername} joined room ${roomId}`);
};

const handleLeave = (ws, data) => {
  const { roomId } = data;
  const actualRoomId = roomId || getUserRoomId(ws);

  if (!actualRoomId) {
    ws.send(JSON.stringify({ type: 'error', message: 'Not in any room' }));
    return;
  }

  const userInfo = leaveRoom(actualRoomId, ws);
  if (!userInfo) return;

  ws.send(JSON.stringify({
    type: 'left',
    roomId: actualRoomId,
    username: userInfo.username,
    timestamp: Date.now(),
  }));

  broadcastToRoom(actualRoomId, {
    type: 'system',
    action: 'user_leave',
    roomId: actualRoomId,
    username: userInfo.username,
    users: getRoomUsers(actualRoomId),
    message: `${userInfo.username} 离开了房间`,
    timestamp: Date.now(),
  });

  console.log(`[WS] ${userInfo.username} left room ${actualRoomId}`);
};

const handleMessage = (ws, data) => {
  const { roomId, content } = data;
  const actualRoomId = roomId || getUserRoomId(ws);

  if (!actualRoomId) {
    ws.send(JSON.stringify({ type: 'error', message: 'Not in any room' }));
    return;
  }

  const room = getRoom(actualRoomId);
  if (!room || !room.users.has(ws)) {
    ws.send(JSON.stringify({ type: 'error', message: 'Join a room first' }));
    return;
  }

  const user = room.users.get(ws);
  const message = {
    type: 'message',
    username: user.username,
    content,
    timestamp: Date.now(),
  };

  broadcastToRoom(actualRoomId, message, ws);
  ws.send(JSON.stringify({ ...message, self: true }));
};

const handleHeartbeat = (ws) => {
  if (updateHeartbeat(ws)) {
    ws.send(JSON.stringify({ type: 'heartbeat_ack', timestamp: Date.now() }));
  }
};

const handleConnection = (ws) => {
  console.log('[WS] New client connected');

  ws.on('message', (rawMessage) => {
    try {
      const data = JSON.parse(rawMessage.toString());
      const { type } = data;

      switch (type) {
        case 'join':
          handleJoin(ws, data);
          break;
        case 'leave':
          handleLeave(ws, data);
          break;
        case 'message':
          handleMessage(ws, data);
          break;
        case 'heartbeat':
          handleHeartbeat(ws);
          break;
        default:
          ws.send(JSON.stringify({ type: 'error', message: `Unknown type: ${type}` }));
      }
    } catch (err) {
      try {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      } catch (sendErr) {}
    }
  });

  ws.on('close', () => {
    console.log('[WS] Client disconnected');
    const roomId = getUserRoomId(ws);
    if (roomId) {
      const userInfo = leaveRoom(roomId, ws);
      if (userInfo) {
        broadcastToRoom(roomId, {
          type: 'system',
          action: 'user_leave',
          roomId,
          username: userInfo.username,
          users: getRoomUsers(roomId),
          message: `${userInfo.username} 离开了房间`,
          timestamp: Date.now(),
        });
      }
    }
  });

  ws.on('error', (err) => {
    console.error('[WS] Error:', err.message);
    const roomId = getUserRoomId(ws);
    if (roomId) {
      const userInfo = leaveRoom(roomId, ws);
      if (userInfo) {
        broadcastToRoom(roomId, {
          type: 'system',
          action: 'user_leave',
          roomId,
          username: userInfo.username,
          users: getRoomUsers(roomId),
          message: `${userInfo.username} 离开了房间`,
          timestamp: Date.now(),
        });
      }
    }
    try {
      ws.close();
    } catch (closeErr) {}
  });
};

const startHeartbeatChecker = (wss) => {
  setInterval(() => {
    const removed = cleanupInactiveUsers(HEARTBEAT_TIMEOUT);
    removed.forEach(({ username, roomId }) => {
      broadcastToRoom(roomId, {
        type: 'system',
        action: 'user_timeout',
        roomId,
        username,
        users: getRoomUsers(roomId),
        message: `${username} 因心跳超时被断开`,
        timestamp: Date.now(),
      });
      console.log(`[WS] ${username} timed out in room ${roomId}`);
    });
  }, HEARTBEAT_CHECK_INTERVAL);
};

module.exports = {
  handleConnection,
  startHeartbeatChecker,
};
