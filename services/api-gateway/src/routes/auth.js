const express = require('express');
const bcrypt = require('bcryptjs');
const { db, generateId } = require('../db/database');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

function sanitizeUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    city: user.city || 'San Francisco, CA',
    avatarColor: user.avatar_color || '#00d4ff',
    createdAt: user.created_at,
  };
}

router.post('/register', (req, res) => {
  const { fullName, email, password, phone = '', city = 'San Francisco, CA', role } = req.body || {};
  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'Full name, email, and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  // Allow demo role selection only if explicitly safe; default 'user'
  const assignedRole = role === 'admin' && req.body.adminInviteCode === 'WIRECHARGE-ADMIN' ? 'admin' : 'user';
  const id = generateId('usr');
  const passwordHash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO users (id, full_name, email, password_hash, role, phone, city, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, fullName.trim(), normalizedEmail, passwordHash, assignedRole, phone, city, '#00d4ff');

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const token = signToken(user);

  db.prepare('INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)').run(
    generateId('notif'),
    id,
    'Welcome to WireCharge AI',
    'Your universal EV charging workspace is ready. Register your first EV to check wireless compatibility.',
    'success'
  );

  return res.status(201).json({
    token,
    user: sanitizeUser(user),
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'Account has been deactivated.' });
  }

  const token = signToken(user);
  return res.json({
    token,
    user: sanitizeUser(user),
  });
});

router.post('/logout', requireAuth, (req, res) => {
  return res.json({ message: 'Logged out successfully.' });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

router.put('/profile', requireAuth, (req, res) => {
  const { fullName, phone, city } = req.body || {};
  db.prepare(`
    UPDATE users
    SET full_name = COALESCE(?, full_name),
        phone = COALESCE(?, phone),
        city = COALESCE(?, city),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(fullName || null, phone ?? null, city || null, req.user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json({ user: sanitizeUser(updated) });
});

module.exports = router;
