const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/clients', async (req, res) => {
  try {
    const clients = await db.query('SELECT * FROM clients ORDER BY name');
    res.render('clients', { clients, message: req.query.msg || null });
  } catch (err) {
    res.status(500).send('Błąd');
  }
});

router.get('/clients/form', async (req, res) => {
  let client = null;
  if (req.query.id) {
    client = await db.queryOne('SELECT * FROM clients WHERE id = ?', [req.query.id]);
  }
  res.render('clients-form', { client, message: null });
});

router.post('/clients/save', async (req, res) => {
  const { id, name, email, phone, address, tax_id, company_name, notes } = req.body;
  if (!name?.trim()) return res.redirect('/clients/form?msg=Nazwa jest wymagana');
  try {
    if (id) {
      await db.execute(`UPDATE clients SET name=?, email=?, phone=?, address=?, tax_id=?, company_name=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [name, email, phone, address, tax_id, company_name, notes, id]);
    } else {
      await db.execute(`INSERT INTO clients (name, email, phone, address, tax_id, company_name, notes) VALUES (?,?,?,?,?,?,?)`,
        [name, email, phone, address, tax_id, company_name, notes]);
    }
    res.redirect('/clients?msg=Zapisano');
  } catch (err) {
    res.redirect('/clients?msg=Błąd');
  }
});

router.get('/clients/delete/:id', async (req, res) => {
  await db.execute('DELETE FROM clients WHERE id = ?', [req.params.id]);
  res.redirect('/clients?msg=Usunięto');
});

module.exports = router;