const buildings = ['B', 'D'];
const labs = ['CC 01', 'CC 02', 'CC 03', 'CC 04'];
const rooms = [1, 2].flatMap(floor => Array.from({ length: 27 }, (_, index) => {
  const number = floor * 100 + index + 1;
  return Object.freeze({ id: `b${number}`, name: `Salle ${number}`, building: 'B', floor });
}));

class Room {
  static get buildings() { return [...buildings]; }
  static get labs() { return [...labs]; }
  static all() { return [...rooms]; }
  static find(id) { return rooms.find(room => room.id === id); }
}

module.exports = Room;
