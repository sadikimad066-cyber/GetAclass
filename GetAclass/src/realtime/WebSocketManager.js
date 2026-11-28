const { WebSocket, WebSocketServer } = require('ws');

class WebSocketManager {
  attach(server) {
    if (this.connections) return;
    const connections = new WebSocketServer({ server, path: '/ws/availability', maxPayload: 1024 });
    this.connections = connections;
    connections.on('connection', client => client.on('error', () => client.terminate()));
    server.once('close', () => {
      connections.close();
      this.connections = null;
    });
  }

  broadcast(message) {
    const payload = JSON.stringify(message);
    for (const client of this.connections?.clients || []) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  }
}

module.exports = new WebSocketManager();
