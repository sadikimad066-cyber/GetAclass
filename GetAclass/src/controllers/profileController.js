// profileController - shows the logged-in user's account and upcoming reservations
const User = require('../models/User');
const reservations = require('../services/reservationService');

const ROLE_LABELS = { etudiant: 'Étudiant', enseignant: 'Enseignant' };

module.exports = {
  // GET /profile
  show(req, res) {
    const sessionUser = req.session.user;
    const account = User.findById(sessionUser.id);
    const upcoming = reservations.upcomingFor(sessionUser.id);

    res.set('Cache-Control', 'no-store');
    res.render('pages/profile', {
      title: 'Profil',
      pageStyles: '/css/availability.css',
      profile: {
        name: sessionUser.name,
        email: account ? account.email : '',
        role: ROLE_LABELS[sessionUser.role] || sessionUser.role,
        initials: sessionUser.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
      },
      upcoming: upcoming.slice(0, 3),
      upcomingCount: upcoming.length,
    });
  },
};
