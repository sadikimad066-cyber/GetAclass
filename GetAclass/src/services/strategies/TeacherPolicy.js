const ReservationPolicy = require('./ReservationPolicy');

class TeacherPolicy extends ReservationPolicy {
  constructor() { super({ cours: 'Cours', preparation: 'Préparation', examen: 'Examen', reunion: 'Réunion' }); }
}

module.exports = TeacherPolicy;
