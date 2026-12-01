const Room = require('../models/Room');
const reservations = require('../services/reservationService');

module.exports = {
  list(req, res) {
    const floors = [1, 2].map(floor => ({ floor, rooms: Room.all().filter(room => room.floor === floor) }));
    res.render('pages/rooms', { title: 'Salles', floors, labs: Room.labs });
  },

  availability(req, res) {
    const submitted = 'date' in req.query || 'slot' in req.query;
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const slot = typeof req.query.slot === 'string' ? req.query.slot : '';
    const role = reservations.roleFor(req.session?.user);
    const requestedBuilding = req.query.building ?? 'B';
    const buildings = Room.buildings;
    const data = {
      title: 'Disponibilités', date, slot, role, building: 'B', buildings, today: reservations.today(),
      slotGroups: reservations.slotGroupsFor(role),
      dateLabel: '', slotLabel: '', rooms: [], hasCataloguedRooms: false, searched: false, error: '',
    };
    res.set('Cache-Control', 'no-store');
    if (!buildings.includes(requestedBuilding)) {
      data.error = 'Choisissez le bâtiment B ou D.';
      return res.status(400).render('pages/availability', data);
    }
    data.building = requestedBuilding;
    data.hasCataloguedRooms = Room.all().some(room => room.building === requestedBuilding);
    if (!submitted) return res.render('pages/availability', data);

    data.error = reservations.validateSelection(date, slot, role);
    if (data.error) return res.status(400).render('pages/availability', data);

    try {
      data.rooms = reservations.availableRooms(date, slot, data.building).map(room => ({
        ...room,
        reserveUrl: '/reserve?' + new URLSearchParams({ room: room.id, date, slot }),
      }));
      data.dateLabel = reservations.labelForDate(date);
      data.slotLabel = reservations.labelForSlot(slot);
      data.searched = true;
      return res.render('pages/availability', data);
    } catch (error) {
      console.error('Availability search failed:', error);
      data.error = 'La recherche a échoué. Réessayez dans un instant.';
      return res.status(500).render('pages/availability', data);
    }
  },
};
