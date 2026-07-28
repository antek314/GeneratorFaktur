const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/clients', async (req, res) => {
  res.json(await db.query('SELECT id, name, company_name, email FROM clients ORDER BY name'));
});

router.get('/services', async (req, res) => {
  res.json(await db.query('SELECT id, name, description, unit_price, tax_rate, unit FROM services ORDER BY name'));
});

router.get('/documents/:id', async (req, res) => {
  const doc = await db.queryOne(`SELECT d.*, c.name as client_name, c.email as client_email FROM documents d LEFT JOIN clients c ON d.client_id = c.id WHERE d.id = ?`, [req.params.id]);
  if (doc) doc.items = await db.query('SELECT * FROM document_items WHERE document_id = ?', [req.params.id]);
  res.json(doc || null);
});

router.post('/documents/:id/status', async (req, res) => {
  await db.execute('UPDATE documents SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [req.body.status, req.params.id]);
  res.json({ success: true });
});

module.exports = router;