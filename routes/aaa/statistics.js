const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  // Ogólne statystyki
  const totalClients = db.prepare('SELECT COUNT(*) as count FROM clients').get().count;
  const totalServices = db.prepare('SELECT COUNT(*) as count FROM services').get().count;
  
  const docStats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN type = 'offer' THEN 1 ELSE 0 END) as offers,
      SUM(CASE WHEN type = 'invoice' THEN 1 ELSE 0 END) as invoices,
      SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as drafts,
      SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent,
      SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid,
      SUM(total_gross) as total_revenue
    FROM documents
  `).get();
  
  // Miesięczne przychody
  const monthlyRevenue = db.prepare(`
    SELECT 
      strftime('%Y-%m', created_at) as month,
      SUM(total_gross) as revenue,
      COUNT(*) as count
    FROM documents
    WHERE type = 'invoice'
    GROUP BY strftime('%Y-%m', created_at)
    ORDER BY month DESC
    LIMIT 12
  `).all();
  
  // Top 5 klientów
  const topClients = db.prepare(`
    SELECT 
      c.name,
      COUNT(d.id) as doc_count,
      SUM(d.total_gross) as total_spent
    FROM clients c
    JOIN documents d ON d.client_id = c.id
    GROUP BY c.id
    ORDER BY total_spent DESC
    LIMIT 5
  `).all();
  
  res.render('statistics', {
    totalClients,
    totalServices,
    docStats,
    monthlyRevenue: monthlyRevenue.reverse(),
    topClients
  });
});

// API dla wykresów
router.get('/api/data', (req, res) => {
  const monthly = db.prepare(`
    SELECT 
      strftime('%Y-%m', created_at) as month,
      SUM(CASE WHEN type = 'offer' THEN 1 ELSE 0 END) as offers,
      SUM(CASE WHEN type = 'invoice' THEN 1 ELSE 0 END) as invoices,
      SUM(total_gross) as revenue
    FROM documents
    GROUP BY strftime('%Y-%m', created_at)
    ORDER BY month DESC
    LIMIT 12
  `).all();
  
  res.json(monthly.reverse());
});

module.exports = router;