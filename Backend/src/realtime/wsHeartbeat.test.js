import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { trackWebSocketPong } from './wsHeartbeat.js';

test('a protocol pong marks a heartbeat-tracked socket alive', () => {
  const ws = new EventEmitter();
  ws._isAlive = false;

  trackWebSocketPong(ws);
  ws.emit('pong');

  assert.equal(ws._isAlive, true);
});

test('non-pong socket events do not mark a connection alive', () => {
  const ws = new EventEmitter();
  ws._isAlive = false;

  trackWebSocketPong(ws);
  ws.emit('message', Buffer.from('not a heartbeat response'));

  assert.equal(ws._isAlive, false);
});
