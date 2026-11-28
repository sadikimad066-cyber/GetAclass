const Room = require('../models/Room');
const reservations = require('../services/reservationService');

module.exports = {
  newForm(req, res) {
    const { room, date, slot } = req.query;
    const role = reservations.roleFor(req.session?.user);
    const data = { title: 'Réserver une salle', role, purposes: reservations.purposesFor(role), selection: null, error: '' };
    if (room === undefined && date === undefined && slot === undefined) return res.render('pages/reserve', data);

    const selectedRoom = Room.find(room);
    data.error = reservations.validateSelection(date, slot, role) || (!selectedRoom && 'Choisissez une salle du catalogue.');
    if (data.error) return res.status(400).render('pages/reserve', data);

    data.selection = {
      room: selectedRoom.name, building: selectedRoom.building, floor: selectedRoom.floor,
      date: reservations.labelForDate(date), slot: reservations.labelForSlot(slot),
    };
    if (!reservations.availableRooms(date, slot, selectedRoom.building).some(option => option.id === room)) {
      data.error = 'La disponibilité de cette salle n’est pas confirmée pour ce créneau.';
      return res.status(409).render('pages/reserve', data);
    }
    return res.render('pages/reserve', data);
  },

  mine: (req, res) => res.render('pages/my-reservations', { title: 'Mes réservations' }),
  cancel: (req, res) => res.render('pages/my-reservations', { title: 'Annulation' }),
};
