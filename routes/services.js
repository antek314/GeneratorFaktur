const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', async (req, res) => {
  const services = await db.query('SELECT * FROM services ORDER BY name');
  res.render('services', { services, message: req.query.msg || null });
});

router.get('/form', async (req, res) => {
  let service = null;
  if (req.query.id) service = await db.queryOne('SELECT * FROM services WHERE id = ?', [req.query.id]);
  res.render('services-form', { service, message: null });
});

router.post('/save', async (req, res) => {
  const { id, name, description, unit_price, tax_rate, unit } = req.body;
  if (!name?.trim()) return res.redirect('/services/form?msg=Nazwa jest wymagana');
  const price = parseFloat(unit_price) || 0;
  const tax = parseFloat(tax_rate) || 23;
  try {
    if (id) {
      await db.execute(`UPDATE services SET name=?, description=?, unit_price=?, tax_rate=?, unit=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [name, description, price, tax, unit || 'szt.', id]);
    } else {
      await db.execute(`INSERT INTO services (name, description, unit_price, tax_rate, unit) VALUES (?,?,?,?,?)`,
        [name, description, price, tax, unit || 'szt.']);
    }
    res.redirect('/services?msg=Zapisano');
  } catch (err) {
    res.redirect('/services?msg=Błąd');
  }
});

router.get('/delete/:id', async (req, res) => {
  await db.execute('DELETE FROM services WHERE id = ?', [req.params.id]);
  res.redirect('/services?msg=Usunięto');
});

module.exports = router;