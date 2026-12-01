class ReservationPolicy {
  constructor(purposes) { this.purposes = purposes; }

  allowsSlot() { return true; }

  allowsPurpose(purpose) { return Object.hasOwn(this.purposes, purpose); }
}

module.exports = ReservationPolicy;
