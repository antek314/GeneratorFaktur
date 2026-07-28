const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', async (req, res) => {
  const totalClients = (await db.queryOne('SELECT COUNT(*) as count FROM clients'))?.count || 0;
  const totalServices = (await db.queryOne('SELECT COUNT(*) as count FROM services'))?.count || 0;
  const docStats = await db.queryOne(`SELECT COUNT(*) as total, SUM(CASE WHEN type='offer' THEN 1 ELSE 0 END) as offers, SUM(CASE WHEN type='invoice' THEN 1 ELSE 0 END) as invoices, SUM(CASE WHEN status='draft' THEN 1 ELSE 0 END) as drafts, SUM(CASE WHEN status='sent' THEN 1 ELSE 0 END) as sent, SUM(CASE WHEN status='paid' THEN 1 ELSE 0 END) as paid, SUM(total_gross) as total_revenue FROM documents`);
  const monthlyRevenue = await db.query(`SELECT strftime('%Y-%m', created_at) as month, SUM(total_gross) as revenue, COUNT(*) as count FROM documents WHERE type = 'invoice' GROUP BY strftime('%Y-%m', created_at) ORDER BY month DESC LIMIT 12`);
  const topClients = await db.query(`SELECT c.name, COUNT(d.id) as doc_count, SUM(d.total_gross) as total_spent FROM clients c JOIN documents d ON d.client_id = c.id GROUP BY c.id ORDER BY total_spent DESC LIMIT 5`);
  res.render('statistics', { totalClients, totalServices, docStats, monthlyRevenue: monthlyRevenue.reverse(), topClients });
});

module.exports = router;