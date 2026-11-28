class BroadcastObserver {
  constructor(connections) { this.connections = connections; }

  update() { this.connections.broadcast({ type: 'availability.changed' }); }
}

module.exports = BroadcastObserver;
