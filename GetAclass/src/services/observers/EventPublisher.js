const { EventEmitter } = require('node:events');

class EventPublisher extends EventEmitter {
  subscribe(observer) {
    const listener = () => observer.update();
    this.on('reservationChanged', listener);
    return () => this.off('reservationChanged', listener);
  }

  publish() { this.emit('reservationChanged'); }
}

module.exports = EventPublisher;
