const { EventEmitter } = require('node:events');

class EventPublisher extends EventEmitter {
  subscribe(observer) {
    const listener = event => observer.update(event);
    this.on('reservationChanged', listener);
    return () => this.off('reservationChanged', listener);
  }

  // event: { type: 'reservation.created' | 'reservation.cancelled', reservation }
  publish(event) { this.emit('reservationChanged', event); }
}

module.exports = EventPublisher;
