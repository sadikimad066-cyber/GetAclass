
// Model: User
// TEMPORARY: test users kept in memory until a database is chosen.
// Passwords are stored as scrypt hashes (Node built-in crypto), never in plain text.
// Test accounts are listed in README.md.
const crypto = require('crypto');

const users = [
  {
    id: 1,
    name: 'Étudiant Test',
    email: 'etudiant@getaclass.test',
    role: 'etudiant',
    salt: '69a8d1fb4313a815897feace71101586',
    passwordHash: '6f01f60f6983c49d7423ef2be7cfbbf8ea1d7ffa7330b2885651c1a435193b695e747bd5382f0d90418abce397af12cd4b21821feb02a014abe57bfe147e2169',
  },
  {
    id: 2,
    name: 'Enseignant Test',
    email: 'enseignant@getaclass.test',
    role: 'enseignant',
    salt: 'ba7aadf8224f5edbef634f462f5c4e2f',
    passwordHash: '7ba6ae1eb1b1bdb9636a58d019a398b392695e96363c8ac9b5bebdb4ad0eb98df1fa177b017381292e71216a98a62c3b35cafc85873ef3e142e0f8e73e0e0bce',
  },
];

class User {
  static findByEmail(email) {
    const wanted = String(email || '').trim().toLowerCase();
    return users.find((u) => u.email === wanted) || null;
  }

  static findById(id) {
    return users.find((u) => u.id === id) || null;
  }

  static checkPassword(user, password) {
    const hash = crypto.scryptSync(String(password || ''), user.salt, 64);
    return crypto.timingSafeEqual(hash, Buffer.from(user.passwordHash, 'hex'));
  }
}

module.exports = User;
