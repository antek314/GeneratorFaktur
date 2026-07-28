const express = require('express');
const router = express.Router();
const db = require('../database');

// Lista klientów
router.get('/clients', (req, res) => {
  const clients = db.prepare('SELECT * FROM clients ORDER BY name').all();
  res.render('clients', { clients, message: req.query.msg || null });
});

// Formularz dodawania / edycji
router.get('/clients/form', (req, res) => {
  const id = req.query.id;
  let client = null;
  if (id) {
    client = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  }
  res.render('clients-form', { client, message: null });
});

// Zapisz klienta
router.post('/clients/save', (req, res) => {
  const { id, name, email, phone, address, tax_id, company_name, notes } = req.body;
  
  if (!name || name.trim() === '') {
    return res.redirect('/clients/form?msg=Nazwa jest wymagana');
  }

  if (id) {
    // Update
    const stmt = db.prepare(`
      UPDATE clients 
      SET name = ?, email = ?, phone = ?, address = ?, tax_id = ?, company_name = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(name, email, phone, address, tax_id, company_name, notes, id);
    res.redirect('/clients?msg=Zaktualizowano pomyślnie');
  } else {
    // Insert
    const stmt = db.prepare(`
      INSERT INTO clients (name, email, phone, address, tax_id, company_name, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(name, email, phone, address, tax_id, company_name, notes);
    res.redirect('/clients?msg=Dodano pomyślnie');
  }
});

// Usuń klienta
router.get('/clients/delete/:id', (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM clients WHERE id = ?').run(id);
  res.redirect('/clients?msg=Usunięto pomyślnie');
});

// API - pobierz klienta
router.get('/api/clients/:id', (req, res) => {
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  res.json(client || {});
});

module.exports = router;