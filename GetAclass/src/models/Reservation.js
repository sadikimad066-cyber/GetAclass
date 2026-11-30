const records = new Map();

module.exports = class Reservation {
  static find(id) { return records.get(id); }
  static save(record) { records.set(record.id, record); }
  static remove(id) { records.delete(id); }
  static all() { return [...records.values()]; }
  static forUser(userId) { return this.all().filter(record => record.userId === userId); }
};
