// DEMO ONLY - used when DEMO_SCHEDULE=1 (see .env.example), never in production.
// Until the official timetable fills roomSchedule.json, this marks every room of building B
// as available from 08:00 to 02:00 the next day, from yesterday to two weeks ahead,
// so reservations can be tested in the browser.
const Room = require('./Room');

module.exports = function demoSchedule(days = 14) {
  const entries = [];
  for (let offset = -1; offset <= days; offset++) {
    const date = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    for (const room of Room.all()) entries.push({ roomId: room.id, date, start: '08:00', end: '02:00', type: 'available' });
  }
  return entries;
};
