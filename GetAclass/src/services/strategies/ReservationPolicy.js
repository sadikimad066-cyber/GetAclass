class ReservationPolicy {
  constructor(purposes) { this.purposes = purposes; }

  timeError() { return null; }

  allowsPurpose(purpose) { return Object.hasOwn(this.purposes, purpose); }
}

module.exports = ReservationPolicy;
