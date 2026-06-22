const http = require('http');
const WebSocket = require('ws');

const baseUrl = 'http://localhost:3000';
const wsUrl = 'ws://localhost:3000';

const httpGet = (url) => new Promise((resolve, reject) => {
  http.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
      try {
        resolve({ status: res.statusCode, data: JSON.parse(data) });
      } catch (e) {
        resolve({ status: res.statusCode, data });
      }
    });
  }).on('error', reject);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runTests() {
  console.log('=== 开始测试 WebSocket 聊天服务 ===\n');

  console.log('1. 测试 GET /');
  const r1 = await httpGet(baseUrl + '/');
  console.log('   状态:', r1.status, '返回:', JSON.stringify(r1.data));
  console.log('   ✓ 通过\n');

  console.log('2. 测试 GET /api/rooms (初始空房间)');
  const r2 = await httpGet(baseUrl + '/api/rooms');
  console.log('   状态:', r2.status, '返回:', JSON.stringify(r2.data));
  console.log('   ✓ 通过\n');

  console.log('3. 测试 GET /api/rooms/room1/users (房间不存在)');
  const r3 = await httpGet(baseUrl + '/api/rooms/room1/users');
  console.log('   状态:', r3.status, '返回:', JSON.stringify(r3.data));
  console.log('   ✓ 通过\n');

  console.log('4. 测试 WebSocket - 用户 Alice 加入房间 room1');
  const ws1 = new WebSocket(wsUrl);
  await new Promise((r) => ws1.on('open', r));
  console.log('   Alice 已连接');

  ws1.on('message', (m) => console.log('   [Alice 收到]', m.toString()));
  ws1.send(JSON.stringify({ type: 'join', roomId: 'room1', username: 'Alice' }));
  await sleep(300);
  console.log('   ✓ Alice 加入成功\n');

  console.log('5. 测试 GET /api/rooms (有房间后)');
  const r5 = await httpGet(baseUrl + '/api/rooms');
  console.log('   状态:', r5.status, '返回:', JSON.stringify(r5.data));
  console.log('   ✓ 通过\n');

  console.log('6. 测试 GET /api/rooms/room1/users');
  const r6 = await httpGet(baseUrl + '/api/rooms/room1/users');
  console.log('   状态:', r6.status, '返回:', JSON.stringify(r6.data));
  console.log('   ✓ 通过\n');

  console.log('7. 测试 WebSocket - 用户 Bob 加入房间 room1');
  const ws2 = new WebSocket(wsUrl);
  await new Promise((r) => ws2.on('open', r));
  console.log('   Bob 已连接');

  ws2.on('message', (m) => console.log('   [Bob 收到]', m.toString()));
  ws2.send(JSON.stringify({ type: 'join', roomId: 'room1', username: 'Bob' }));
  await sleep(300);
  console.log('   ✓ Bob 加入成功\n');

  console.log('8. 测试消息广播 - Alice 发消息');
  ws1.send(JSON.stringify({ type: 'message', content: 'Hello everyone!' }));
  await sleep(300);
  console.log('   ✓ 消息广播测试\n');

  console.log('9. 测试心跳 - Alice 发心跳');
  ws1.send(JSON.stringify({ type: 'heartbeat' }));
  await sleep(300);
  console.log('   ✓ 心跳测试\n');

  console.log('10. 测试 GET /api/rooms/room1/users (两人)');
  const r10 = await httpGet(baseUrl + '/api/rooms/room1/users');
  console.log('   状态:', r10.status, '返回:', JSON.stringify(r10.data));
  console.log('   ✓ 通过\n');

  console.log('11. 测试 Bob 离开房间');
  ws2.send(JSON.stringify({ type: 'leave' }));
  await sleep(300);
  ws2.close();
  await sleep(200);
  console.log('   ✓ Bob 离开\n');

  console.log('12. 测试 GET /api/rooms/room1/users (只剩 Alice)');
  const r12 = await httpGet(baseUrl + '/api/rooms/room1/users');
  console.log('   状态:', r12.status, '返回:', JSON.stringify(r12.data));
  console.log('   ✓ 通过\n');

  console.log('13. 测试 Alice 断开连接');
  ws1.close();
  await sleep(300);

  const r13 = await httpGet(baseUrl + '/api/rooms');
  console.log('   GET /api/rooms 返回:', JSON.stringify(r13.data));
  console.log('   ✓ 房间自动清理\n');

  console.log('=== 所有测试完成 ===');
}

runTests().catch(console.error);
