const express = require('express');
const router = express.Router();
const db = require('../database');

// Pobierz wszystkich klientów (dla selectów)
router.get('/clients', (req, res) => {
  const clients = db.prepare('SELECT id, name, company_name, email FROM clients ORDER BY name').all();
  res.json(clients);
});

// Pobierz wszystkie usługi
router.get('/services', (req, res) => {
  const services = db.prepare('SELECT id, name, description, unit_price, tax_rate, unit FROM services ORDER BY name').all();
  res.json(services);
});

// Pobierz dokument
router.get('/documents/:id', (req, res) => {
  const doc = db.prepare(`
    SELECT d.*, c.name as client_name, c.email as client_email
    FROM documents d
    LEFT JOIN clients c ON d.client_id = c.id
    WHERE d.id = ?
  `).get(req.params.id);
  
  if (doc) {
    const items = db.prepare('SELECT * FROM document_items WHERE document_id = ?').all(req.params.id);
    doc.items = items;
  }
  
  res.json(doc || null);
});

// Pobierz pozycje dokumentu
router.get('/documents/:id/items', (req, res) => {
  const items = db.prepare('SELECT * FROM document_items WHERE document_id = ?').all(req.params.id);
  res.json(items);
});

// Zmień status dokumentu
router.post('/documents/:id/status', (req, res) => {
  const { status } = req.body;
  const stmt = db.prepare('UPDATE documents SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
  stmt.run(status, req.params.id);
  res.json({ success: true });
});

module.exports = router;