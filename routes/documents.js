

const express = require('express');
const router = express.Router();
const db = require('../database');
const { generateDocumentPDF } = require('../pdf-templates/document-template');
const { sendDocumentEmail } = require('../services/email');
const fs = require('fs');
const path = require('path');

console.log('✅ generateDocumentPDF zaimportowane:', typeof generateDocumentPDF);
console.log('✅ sendDocumentEmail zaimportowane:', typeof sendDocumentEmail);

router.get('/', async (req, res) => {
  const type = req.query.type || 'all';
  let sql = `SELECT d.*, c.name as client_name FROM documents d LEFT JOIN clients c ON d.client_id = c.id`;
  const params = [];
  if (type !== 'all') { sql += ' WHERE d.type = ?'; params.push(type); }
  sql += ' ORDER BY d.created_at DESC';
  const documents = await db.query(sql, params);
  res.render('documents', { documents, type, message: req.query.msg || null });
});

router.get('/form', async (req, res) => {
  const id = req.query.id;
  const type = req.query.type || 'offer';
  let document = null, items = [];
  if (id) {
    document = await db.queryOne('SELECT * FROM documents WHERE id = ?', [id]);
    if (document) items = await db.query('SELECT * FROM document_items WHERE document_id = ?', [id]);
  }
  const clients = await db.query('SELECT * FROM clients ORDER BY name');
  const services = await db.query('SELECT * FROM services ORDER BY name');
  res.render('document-form', { document, items, clients, services, type, message: null });
});

router.post('/save', async (req, res) => {
  const { id, type, client_id, issue_date, due_date, payment_method, status, notes, items } = req.body;
  let parsedItems = [];
  if (items && Array.isArray(items)) parsedItems = items;
  else if (items && typeof items === 'object') parsedItems = Object.values(items);

  let totalNet = 0, totalGross = 0;
  const itemData = [];
  for (const item of parsedItems) {
    const qty = parseFloat(item.quantity) || 1;
    const price = parseFloat(item.unit_price) || 0;
    const tax = parseFloat(item.tax_rate) || 23;
    const net = qty * price;
    const gross = net * (1 + tax / 100);
    totalNet += net;
    totalGross += gross;
    itemData.push({ name: item.name, description: item.description || '', quantity: qty, unit_price: price, tax_rate: tax, total_net: net, total_gross: gross, service_id: item.service_id || null });
  }

  let number = req.body.number;
  if (!number?.trim()) {
    const prefix = type === 'offer' ? 'OF' : 'FV';
    const year = new Date().getFullYear();
    const count = await db.queryOne('SELECT COUNT(*) as cnt FROM documents WHERE type = ? AND strftime("%Y", created_at) = ?', [type, String(year)]);
    const seq = String((count?.cnt || 0) + 1).padStart(4, '0');
    number = `${prefix}/${seq}/${year}`;
  }

  let docId = id;
  try {
    if (id) {
      await db.execute(`UPDATE documents SET number=?, type=?, client_id=?, issue_date=?, due_date=?, payment_method=?, status=?, notes=?, total_net=?, total_gross=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [number, type, client_id || null, issue_date, due_date, payment_method, status, notes, totalNet, totalGross, id]);
      await db.execute('DELETE FROM document_items WHERE document_id = ?', [id]);
    } else {
      const result = await db.execute(`INSERT INTO documents (number, type, client_id, issue_date, due_date, payment_method, status, notes, total_net, total_gross) VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [number, type, client_id || null, issue_date, due_date, payment_method, status, notes, totalNet, totalGross]);
      docId = result.lastID;
    }
    for (const item of itemData) {
      await db.execute(`INSERT INTO document_items (document_id, service_id, name, description, quantity, unit_price, tax_rate, total_net, total_gross) VALUES (?,?,?,?,?,?,?,?,?)`,
        [docId, item.service_id, item.name, item.description, item.quantity, item.unit_price, item.tax_rate, item.total_net, item.total_gross]);
    }
    res.redirect('/documents?msg=Zapisano');
  } catch (err) {
    console.error(err);
    res.redirect('/documents?msg=Błąd zapisu');
  }
});

router.get('/pdf/:id', async (req, res) => {
  try {
    const doc = await db.queryOne(`SELECT d.*, c.name as client_name, c.email as client_email, c.phone as client_phone, c.address as client_address, c.tax_id as client_tax_id, c.company_name as client_company FROM documents d LEFT JOIN clients c ON d.client_id = c.id WHERE d.id = ?`, [req.params.id]);
    if (!doc) return res.status(404).send('Nie znaleziono');
    
    const items = await db.query('SELECT * FROM document_items WHERE document_id = ?', [req.params.id]);
    doc.items = items;
    
    const { generateDocumentPDF } = require('../pdf-templates/document-template');
    const pdfBytes = await generateDocumentPDF(doc);
    
    // Ustaw nagłówki
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${doc.number}.pdf"`,
      'Content-Length': pdfBytes.length
    });
    res.end(pdfBytes);
    
  } catch (err) {
    console.error('Błąd PDF:', err);
    res.status(500).send('Błąd PDF');
  }
});

router.get('/download/:id', async (req, res) => {
  try {
    console.log('⬇️ Pobieranie PDF dla ID:', req.params.id);
    
    const doc = await db.queryOne(`
      SELECT d.*, c.name as client_name, c.email as client_email, 
             c.phone as client_phone, c.address as client_address, 
             c.tax_id as client_tax_id, c.company_name as client_company 
      FROM documents d 
      LEFT JOIN clients c ON d.client_id = c.id 
      WHERE d.id = ?
    `, [req.params.id]);
    
    if (!doc) {
      console.log('❌ Dokument nie znaleziony');
      return res.status(404).send('Nie znaleziono dokumentu');
    }
    
    const items = await db.query('SELECT * FROM document_items WHERE document_id = ?', [req.params.id]);
    doc.items = items;
    
    const { generateDocumentPDF } = require('../pdf-templates/document-template');
    const pdfBytes = await generateDocumentPDF(doc);
    console.log('✅ PDF wygenerowany, rozmiar:', pdfBytes.length);
    
    // Ustaw nagłówki dla pobierania
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${doc.number}.pdf"`,
      'Content-Length': pdfBytes.length
    });
    res.end(pdfBytes);
    
  } catch (err) {
    console.error('❌ Błąd pobierania PDF:', err);
    res.status(500).send('Błąd PDF: ' + err.message);
  }
});
router.post('/send-email/:id', async (req, res) => {
  try {
    const doc = await db.queryOne(`SELECT d.*, c.name as client_name, c.email as client_email FROM documents d LEFT JOIN clients c ON d.client_id = c.id WHERE d.id = ?`, [req.params.id]);
    if (!doc) return res.status(404).json({ error: 'Nie znaleziono' });
    const items = await db.query('SELECT * FROM document_items WHERE document_id = ?', [req.params.id]);
    doc.items = items;
    const toEmail = req.body.email || doc.client_email;
    if (!toEmail) return res.status(400).json({ error: 'Brak email' });
    const pdfBytes = await generateDocumentPDF(doc);
    const filepath = path.join(__dirname, '../uploads', `${doc.number}.pdf`);
    fs.writeFileSync(filepath, pdfBytes);
    await sendDocumentEmail(toEmail, doc, filepath);
    fs.unlinkSync(filepath);
    res.json({ success: true, message: `Wysłano do ${toEmail}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/delete/:id', async (req, res) => {
  await db.execute('DELETE FROM document_items WHERE document_id = ?', [req.params.id]);
  await db.execute('DELETE FROM documents WHERE id = ?', [req.params.id]);
  res.redirect('/documents?msg=Usunięto');
});

module.exports = router;