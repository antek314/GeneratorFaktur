const express = require('express');
const router = express.Router();
const db = require('../database');
const { generateDocumentPDF } = require('../pdf-templates/document-template');
const { sendDocumentEmail } = require('../services/email');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

// Lista dokumentów
router.get('/', (req, res) => {
  const type = req.query.type || 'all';
  let query = `
    SELECT d.*, c.name as client_name, c.email as client_email,
    (SELECT COUNT(*) FROM document_items WHERE document_id = d.id) as items_count
    FROM documents d
    LEFT JOIN clients c ON d.client_id = c.id
  `;
  const params = [];
  
  if (type !== 'all') {
    query += ' WHERE d.type = ?';
    params.push(type);
  }
  
  query += ' ORDER BY d.created_at DESC';
  
  const documents = db.prepare(query).all(...params);
  res.render('documents', { documents, type, message: req.query.msg || null });
});

// Formularz nowego dokumentu
router.get('/form', (req, res) => {
  const id = req.query.id;
  const type = req.query.type || 'offer';
  let document = null;
  let items = [];
  let clients = db.prepare('SELECT * FROM clients ORDER BY name').all();
  let services = db.prepare('SELECT * FROM services ORDER BY name').all();
  
  if (id) {
    document = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
    if (document) {
      items = db.prepare('SELECT * FROM document_items WHERE document_id = ?').all(id);
      type = document.type;
    }
  }
  
  res.render('document-form', { document, items, clients, services, type, message: null });
});

// Zapisz dokument
router.post('/save', (req, res) => {
  const { id, type, client_id, issue_date, due_date, payment_method, status, notes, items } = req.body;
  
  // Przetwarzanie pozycji
  let parsedItems = [];
  if (items && Array.isArray(items)) {
    parsedItems = items;
  } else if (items && typeof items === 'object') {
    parsedItems = Object.values(items);
  }
  
  // Oblicz sumy
  let totalNet = 0;
  let totalGross = 0;
  let itemData = [];
  
  if (parsedItems && parsedItems.length > 0) {
    for (const item of parsedItems) {
      const qty = parseFloat(item.quantity) || 1;
      const price = parseFloat(item.unit_price) || 0;
      const tax = parseFloat(item.tax_rate) || 23;
      const net = qty * price;
      const gross = net * (1 + tax / 100);
      totalNet += net;
      totalGross += gross;
      itemData.push({
        name: item.name,
        description: item.description || '',
        quantity: qty,
        unit_price: price,
        tax_rate: tax,
        total_net: net,
        total_gross: gross,
        service_id: item.service_id || null
      });
    }
  }
  
  // Generuj numer dokumentu
  let number = req.body.number;
  if (!number || number.trim() === '') {
    const prefix = type === 'offer' ? 'OF' : 'FV';
    const year = new Date().getFullYear();
    const count = db.prepare('SELECT COUNT(*) as cnt FROM documents WHERE type = ? AND strftime("%Y", created_at) = ?')
      .get(type, String(year));
    const seq = String((count.cnt || 0) + 1).padStart(4, '0');
    number = `${prefix}/${seq}/${year}`;
  }
  
  let documentId = id;
  
  if (id) {
    // Update
    const stmt = db.prepare(`
      UPDATE documents 
      SET number = ?, type = ?, client_id = ?, issue_date = ?, due_date = ?, 
          payment_method = ?, status = ?, notes = ?, total_net = ?, total_gross = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(number, type, client_id || null, issue_date, due_date, payment_method, status, notes, totalNet, totalGross, id);
    documentId = id;
    
    // Usuń stare pozycje
    db.prepare('DELETE FROM document_items WHERE document_id = ?').run(id);
  } else {
    // Insert
    const stmt = db.prepare(`
      INSERT INTO documents (number, type, client_id, issue_date, due_date, payment_method, status, notes, total_net, total_gross)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(number, type, client_id || null, issue_date, due_date, payment_method, status, notes, totalNet, totalGross);
    documentId = info.lastInsertRowid;
  }
  
  // Dodaj pozycje
  if (itemData.length > 0) {
    const stmt = db.prepare(`
      INSERT INTO document_items (document_id, service_id, name, description, quantity, unit_price, tax_rate, total_net, total_gross)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of itemData) {
      stmt.run(documentId, item.service_id, item.name, item.description, item.quantity, item.unit_price, item.tax_rate, item.total_net, item.total_gross);
    }
  }
  
  res.redirect(`/documents?msg=Zapisano pomyślnie`);
});

// Podgląd / generowanie PDF
router.get('/pdf/:id', async (req, res) => {
  const id = req.params.id;
  const doc = db.prepare(`
    SELECT d.*, c.name as client_name, c.email as client_email, c.phone as client_phone, 
           c.address as client_address, c.tax_id as client_tax_id, c.company_name as client_company
    FROM documents d
    LEFT JOIN clients c ON d.client_id = c.id
    WHERE d.id = ?
  `).get(id);
  
  if (!doc) {
    return res.status(404).send('Dokument nie znaleziony');
  }
  
  const items = db.prepare('SELECT * FROM document_items WHERE document_id = ?').all(id);
  doc.items = items;
  
  try {
    const pdfBytes = await generateDocumentPDF(doc);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${doc.number}.pdf"`);
    res.send(pdfBytes);
  } catch (err) {
    console.error(err);
    res.status(500).send('Błąd generowania PDF');
  }
});

// Pobierz PDF
router.get('/download/:id', async (req, res) => {
  const id = req.params.id;
  const doc = db.prepare(`
    SELECT d.*, c.name as client_name, c.email as client_email, c.phone as client_phone, 
           c.address as client_address, c.tax_id as client_tax_id, c.company_name as client_company
    FROM documents d
    LEFT JOIN clients c ON d.client_id = c.id
    WHERE d.id = ?
  `).get(id);
  
  if (!doc) {
    return res.status(404).send('Dokument nie znaleziony');
  }
  
  const items = db.prepare('SELECT * FROM document_items WHERE document_id = ?').all(id);
  doc.items = items;
  
  try {
    const pdfBytes = await generateDocumentPDF(doc);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${doc.number}.pdf"`);
    res.send(pdfBytes);
  } catch (err) {
    console.error(err);
    res.status(500).send('Błąd generowania PDF');
  }
});

// Wyślij email
router.post('/send-email/:id', async (req, res) => {
  const id = req.params.id;
  const { email } = req.body;
  
  const doc = db.prepare(`
    SELECT d.*, c.name as client_name, c.email as client_email, c.phone as client_phone, 
           c.address as client_address, c.tax_id as client_tax_id, c.company_name as client_company
    FROM documents d
    LEFT JOIN clients c ON d.client_id = c.id
    WHERE d.id = ?
  `).get(id);
  
  if (!doc) {
    return res.status(404).json({ error: 'Dokument nie znaleziony' });
  }
  
  const items = db.prepare('SELECT * FROM document_items WHERE document_id = ?').all(id);
  doc.items = items;
  
  const toEmail = email || doc.client_email;
  if (!toEmail) {
    return res.status(400).json({ error: 'Brak adresu email' });
  }
  
  try {
    const pdfBytes = await generateDocumentPDF(doc);
    const filename = `${doc.number}.pdf`;
    const filepath = path.join(__dirname, '../uploads', filename);
    fs.writeFileSync(filepath, pdfBytes);
    
    await sendDocumentEmail(toEmail, doc, filepath);
    fs.unlinkSync(filepath);
    
    res.json({ success: true, message: `Email wysłany do ${toEmail}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd wysyłki email: ' + err.message });
  }
});

// Usuń dokument
router.get('/delete/:id', (req, res) => {
  const id = req.params.id;
  db.prepare('DELETE FROM document_items WHERE document_id = ?').run(id);
  db.prepare('DELETE FROM documents WHERE id = ?').run(id);
  res.redirect('/documents?msg=Usunięto pomyślnie');
});

module.exports = router;