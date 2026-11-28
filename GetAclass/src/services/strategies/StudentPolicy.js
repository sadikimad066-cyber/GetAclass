const ReservationPolicy = require('./ReservationPolicy');

class StudentPolicy extends ReservationPolicy {
  constructor() { super({ revision: 'Révision', conference: 'Conférence', reunion: 'Réunion' }); }

  timeError(start, duration) {
    const eveningStart = 17 * 60;
    const overnightEnd = 2 * 60;
    const startInEvening = start >= eveningStart;
    const endLimit = startInEvening ? 24 * 60 + overnightEnd : overnightEnd;
    if ((!startInEvening && start >= overnightEnd) || start + duration > endLimit) {
      return 'Les étudiants peuvent réserver de 17 h à 2 h le lendemain.';
    }
    return null;
  }
}

module.exports = StudentPolicy;
