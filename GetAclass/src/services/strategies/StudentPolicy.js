const ReservationPolicy = require('./ReservationPolicy');

class StudentPolicy extends ReservationPolicy {
  constructor() { super({ revision: 'Révision', conference: 'Conférence', reunion: 'Réunion' }); }

  allowsSlot(slot) { return slot.period === 'evening'; }
}

module.exports = StudentPolicy;
