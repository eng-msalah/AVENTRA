/** Mark a socket alive again when it answers the WebSocket protocol ping. */
export function trackWebSocketPong(ws) {
  ws.on('pong', () => {
    ws._isAlive = true;
  });
}
