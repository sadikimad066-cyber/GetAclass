const { randomUUID } = require('node:crypto');
const Room = require('../models/Room');
const Reservation = require('../models/Reservation');
const timetable = require('../models/roomSchedule.json');
const EventPublisher = require('./observers/EventPublisher');
const StudentPolicy = require('./strategies/StudentPolicy');
const TeacherPolicy = require('./strategies/TeacherPolicy');

const events = new EventPublisher();
const policies = { etudiant: new StudentPolicy(), enseignant: new TeacherPolicy() };
const duration = 60;
const day = 24 * 60;
const schoolDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit',
});
const displayDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

function today() {
  const parts = Object.fromEntries(schoolDate.formatToParts().map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

function roleFor(user) { return user?.role === 'enseignant' ? 'enseignant' : 'etudiant'; }

function minutes(time) {
  if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function midnight(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return NaN;
  return parsed.getTime() / 60000;
}

function validateSelection(date, slot, role = 'etudiant') {
  if (!Number.isFinite(midnight(date))) return 'Choisissez une date valide.';
  if (date < today()) return 'Choisissez la date du jour ou une date ultérieure.';
  const start = minutes(slot);
  if (!Number.isFinite(start)) return 'Choisissez une heure de début valide.';
  return policies[role].timeError(start, duration);
}

function overlaps(start, end, otherStart, otherEnd) {
  return start < otherEnd && otherStart < end;
}

function availableRooms(date, slot, building = 'B') {
  const start = midnight(date) + minutes(slot);
  const end = start + duration;
  const confirmed = new Set();
  const blocked = new Set();

  for (const entry of timetable) {
    const base = midnight(entry.date);
    const opens = minutes(entry.start);
    const closes = minutes(entry.end);
    if (![base, opens, closes].every(Number.isFinite) || opens === closes) continue;
    const from = base + opens;
    const to = base + closes + (closes < opens ? day : 0);
    if (entry.type === 'available' && from <= start && end <= to) confirmed.add(entry.roomId);
    if ((entry.type === 'class' || entry.type === 'exam') && overlaps(start, end, from, to)) blocked.add(entry.roomId);
  }

  for (const record of Reservation.all()) {
    const bookedFrom = midnight(record.date) + minutes(record.slot);
    if (overlaps(start, end, bookedFrom, bookedFrom + duration)) blocked.add(record.roomId);
  }

  return Room.all().filter(room => room.building === building && confirmed.has(room.id) && !blocked.has(room.id));
}

// The availability check and save are synchronous in this in-memory implementation.
function create({ roomId, date, slot, user, purpose }) {
  if (!user?.id || !Object.hasOwn(policies, user.role)) return null;
  const policy = policies[user.role];
  if (!policy.allowsPurpose(purpose) || validateSelection(date, slot, user.role)) return null;
  const room = Room.find(roomId);
  if (!room || !availableRooms(date, slot, room.building).some(option => option.id === roomId)) return null;
  const record = Object.freeze({ id: randomUUID(), roomId, date, slot, userId: user.id, purpose });
  Reservation.save(record);
  events.publish();
  return record;
}

function cancel(id, userId) {
  const record = Reservation.find(id);
  if (!record || record.userId !== userId) return false;
  Reservation.remove(id);
  events.publish();
  return true;
}

function labelForDate(date) { return displayDate.format(new Date(`${date}T00:00:00Z`)); }

function labelForSlot(slot) {
  const start = minutes(slot);
  const end = start + duration;
  const label = value => `${Math.floor(value / 60)} h${value % 60 ? ' ' + String(value % 60).padStart(2, '0') : ''}`;
  return `${label(start)} – ${label(end % day)}${end >= day ? ' (le lendemain)' : ''}`;
}

function purposesFor(role) { return Object.values(policies[role].purposes); }

module.exports = { today, roleFor, validateSelection, labelForDate, labelForSlot, purposesFor, availableRooms, create, cancel, events };
