const Router = require('@koa/router');
const { getAllRooms, getRoomUsers, getRoom } = require('../utils/room');

const router = new Router();

router.get('/', (ctx) => {
  ctx.body = { message: 'ok' };
});

router.get('/api/rooms', (ctx) => {
  ctx.body = {
    code: 0,
    message: 'success',
    data: getAllRooms(),
  };
});

router.get('/api/rooms/:roomId/users', (ctx) => {
  const { roomId } = ctx.params;
  const room = getRoom(roomId);

  if (!room) {
    ctx.status = 404;
    ctx.body = {
      code: 404,
      message: 'Room not found',
      data: null,
    };
    return;
  }

  ctx.body = {
    code: 0,
    message: 'success',
    data: {
      roomId,
      roomName: room.name,
      users: getRoomUsers(roomId),
    },
  };
});

module.exports = router;
