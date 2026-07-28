const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const fs = require('fs');
const path = require('path');
const fontkit = require('fontkit');

// Ścieżka do Arial.ttf (w głównym folderze)
const arialPath = path.join(__dirname, '..', 'Arial.ttf');
let arialFontBytes;
try {
  arialFontBytes = fs.readFileSync(arialPath);
  console.log('✅ Arial.ttf załadowana');
} catch (err) {
  console.warn('⚠️ Nie znaleziono Arial.ttf – używam Helvetica');
  arialFontBytes = null;
}

async function generateDocumentPDF(document) {
  // Utwórz dokument
  const pdfDoc = await PDFDocument.create();
  
  // Zarejestruj fontkit dla tego dokumentu
  pdfDoc.registerFontkit(fontkit);

  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  // Wybór czcionek
  let font, fontBold;
  if (arialFontBytes) {
    font = await pdfDoc.embedFont(arialFontBytes);
    // Użyj tej samej czcionki jako bold (lub załaduj Arial Bold.ttf jeśli masz)
    fontBold = font; // tymczasowo – brak pogrubienia
    // Jeśli chcesz bold, załaduj osobno:
    // const boldPath = path.join(__dirname, '..', 'Arial Bold.ttf');
    // const boldBytes = fs.readFileSync(boldPath);
    // fontBold = await pdfDoc.embedFont(boldBytes);
  } else {
    font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  // Kolory
  const primary = rgb(0.2, 0.4, 0.7);
  const gray = rgb(0.4, 0.4, 0.4);
  const lightGray = rgb(0.95, 0.95, 0.95);
  const black = rgb(0, 0, 0);
  const white = rgb(1, 1, 1);

  let y = height - 50;
  const margin = 50;

  // === NAGŁÓWEK ===
  const typeLabel = document.type === 'offer' ? 'OFERTA' : 'FAKTURA';
  page.drawText(typeLabel, {
    x: margin,
    y: y,
    size: 28,
    font: fontBold || font,
    color: primary
  });

  page.drawText(`Nr: ${document.number}`, {
    x: width - margin - 180,
    y: y,
    size: 14,
    font: fontBold || font,
    color: black
  });

  y -= 30;

  page.drawText(`Data wystawienia: ${document.issue_date || '—'}`, {
    x: width - margin - 180,
    y: y,
    size: 11,
    font: font,
    color: gray
  });

  y -= 20;

  page.drawText(`Termin płatności: ${document.due_date || '—'}`, {
    x: width - margin - 180,
    y: y,
    size: 11,
    font: font,
    color: gray
  });

  y -= 40;

  // === DANE KLIENTA ===
  page.drawText('DANE ODBIORCY', {
    x: margin,
    y: y,
    size: 12,
    font: fontBold || font,
    color: primary
  });

  y -= 22;

  const clientName = document.client_company || document.client_name || '—';
  page.drawText(clientName, {
    x: margin,
    y: y,
    size: 12,
    font: fontBold || font,
    color: black
  });

  y -= 18;

  if (document.client_address) {
    page.drawText(document.client_address, {
      x: margin,
      y: y,
      size: 10,
      font: font,
      color: black
    });
    y -= 16;
  }

  if (document.client_tax_id) {
    page.drawText(`NIP: ${document.client_tax_id}`, {
      x: margin,
      y: y,
      size: 10,
      font: font,
      color: black
    });
    y -= 16;
  }

  if (document.client_email) {
    page.drawText(`Email: ${document.client_email}`, {
      x: margin,
      y: y,
      size: 10,
      font: font,
      color: black
    });
    y -= 16;
  }

  y -= 20;

  // === TABELA ===
  const colPositions = {
    lp: margin,
    name: margin + 35,
    qty: margin + 300,
    price: margin + 370,
    tax: margin + 435,
    total: margin + 480
  };

  // Tło nagłówka
  page.drawRectangle({
    x: margin - 5,
    y: y - 20,
    width: width - 2 * margin + 10,
    height: 25,
    color: primary
  });

  const headerTextColor = white;
  const headerFont = fontBold || font;
  page.drawText('Lp', { x: colPositions.lp + 2, y: y - 15, size: 10, font: headerFont, color: headerTextColor });
  page.drawText('Nazwa', { x: colPositions.name, y: y - 15, size: 10, font: headerFont, color: headerTextColor });
  page.drawText('Ilość', { x: colPositions.qty, y: y - 15, size: 10, font: headerFont, color: headerTextColor });
  page.drawText('Cena netto', { x: colPositions.price, y: y - 15, size: 10, font: headerFont, color: headerTextColor });
  page.drawText('VAT', { x: colPositions.tax, y: y - 15, size: 10, font: headerFont, color: headerTextColor });
  page.drawText('Wartość netto', { x: colPositions.total, y: y - 15, size: 10, font: headerFont, color: headerTextColor });

  y -= 30;

  let rowY = y;
  const items = document.items || [];
  let rowIndex = 0;

  for (const item of items) {
    const rowColor = rowIndex % 2 === 0 ? white : lightGray;
    page.drawRectangle({
      x: margin - 5,
      y: rowY - 18,
      width: width - 2 * margin + 10,
      height: 22,
      color: rowColor
    });

    const lp = String(rowIndex + 1);
    const name = item.name || '—';
    const qty = String(item.quantity || 0);
    const price = (item.unit_price || 0).toFixed(2);
    const tax = String(item.tax_rate || 0) + '%';
    const total = (item.total_net || 0).toFixed(2);

    page.drawText(lp, { x: colPositions.lp + 2, y: rowY - 13, size: 9, font: font, color: black });
    page.drawText(name.length > 25 ? name.substring(0, 25) + '…' : name, { x: colPositions.name, y: rowY - 13, size: 9, font: font, color: black });
    page.drawText(qty, { x: colPositions.qty, y: rowY - 13, size: 9, font: font, color: black });
    page.drawText(price + ' zł', { x: colPositions.price, y: rowY - 13, size: 9, font: font, color: black });
    page.drawText(tax, { x: colPositions.tax, y: rowY - 13, size: 9, font: font, color: black });
    page.drawText(total + ' zł', { x: colPositions.total, y: rowY - 13, size: 9, font: font, color: black });

    rowY -= 24;
    rowIndex++;
    if (rowY < 80) break;
  }

  // Sumy
  const totalY = Math.max(rowY - 10, 80);

  page.drawLine({
    start: { x: margin, y: totalY + 10 },
    end: { x: width - margin, y: totalY + 10 },
    thickness: 1,
    color: gray
  });

  let sumY = totalY - 5;

  page.drawText('Razem netto:', { x: width - margin - 200, y: sumY, size: 11, font: fontBold || font, color: black });
  page.drawText((document.total_net || 0).toFixed(2) + ' zł', {
    x: width - margin - 60,
    y: sumY,
    size: 11,
    font: fontBold || font,
    color: black
  });

  sumY -= 20;

  const vatAmount = (document.total_gross || 0) - (document.total_net || 0);
  page.drawText('VAT (23%):', { x: width - margin - 200, y: sumY, size: 11, font: font, color: gray });
  page.drawText(vatAmount.toFixed(2) + ' zł', {
    x: width - margin - 60,
    y: sumY,
    size: 11,
    font: font,
    color: gray
  });

  sumY -= 20;

  page.drawRectangle({
    x: width - margin - 220,
    y: sumY - 5,
    width: 210,
    height: 30,
    color: rgb(0.95, 0.95, 0.9)
  });

  page.drawText('Razem brutto:', { x: width - margin - 200, y: sumY + 3, size: 14, font: fontBold || font, color: primary });
  page.drawText((document.total_gross || 0).toFixed(2) + ' zł', {
    x: width - margin - 60,
    y: sumY + 3,
    size: 14,
    font: fontBold || font,
    color: primary
  });

  sumY -= 40;

  if (document.notes) {
    y = sumY - 20;
    page.drawText('Uwagi:', {
      x: margin,
      y: y,
      size: 10,
      font: fontBold || font,
      color: gray
    });
    y -= 16;
    page.drawText(document.notes, {
      x: margin,
      y: y,
      size: 9,
      font: font,
      color: gray
    });
  }

  // Stopka
  const footerY = 40;
  page.drawText(`Wygenerowano: ${new Date().toLocaleString('pl-PL')}`, {
    x: margin,
    y: footerY,
    size: 8,
    font: font,
    color: gray
  });

  page.drawText('Generator ofert i faktur v1.0', {
    x: width - margin - 200,
    y: footerY,
    size: 8,
    font: font,
    color: gray
  });

  return await pdfDoc.save();
}

module.exports = { generateDocumentPDF };