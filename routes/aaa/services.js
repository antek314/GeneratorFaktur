const express = require('express');
const router = express.Router();
const db = require('../database');

// Lista usług
router.get('/', (req, res) => {
  const services = db.prepare('SELECT * FROM services ORDER BY name').all();
  res.render('services', { services, message: req.query.msg || null });
});

// Formularz
router.get('/form', (req, res) => {
  const id = req.query.id;
  let service = null;
  if (id) {
    service = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  }
  res.render('services-form', { service, message: null });
});

// Zapisz
router.post('/save', (req, res) => {
  const { id, name, description, unit_price, tax_rate, unit } = req.body;
  
  if (!name || name.trim() === '') {
    return res.redirect('/services/form?msg=Nazwa jest wymagana');
  }

  const price = parseFloat(unit_price) || 0;
  const tax = parseFloat(tax_rate) || 23;

  if (id) {
    const stmt = db.prepare(`
      UPDATE services 
      SET name = ?, description = ?, unit_price = ?, tax_rate = ?, unit = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(name, description, price, tax, unit || 'szt.', id);
    res.redirect('/services?msg=Zaktualizowano pomyślnie');
  } else {
    const stmt = db.prepare(`
      INSERT INTO services (name, description, unit_price, tax_rate, unit)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(name, description, price, tax, unit || 'szt.');
    res.redirect('/services?msg=Dodano pomyślnie');
  }
});

// Usuń
router.get('/delete/:id', (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM services WHERE id = ?').run(id);
  res.redirect('/services?msg=Usunięto pomyślnie');
});

// API
router.get('/api/:id', (req, res) => {
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  res.json(service || {});
});

module.exports = router;