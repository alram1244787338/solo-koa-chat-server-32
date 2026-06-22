const rooms = new Map();

const MAX_ROOM_NAME_LENGTH = 50;
const MAX_USERNAME_LENGTH = 30;

const createRoom = (roomId, roomName = roomId) => {
  if (!roomId || typeof roomId !== 'string') return false;
  const actualRoomName = (roomName || roomId).toString();
  if (actualRoomName.length > MAX_ROOM_NAME_LENGTH) return false;

  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      id: roomId,
      name: actualRoomName,
      users: new Map(),
      createdAt: Date.now(),
    });
  }
  return rooms.get(roomId);
};

const joinRoom = (roomId, ws, username, roomName = roomId) => {
  if (!username || typeof username !== 'string') return false;
  const actualUsername = username.toString();
  if (actualUsername.length > MAX_USERNAME_LENGTH) return false;

  const room = createRoom(roomId, roomName);
  if (!room) return false;

  room.users.set(ws, {
    username: actualUsername,
    joinedAt: Date.now(),
    lastHeartbeat: Date.now(),
  });
  return room;
};

const leaveRoom = (roomId, ws) => {
  const room = rooms.get(roomId);
  if (!room) return null;

  const userInfo = room.users.get(ws);
  room.users.delete(ws);

  if (room.users.size === 0) {
    rooms.delete(roomId);
  }

  return userInfo ? { ...userInfo, roomId } : null;
};

const getRoomUsers = (roomId) => {
  const room = rooms.get(roomId);
  if (!room) return [];
  return Array.from(room.users.values()).map((u) => ({
    username: u.username,
    joinedAt: u.joinedAt,
  }));
};

const getRoom = (roomId) => {
  return rooms.get(roomId) || null;
};

const getAllRooms = () => {
  return Array.from(rooms.values()).map((room) => ({
    id: room.id,
    name: room.name,
    userCount: room.users.size,
    createdAt: room.createdAt,
  }));
};

const broadcastToRoom = (roomId, message, excludeWs = null) => {
  const room = rooms.get(roomId);
  if (!room) return 0;

  const data = JSON.stringify(message);
  let count = 0;

  for (const ws of room.users.keys()) {
    if (ws !== excludeWs && ws.readyState === 1) {
      ws.send(data);
      count++;
    }
  }

  return count;
};

const getUserRoomId = (ws) => {
  for (const [roomId, room] of rooms.entries()) {
    if (room.users.has(ws)) {
      return roomId;
    }
  }
  return null;
};

const updateHeartbeat = (ws) => {
  for (const room of rooms.values()) {
    if (room.users.has(ws)) {
      const user = room.users.get(ws);
      user.lastHeartbeat = Date.now();
      return true;
    }
  }
  return false;
};

const cleanupInactiveUsers = (timeoutMs) => {
  const now = Date.now();
  const removed = [];

  for (const [roomId, room] of rooms.entries()) {
    for (const [ws, user] of room.users.entries()) {
      if (now - user.lastHeartbeat > timeoutMs) {
        room.users.delete(ws);
        removed.push({ ws, username: user.username, roomId });
        try {
          ws.close();
        } catch (e) {}
      }
    }
    if (room.users.size === 0) {
      rooms.delete(roomId);
    }
  }

  return removed;
};

const _clearAllForTesting = () => {
  rooms.clear();
};

module.exports = {
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomUsers,
  getRoom,
  getAllRooms,
  broadcastToRoom,
  getUserRoomId,
  updateHeartbeat,
  cleanupInactiveUsers,
  MAX_ROOM_NAME_LENGTH,
  MAX_USERNAME_LENGTH,
  _clearAllForTesting,
};
