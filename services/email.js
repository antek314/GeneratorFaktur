const nodemailer = require('nodemailer');
const dotenv = require('dotenv');
dotenv.config();

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendDocumentEmail(to, document, pdfPath) {
  const typeLabel = document.type === 'offer' ? 'Oferta' : 'Faktura';
  const subject = `${typeLabel} nr ${document.number} - ${document.client_name || 'Klient'}`;
  
  const html = `
    <h2>${typeLabel} nr ${document.number}</h2>
    <p>Szanowni Państwo,</p>
    <p>W zalaczniku przesylamy ${typeLabel.toLowerCase()} nr <strong>${document.number}</strong>.</p>
    <hr>
    <p><strong>Klient:</strong> ${document.client_name || '—'}</p>
    <p><strong>Data wystawienia:</strong> ${document.issue_date || '—'}</p>
    <p><strong>Termin platnosci:</strong> ${document.due_date || '—'}</p>
    <p><strong>Razem brutto:</strong> ${document.total_gross ? document.total_gross.toFixed(2) + ' zl' : '—'}</p>
    <hr>
    <p>W razie pytań prosimy o kontakt.</p>
    <p>—<br>Generator ofert i faktur</p>
  `;
  
  const info = await transporter.sendMail({
    from: `"Generator Ofert" <${process.env.EMAIL_USER}>`,
    to: to,
    subject: subject,
    html: html,
    attachments: [
      {
        filename: `${document.number}.pdf`,
        path: pdfPath,
        contentType: 'application/pdf'
      }
    ]
  });
  
  return info;
}

module.exports = { sendDocumentEmail };