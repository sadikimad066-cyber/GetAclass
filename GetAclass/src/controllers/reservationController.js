const Room = require('../models/Room');
const reservations = require('../services/reservationService');

const text = value => (typeof value === 'string' ? value : '');

// Builds everything the reservation page needs from the submitted fields:
// 1. search form (building, date, slot)  2. free rooms for that slot + reason  3. confirmation (POST).
function reservePage(req, fields, error = '') {
  const role = reservations.roleFor(req.session.user);
  const selectedRoom = Room.find(fields.room);
  const building = selectedRoom?.building || (Room.buildings.includes(fields.building) ? fields.building : 'B');
  const data = {
    title: 'Réserver une salle', role, purposes: reservations.purposesFor(role),
    buildings: Room.buildings, today: reservations.today(),
    fields: { ...fields, building }, searched: false, rooms: [], dateLabel: '', slotLabel: '', error,
  };
  if (!fields.date && !fields.slot && !fields.room) return data;

  const selectionError = reservations.validateSelection(fields.date, fields.slot, role);
  if (selectionError) return { ...data, error: data.error || selectionError };

  data.searched = true;
  data.rooms = reservations.availableRooms(fields.date, fields.slot, building);
  data.dateLabel = reservations.labelForDate(fields.date);
  data.slotLabel = reservations.labelForSlot(fields.slot);
  if (fields.room && !data.rooms.some(room => room.id === fields.room)) {
    data.fields.room = '';
    data.error ||= selectedRoom
      ? `La ${selectedRoom.name} n’est pas disponible pour ce créneau. Choisissez une autre salle libre.`
      : 'Choisissez une salle du catalogue.';
  }
  return data;
}

function fieldsFrom(source) {
  return {
    building: text(source.building), date: text(source.date), slot: text(source.slot),
    room: text(source.room), purpose: text(source.purpose),
  };
}

// One-time message shown on the next page (Post/Redirect/Get).
function flash(req, type, message) { req.session.flash = { type, message }; }

function describe(record) {
  const room = Room.find(record.roomId);
  return `${room.name}, ${reservations.labelForDate(record.date)}, ${reservations.labelForSlot(record.slot)}`;
}

module.exports = {
  // GET /reserve?building=&date=&slot=&room= - search a slot, list free rooms, choose one
  newForm(req, res) {
    const data = reservePage(req, fieldsFrom(req.query));
    res.set('Cache-Control', 'no-store');
    return res.status(data.error ? 400 : 200).render('pages/reserve', data);
  },

  // POST /reserve - the service validates (Strategy), saves atomically, then publishes the event (Observer)
  create(req, res) {
    const fields = fieldsFrom(req.body);
    if (!fields.room) {
      return res.status(400).render('pages/reserve', reservePage(req, fields, 'Choisissez une salle libre.'));
    }
    const result = reservations.create({
      roomId: fields.room, date: fields.date, slot: fields.slot, purpose: fields.purpose, user: req.session.user,
    });
    if (result.error) return res.status(result.status).render('pages/reserve', reservePage(req, fields, result.error));

    flash(req, 'success', `Réservation confirmée : ${describe(result.reservation)}.`);
    return res.redirect('/my-reservations');
  },

  // GET /my-reservations - upcoming reservations of the logged-in user
  mine(req, res) {
    const message = req.session.flash || null;
    delete req.session.flash;
    res.set('Cache-Control', 'no-store');
    res.render('pages/my-reservations', {
      title: 'Mes réservations',
      reservations: reservations.upcomingFor(req.session.user.id),
      message,
    });
  },

  // POST /reservations/:id/cancel - only the owner can cancel (checked by the service)
  cancel(req, res) {
    const result = reservations.cancel(req.params.id, req.session.user.id);
    if (result.error) flash(req, 'error', result.error);
    else flash(req, 'success', `Réservation annulée : ${describe(result.reservation)}.`);
    return res.redirect('/my-reservations');
  },
};
