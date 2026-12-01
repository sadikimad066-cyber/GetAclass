const { randomUUID } = require('node:crypto');
const Room = require('../models/Room');
const Reservation = require('../models/Reservation');
const officialTimetable = require('../models/roomSchedule.json');
const demoSchedule = require('../models/demoSchedule');
const openWithoutTimetable = officialTimetable.length === 0;
const timetable = !openWithoutTimetable && process.env.DEMO_SCHEDULE === '1'
  ? [...officialTimetable, ...demoSchedule()]
  : officialTimetable;
const bookingSlots = require('./bookingSlots');
const EventPublisher = require('./observers/EventPublisher');
const StudentPolicy = require('./strategies/StudentPolicy');
const TeacherPolicy = require('./strategies/TeacherPolicy');

const events = new EventPublisher();
const policies = { etudiant: new StudentPolicy(), enseignant: new TeacherPolicy() };
const day = 24 * 60;
const schoolDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit',
});
const displayDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

const schoolTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function today() {
  const parts = Object.fromEntries(schoolDate.formatToParts().map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

// Current school-local time, on the same minute scale as midnight(date) + minutes(slot).
function now() { return midnight(today()) + minutes(schoolTime.format(new Date())); }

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
  const selected = bookingSlots.find(slot);
  if (!selected) return 'Choisissez un créneau dans la liste.';
  if (!policies[role].allowsSlot(selected)) return 'Les créneaux de journée sont réservés aux enseignants.';
  if (midnight(date) + selected.start < now()) return 'Ce créneau est déjà commencé. Choisissez un horaire à venir.';
  return null;
}

function overlaps(start, end, otherStart, otherEnd) {
  return start < otherEnd && otherStart < end;
}

function reservationInterval(record) {
  const selected = bookingSlots.find(record.slot);
  // Older records stored only the start time and always lasted one hour.
  const start = midnight(record.date) + (selected?.start ?? minutes(record.slot));
  return { start, end: start + (selected?.duration ?? 60) };
}

function availableRooms(date, slot, building = 'B') {
  const selected = bookingSlots.find(slot);
  if (!selected) return [];
  const start = midnight(date) + selected.start;
  const end = start + selected.duration;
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
    const booked = reservationInterval(record);
    if (overlaps(start, end, booked.start, booked.end)) blocked.add(record.roomId);
  }

  return Room.all().filter(room => room.building === building && !blocked.has(room.id)
    && (openWithoutTimetable || confirmed.has(room.id)));
}

const fail = (status, error) => ({ status, error });

// Atomic operation: the availability check and the save run synchronously, with no await between
// them, so in this single Node process two simultaneous requests cannot both confirm the same slot.
// With a database, the check and the insert must run inside one transaction instead.
function create({ roomId, date, slot, user, purpose }) {
  if (!user?.id || !Object.hasOwn(policies, user.role)) return fail(403, 'Votre profil ne permet pas de réserver.');
  const policy = policies[user.role];
  if (!policy.allowsPurpose(purpose)) return fail(400, 'Choisissez un motif autorisé pour votre profil.');
  const selectionError = validateSelection(date, slot, user.role);
  if (selectionError) return fail(400, selectionError);
  const room = Room.find(roomId);
  if (!room) return fail(400, 'Choisissez une salle du catalogue.');
  if (!availableRooms(date, slot, room.building).some(option => option.id === roomId)) {
    return fail(409, 'Cette salle n’est plus disponible pour ce créneau. Choisissez un autre horaire ou une autre salle.');
  }
  const record = Object.freeze({ id: randomUUID(), roomId, date, slot, userId: user.id, role: user.role, purpose });
  Reservation.save(record);
  events.publish({ type: 'reservation.created', reservation: record });
  return { reservation: record };
}

// Only the owner can cancel, and only while the reservation has not ended.
function cancel(id, userId) {
  const record = Reservation.find(id);
  if (!record || record.userId !== userId) return fail(404, 'Réservation introuvable.');
  if (reservationInterval(record).end <= now()) return fail(409, 'Cette réservation est déjà terminée.');
  Reservation.remove(id);
  events.publish({ type: 'reservation.cancelled', reservation: record });
  return { reservation: record };
}

// Reservations of one user that have not ended yet, soonest first, ready for display.
function upcomingFor(userId) {
  const current = now();
  return Reservation.forUser(userId)
    .map(record => ({ record, ...reservationInterval(record) }))
    .filter(({ end }) => end > current)
    .sort((a, b) => a.start - b.start)
    .map(({ record, start }) => {
      const room = Room.find(record.roomId);
      return {
        id: record.id,
        room: room.name, building: room.building, floor: room.floor,
        date: labelForDate(record.date), slot: labelForSlot(record.slot),
        purpose: policies[record.role]?.purposes[record.purpose] || record.purpose,
        inProgress: start <= current,
      };
    });
}

function labelForDate(date) { return displayDate.format(new Date(`${date}T00:00:00Z`)); }

function slotDetails(date, slot) {
  const { start, end } = reservationInterval({ date, slot });
  const describe = minutes => {
    const datetime = new Date(minutes * 60000).toISOString().slice(0, 16);
    return { datetime, date: labelForDate(datetime.slice(0, 10)), time: datetime.slice(11) };
  };
  const begins = describe(start);
  const finishes = describe(end);
  return { begins, finishes, overnight: begins.date !== finishes.date };
}

function labelForSlot(slot) {
  const selected = bookingSlots.find(slot);
  if (selected) return selected.label;
  const start = minutes(slot);
  const end = start + 60;
  const label = value => `${Math.floor(value / 60)} h${value % 60 ? ' ' + String(value % 60).padStart(2, '0') : ''}`;
  return `${label(start)} – ${label(end % day)}${end >= day ? ' (le lendemain)' : ''}`;
}

function slotGroupsFor(role) { return bookingSlots.groupsFor(policies[role]); }

// Purposes allowed by the role's policy (Strategy), as { value, label } for the form.
function purposesFor(role) {
  return Object.entries(policies[role].purposes).map(([value, label]) => ({ value, label }));
}

module.exports = {
  today, roleFor, validateSelection, labelForDate, labelForSlot, slotDetails, purposesFor, slotGroupsFor,
  availableRooms, create, cancel, upcomingFor, events,
};
