const Room = require('../models/Room');
const reservations = require('../services/reservationService');

const text = value => (typeof value === 'string' ? value : '');

function reservePage(req, fields) {
  const role = reservations.roleFor(req.session.user);
  const selectedRoom = Room.find(fields.room);
  const selectionError = reservations.validateSelection(fields.date, fields.slot, role);
  const filters = new URLSearchParams();
  const building = selectedRoom?.building || fields.building;
  if (Room.buildings.includes(building)) filters.set('building', building);
  if (!selectionError) {
    filters.set('date', fields.date);
    filters.set('slot', fields.slot);
  }
  const availabilityUrl = filters.size ? `/availability?${filters}` : '/availability';
  const view = {
    title: 'Réserver une salle', fields, availabilityUrl, purposes: reservations.purposesFor(role),
    booking: null, canConfirm: false, error: '', purposeError: '',
  };

  if (!fields.room) return { status: 200, view };
  if (!selectedRoom || selectionError) {
    view.error = selectionError || 'Choisissez une salle du catalogue.';
    return { status: 400, view };
  }

  view.booking = { room: selectedRoom, ...reservations.slotDetails(fields.date, fields.slot) };
  view.canConfirm = reservations.availableRooms(fields.date, fields.slot, selectedRoom.building)
    .some(room => room.id === selectedRoom.id);
  if (view.canConfirm) return { status: 200, view };

  view.error = `La ${selectedRoom.name} n’est plus libre pour ce créneau. Choisissez une autre salle.`;
  return { status: 409, view };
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
  // GET /reserve?room=&date=&slot= - review the selection made on Disponibilités.
  newForm(req, res) {
    const { status, view } = reservePage(req, fieldsFrom(req.query));
    res.set('Cache-Control', 'no-store');
    return res.status(status).render('pages/reserve', view);
  },

  // POST /reserve - the service validates (Strategy), saves atomically, then publishes the event (Observer)
  create(req, res) {
    const fields = fieldsFrom(req.body);
    const result = reservations.create({
      roomId: fields.room, date: fields.date, slot: fields.slot, purpose: fields.purpose, user: req.session.user,
    });
    if (result.error) {
      const { view } = reservePage(req, fields);
      if (view.canConfirm && !view.purposes.some(option => option.value === fields.purpose)) {
        view.purposeError = result.error;
      } else {
        view.error = view.error || result.error;
      }
      res.set('Cache-Control', 'no-store');
      return res.status(result.status).render('pages/reserve', view);
    }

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
