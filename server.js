const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Routes
const clientsRoutes = require('./routes/clients');
const servicesRoutes = require('./routes/services');
const documentsRoutes = require('./routes/documents');
const statisticsRoutes = require('./routes/statistics');
const apiRoutes = require('./routes/api');

app.use('/', clientsRoutes);
app.use('/services', servicesRoutes);
app.use('/documents', documentsRoutes);
app.use('/statistics', statisticsRoutes);
app.use('/api', apiRoutes);

// Strona główna
app.get('/', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/dashboard', async (req, res) => {
  const db = require('./database');
  try {
    const clients = await db.query('SELECT * FROM clients ORDER BY created_at DESC LIMIT 5');
    const documents = await db.query('SELECT * FROM documents ORDER BY created_at DESC LIMIT 5');
    const stats = await db.queryOne(`
      SELECT 
        COUNT(*) as total_docs,
        SUM(CASE WHEN type = 'offer' THEN 1 ELSE 0 END) as offers,
        SUM(CASE WHEN type = 'invoice' THEN 1 ELSE 0 END) as invoices,
        SUM(total_gross) as total_revenue
      FROM documents
    `);
    // Domyślne wartości, gdy brak danych
    stats.total_docs = stats.total_docs || 0;
    stats.offers = stats.offers || 0;
    stats.invoices = stats.invoices || 0;
    stats.total_revenue = stats.total_revenue || 0;
    res.render('index', { clients, documents, stats, message: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Błąd bazy danych');
  }
});

//app.listen(PORT, () => {
//  console.log(`🚀 Generator ofert i faktur działa na http://localhost:${PORT}`);
//});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Generator ofert i faktur działa na http://localhost:${PORT} oraz w sieci lokalnej na http://<TWOJE_IP>:${PORT}`);
});