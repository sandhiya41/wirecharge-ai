const express = require('express');
const { db, generateId } = require('../db/database');

const router = express.Router();

router.post('/', (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'Name, email, subject, and message are required.' });
  }
  const id = generateId('msg');
  db.prepare('INSERT INTO contact_messages (id, name, email, subject, message) VALUES (?, ?, ?, ?, ?)').run(
    id,
    name.trim(),
    email.trim(),
    subject.trim(),
    message.trim()
  );
  return res.status(201).json({
    id,
    received: true,
    message: 'Thank you! Your inquiry has been recorded by the WireCharge AI engineering desk.',
  });
});

module.exports = router;
