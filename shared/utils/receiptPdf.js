const PDFDocument = require("pdfkit");

function fmtDate(d) {
  if (!d) return "N/A";
  return new Date(d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function fmtCurrency(n) {
  const num = Number(n || 0);
  return `Rs. ${num.toLocaleString("en-IN")}`;
}

function drawRoundedRect(doc, x, y, w, h, r, fillColor, strokeColor) {
  doc.save();
  doc.roundedRect(x, y, w, h, r);
  if (fillColor && strokeColor) {
    doc.fillAndStroke(fillColor, strokeColor);
  } else if (fillColor) {
    doc.fill(fillColor);
  } else if (strokeColor) {
    doc.stroke(strokeColor);
  }
  doc.restore();
}

/**
 * Generates and streams a full-color, print-ready A4 PDF booking receipt (595.28 x 841.89 pt).
 */
function streamBookingReceiptPdf(res, booking) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    info: {
      Title: `Booking Receipt - ${booking.bookingId}`,
      Author: "SmartTourism System",
      Subject: "Hotel / Property Booking Receipt & Tax Invoice",
    },
  });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="SmartTourism-Receipt-${booking.bookingId}.pdf"`
  );

  doc.pipe(res);

  const pageW = 595.28;
  const pageH = 841.89;
  const pad = 38;
  const contentW = pageW - pad * 2;

  const listing = booking.listing || {};
  const owner = listing.owner || {};
  const propertyTitle = listing.title || "SmartTourism Property";
  const propertyType = booking.bookingType || listing.category || "Hotel";
  const propertyLoc = [listing.location, listing.country].filter(Boolean).join(", ") || "India";
  const hostPhone = listing.contactPhone || owner.phone || "N/A";
  const hostName = owner.businessName || owner.username || "Verified Host";

  const statusColors = {
    Confirmed: { bg: "#dcfce7", text: "#15803d", border: "#86efac" },
    Completed: { bg: "#dbeafe", text: "#1d4ed8", border: "#93c5fd" },
    Pending: { bg: "#fef9c3", text: "#a16207", border: "#fde047" },
    Cancelled: { bg: "#fee2e2", text: "#b91c1c", border: "#fca5a5" },
  };
  const sc = statusColors[booking.bookingStatus] || statusColors.Confirmed;

  // Soft page backdrop strip
  doc.rect(0, 0, pageW, pageH).fill("#ffffff");

  // ============ FULL-COLOR TOP HEADER BANNER ============
  doc.rect(0, 0, pageW, 132).fill("#fe424d");
  // Subtle geometric accent bar at bottom of header
  doc.rect(0, 132, pageW, 8).fill("#0f172a");
  // Soft translucent circle accents
  doc.save();
  doc.fillOpacity(0.12);
  doc.circle(535, 36, 82).fill("#ffffff");
  doc.circle(465, 118, 48).fill("#ffffff");
  doc.restore();

  // Brand title
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(26).text("SmartTourism", pad, 34);
  doc.fillColor("#ffe4e6").font("Helvetica").fontSize(10).text("Smart Hospitality & Travel Booking Platform", pad, 65);
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10).text("OFFICIAL BOOKING RECEIPT & TAX INVOICE", pad, 92);

  // Right header Receipt ID card
  drawRoundedRect(doc, pageW - pad - 185, 30, 185, 76, 10, "#ffffff");
  doc.fillColor("#64748b").font("Helvetica-Bold").fontSize(8).text("BOOKING ID", pageW - pad - 170, 42);
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(14).text(booking.bookingId, pageW - pad - 170, 54);
  doc.fillColor("#64748b").font("Helvetica").fontSize(8).text(`Issued: ${fmtDate(booking.createdAt || new Date())}`, pageW - pad - 170, 74);
  // Status pill inside card
  drawRoundedRect(doc, pageW - pad - 170, 86, 82, 14, 7, sc.bg, sc.border);
  doc.fillColor(sc.text).font("Helvetica-Bold").fontSize(7.5).text(booking.bookingStatus.toUpperCase(), pageW - pad - 170, 90, { width: 82, align: "center" });

  // ============ GUEST & PROPERTY TWO-COLUMN COLOR CARDS ============
  let y = 162;
  const colGap = 16;
  const cardW = (contentW - colGap) / 2;

  // Guest Card
  drawRoundedRect(doc, pad, y, cardW, 118, 10, "#f8fafc", "#e2e8f0");
  doc.rect(pad, y, cardW, 24).fill("#0f172a");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(9).text("GUEST DETAILS", pad + 14, y + 8);
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(12).text(booking.guestName || "Guest", pad + 14, y + 36, { width: cardW - 28 });
  doc.fillColor("#475569").font("Helvetica").fontSize(9.5);
  doc.text(`Email: ${booking.email || "N/A"}`, pad + 14, y + 58, { width: cardW - 28 });
  doc.text(`Phone: ${booking.phone || "N/A"}`, pad + 14, y + 74, { width: cardW - 28 });
  doc.text(`Payment Status: ${booking.paymentStatus || "Pending"}`, pad + 14, y + 90, { width: cardW - 28 });

  // Property Card
  const px = pad + cardW + colGap;
  drawRoundedRect(doc, px, y, cardW, 118, 10, "#fff1f2", "#fecdd3");
  doc.rect(px, y, cardW, 24).fill("#e11d48");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(9).text("PROPERTY & HOST DETAILS", px + 14, y + 8);
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(12).text(propertyTitle, px + 14, y + 36, { width: cardW - 28, ellipsis: true });
  doc.fillColor("#475569").font("Helvetica").fontSize(9.5);
  doc.text(`Type: ${propertyType}  |  Location: ${propertyLoc}`, px + 14, y + 58, { width: cardW - 28 });
  doc.text(`Host: ${hostName}`, px + 14, y + 74, { width: cardW - 28 });
  doc.text(`Host Contact: ${hostPhone}`, px + 14, y + 90, { width: cardW - 28 });

  // ============ STAY SUMMARY COLOR STRIP ============
  y += 140;
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(10).text("STAY SUMMARY", pad, y);
  y += 16;

  const stayItems = [
    { label: "CHECK-IN DATE", val: fmtDate(booking.checkInDate), bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
    { label: "CHECK-OUT DATE", val: fmtDate(booking.checkOutDate), bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
    { label: "ARRIVAL TIME", val: booking.bookingTime || "14:00", bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
    { label: "ROOM / TABLE", val: booking.roomNumber || "Auto-Assigned", bg: "#fff1f2", color: "#be123c", border: "#fecdd3" },
  ];
  const sGap = 10;
  const sW = (contentW - sGap * 3) / 4;

  stayItems.forEach((item, i) => {
    const sx = pad + i * (sW + sGap);
    drawRoundedRect(doc, sx, y, sW, 54, 8, item.bg, item.border);
    doc.fillColor("#64748b").font("Helvetica-Bold").fontSize(7).text(item.label, sx + 8, y + 12, { width: sW - 16, align: "center" });
    doc.fillColor(item.color).font("Helvetica-Bold").fontSize(11).text(item.val, sx + 8, y + 28, { width: sW - 16, align: "center" });
  });

  // Secondary counts bar
  y += 66;
  drawRoundedRect(doc, pad, y, contentW, 28, 6, "#f8fafc", "#e2e8f0");
  doc.fillColor("#334155").font("Helvetica-Bold").fontSize(9);
  doc.text(`Duration: ${booking.numberOfNights} Night(s)`, pad + 18, y + 9);
  doc.text(`Guests: ${booking.numberOfGuests}`, pad + 200, y + 9);
  doc.text(`Rooms / Units: ${booking.numberOfRooms}`, pad + 330, y + 9);
  doc.text(`Category: ${propertyType}`, pad + 430, y + 9, { width: 85, align: "right" });

  // ============ ITEMIZED TARIFF TABLE ============
  y += 50;
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(10).text("ITEMIZED PAYMENT BREAKDOWN", pad, y);
  y += 16;

  // Table header
  drawRoundedRect(doc, pad, y, contentW, 30, 6, "#0f172a");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(9);
  doc.text("DESCRIPTION", pad + 14, y + 10);
  doc.text("QTY / NIGHTS", pad + 255, y + 10, { width: 80, align: "center" });
  doc.text("RATE", pad + 340, y + 10, { width: 85, align: "right" });
  doc.text("AMOUNT", pad + 430, y + 10, { width: 78, align: "right" });
  y += 34;

  // Row 1: Accommodation Charge
  drawRoundedRect(doc, pad, y, contentW, 36, 4, "#f8fafc", "#e2e8f0");
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(9.5).text(`${propertyTitle} (${propertyType})`, pad + 14, y + 8, { width: 235 });
  doc.fillColor("#64748b").font("Helvetica").fontSize(8).text(`Room/Table: ${booking.roomNumber || "Auto-Assigned"}  |  ${booking.numberOfRooms} unit(s)`, pad + 14, y + 21);
  doc.fillColor("#0f172a").font("Helvetica").fontSize(9.5);
  doc.text(`${booking.numberOfNights} x ${booking.numberOfRooms}`, pad + 255, y + 13, { width: 80, align: "center" });
  doc.text(fmtCurrency(booking.pricePerNight), pad + 340, y + 13, { width: 85, align: "right" });
  doc.font("Helvetica-Bold").text(fmtCurrency(booking.subtotal), pad + 430, y + 13, { width: 78, align: "right" });
  y += 40;

  // Row 2: GST Tax
  drawRoundedRect(doc, pad, y, contentW, 32, 4, "#ffffff", "#e2e8f0");
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(9.5).text("Goods & Services Tax (GST @ 18%)", pad + 14, y + 11);
  doc.fillColor("#334155").font("Helvetica").fontSize(9.5);
  doc.text("18%", pad + 255, y + 11, { width: 80, align: "center" });
  doc.text(fmtCurrency(booking.subtotal), pad + 340, y + 11, { width: 85, align: "right" });
  doc.font("Helvetica-Bold").text(fmtCurrency(booking.tax), pad + 430, y + 11, { width: 78, align: "right" });
  y += 42;

  // Totals Summary Box
  const totW = 240;
  const totX = pad + contentW - totW;
  doc.fillColor("#475569").font("Helvetica").fontSize(9.5).text("Subtotal:", totX, y);
  doc.fillColor("#0f172a").font("Helvetica-Bold").text(fmtCurrency(booking.subtotal), totX, y, { width: totW, align: "right" });
  y += 18;
  doc.fillColor("#475569").font("Helvetica").fontSize(9.5).text("Taxes & Fees (18% GST):", totX, y);
  doc.fillColor("#0f172a").font("Helvetica-Bold").text(fmtCurrency(booking.tax), totX, y, { width: totW, align: "right" });
  y += 22;

  // Grand Total Color Banner
  drawRoundedRect(doc, totX - 10, y, totW + 10, 40, 8, "#fe424d");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(11).text("GRAND TOTAL", totX + 4, y + 14);
  doc.fontSize(15).text(fmtCurrency(booking.totalAmount), totX, y + 12, { width: totW - 10, align: "right" });

  // Special Request Box on the left of totals
  if (booking.specialRequest) {
    drawRoundedRect(doc, pad, y - 40, contentW - totW - 24, 80, 8, "#fffbeb", "#fde68a");
    doc.fillColor("#92400e").font("Helvetica-Bold").fontSize(8.5).text("SPECIAL REQUEST", pad + 12, y - 28);
    doc.fillColor("#78350f").font("Helvetica").fontSize(9).text(booking.specialRequest, pad + 12, y - 13, { width: contentW - totW - 48 });
  }

  // ============ TERMS & VERIFIED STAMP ============
  y += 72;
  drawRoundedRect(doc, pad, y, contentW, 88, 8, "#f8fafc", "#e2e8f0");
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(9).text("IMPORTANT BOOKING NOTES & TERMS", pad + 14, y + 12);
  doc.fillColor("#475569").font("Helvetica").fontSize(8.3).list(
    [
      "Please carry a valid government-issued photo ID along with this printed or digital receipt at check-in.",
      "Standard check-in and arrival time are mentioned above; early check-in is subject to property availability.",
      "All applicable GST taxes (18%) are itemized above as per booking tariff.",
      "This is a computer-generated official SmartTourism receipt and does not require a physical signature.",
    ],
    pad + 14,
    y + 28,
    { width: contentW - 165, lineGap: 3 }
  );

  // Verified Badge Stamp
  drawRoundedRect(doc, pageW - pad - 132, y + 18, 118, 52, 8, "#dcfce7", "#16a34a");
  doc.fillColor("#15803d").font("Helvetica-Bold").fontSize(10).text("VERIFIED", pageW - pad - 132, y + 30, { width: 118, align: "center" });
  doc.fontSize(7.5).font("Helvetica").text("SmartTourism System", pageW - pad - 132, y + 46, { width: 118, align: "center" });
  doc.text(`ID: ${booking.bookingId}`, pageW - pad - 132, y + 57, { width: 118, align: "center" });

  // ============ FOOTER BAR ============
  doc.rect(0, pageH - 52, pageW, 52).fill("#0f172a");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(9.5).text("Thank you for choosing SmartTourism!", pad, pageH - 36);
  doc.fillColor("#cbd5e1").font("Helvetica").fontSize(8).text("SmartTourism Hospitality & Travel Booking System  |  Official A4 Receipt", pad, pageH - 22);
  doc.fillColor("#fb7185").font("Helvetica-Bold").fontSize(8).text("Page 1 of 1", pageW - pad - 80, pageH - 29, { width: 80, align: "right" });

  doc.end();
}

module.exports = { streamBookingReceiptPdf };
