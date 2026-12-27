const ExcelJS = require("exceljs");

function styleHeaderRow(row, argbColor = "FF1E293B") {
  row.height = 26;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: argbColor },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
}

function styleDataRow(row, index) {
  row.height = 22;
  const isEven = index % 2 === 0;
  row.eachCell((cell) => {
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: false };
    if (isEven) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF8FAFC" },
      };
    }
    cell.border = {
      top: { style: "thin", color: { argb: "FFE2E8F0" } },
      bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };
  });
}

function fmtDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function fmtDateTime(d) {
  if (!d) return "";
  return new Date(d).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Generates and streams an Excel workbook of bookings.
 */
async function exportBookingsToExcel(res, bookings, filename = "bookings-report.xlsx", sheetTitle = "Bookings Report") {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Smart Tourism System";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetTitle, {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Booking ID", key: "bookingId", width: 18 },
    { header: "Property", key: "property", width: 28 },
    { header: "Category", key: "category", width: 14 },
    { header: "Admin / Host", key: "host", width: 18 },
    { header: "Guest Name", key: "guestName", width: 20 },
    { header: "Guest Email", key: "email", width: 26 },
    { header: "Guest Phone / WA", key: "phone", width: 16 },
    { header: "Room / Table No.", key: "roomNumber", width: 16 },
    { header: "Check-In Date", key: "checkInDate", width: 15 },
    { header: "Booking Time", key: "bookingTime", width: 14 },
    { header: "Check-Out Date", key: "checkOutDate", width: 15 },
    { header: "Nights", key: "nights", width: 9 },
    { header: "Guests", key: "guests", width: 9 },
    { header: "Rooms", key: "rooms", width: 9 },
    { header: "Subtotal (INR)", key: "subtotal", width: 15 },
    { header: "Tax (INR)", key: "tax", width: 13 },
    { header: "Total Amount (INR)", key: "totalAmount", width: 18 },
    { header: "Booking Status", key: "bookingStatus", width: 15 },
    { header: "Payment Status", key: "paymentStatus", width: 15 },
    { header: "Special Request", key: "specialRequest", width: 24 },
    { header: "Booked At", key: "createdAt", width: 22 },
  ];

  styleHeaderRow(sheet.getRow(1), "FF0F172A");

  let totalRevenue = 0;
  let totalTax = 0;
  let totalSubtotal = 0;

  bookings.forEach((b, idx) => {
    const subtotal = Number(b.subtotal || 0);
    const tax = Number(b.tax || 0);
    const total = Number(b.totalAmount || 0);
    if (b.bookingStatus !== "Cancelled") {
      totalSubtotal += subtotal;
      totalTax += tax;
      totalRevenue += total;
    }

    const row = sheet.addRow({
      bookingId: b.bookingId || "",
      property: b.listing ? b.listing.title : "Deleted Property",
      category: b.bookingType || (b.listing ? b.listing.category : "Hotel"),
      host: b.listing && b.listing.owner ? b.listing.owner.username : "",
      guestName: b.guestName || "",
      email: b.email || "",
      phone: b.phone || "",
      roomNumber: b.roomNumber || "Auto-Assigned",
      checkInDate: fmtDate(b.checkInDate),
      bookingTime: b.bookingTime || "Standard",
      checkOutDate: fmtDate(b.checkOutDate),
      nights: b.numberOfNights || 0,
      guests: b.numberOfGuests || 0,
      rooms: b.numberOfRooms || 0,
      subtotal,
      tax,
      totalAmount: total,
      bookingStatus: b.bookingStatus || "",
      paymentStatus: b.paymentStatus || "",
      specialRequest: b.specialRequest || "",
      createdAt: fmtDateTime(b.createdAt),
    });

    row.getCell("subtotal").numFmt = "₹#,##0";
    row.getCell("tax").numFmt = "₹#,##0";
    row.getCell("totalAmount").numFmt = "₹#,##0";
    styleDataRow(row, idx);
  });

  // Totals row
  const totalsRow = sheet.addRow({
    bookingId: "TOTAL (Active)",
    nights: bookings.length + " records",
    subtotal: totalSubtotal,
    tax: totalTax,
    totalAmount: totalRevenue,
  });
  totalsRow.height = 24;
  totalsRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    };
  });
  totalsRow.getCell("subtotal").numFmt = "₹#,##0";
  totalsRow.getCell("tax").numFmt = "₹#,##0";
  totalsRow.getCell("totalAmount").numFmt = "₹#,##0";

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

/**
 * Generates and streams an Excel workbook of listings/properties.
 */
async function exportListingsToExcel(res, listings, filename = "properties-report.xlsx") {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Smart Tourism System";
  const sheet = workbook.addWorksheet("Properties Report", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Title", key: "title", width: 30 },
    { header: "Category", key: "category", width: 15 },
    { header: "Price / Night (INR)", key: "price", width: 18 },
    { header: "Location", key: "location", width: 22 },
    { header: "Country", key: "country", width: 16 },
    { header: "Rooms / Tables", key: "roomNumbers", width: 24 },
    { header: "Contact WhatsApp", key: "contactPhone", width: 18 },
    { header: "Owner / Admin", key: "owner", width: 18 },
    { header: "Total Bookings", key: "bookingCount", width: 15 },
  ];

  styleHeaderRow(sheet.getRow(1), "FF0F172A");

  listings.forEach((l, idx) => {
    const row = sheet.addRow({
      title: l.title || "",
      category: l.category || "Hotel",
      price: Number(l.price || 0),
      location: l.location || "",
      country: l.country || "",
      roomNumbers: Array.isArray(l.roomNumbers) ? l.roomNumbers.join(", ") : "",
      contactPhone: l.contactPhone || (l.owner && l.owner.phone) || "",
      owner: l.owner ? l.owner.username : "",
      bookingCount: l.bookingCount || 0,
    });
    row.getCell("price").numFmt = "₹#,##0";
    styleDataRow(row, idx);
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

/**
 * Generates and streams an Excel workbook of admin accounts / verification requests.
 */
async function exportAdminsToExcel(res, admins, filename = "admins-report.xlsx") {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Smart Tourism System";
  const sheet = workbook.addWorksheet("Admin Requests", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Name / Username", key: "username", width: 22 },
    { header: "Business / Property Name", key: "businessName", width: 26 },
    { header: "Email", key: "email", width: 28 },
    { header: "Phone / WhatsApp", key: "phone", width: 18 },
    { header: "Approval Status", key: "approvalStatus", width: 16 },
    { header: "Properties Count", key: "listingCount", width: 16 },
    { header: "Requested At", key: "createdAt", width: 22 },
    { header: "Approved At", key: "approvedAt", width: 22 },
    { header: "Rejection Reason", key: "rejectionReason", width: 26 },
  ];

  styleHeaderRow(sheet.getRow(1), "FF4C1D95");

  admins.forEach((a, idx) => {
    const row = sheet.addRow({
      username: a.username || "",
      businessName: a.businessName || "",
      email: a.email || "",
      phone: a.phone || "",
      approvalStatus: (a.approvalStatus || "pending").toUpperCase(),
      listingCount: a.listingCount || 0,
      createdAt: fmtDateTime(a.createdAt),
      approvedAt: a.approvedAt ? fmtDateTime(a.approvedAt) : "",
      rejectionReason: a.rejectionReason || "",
    });
    styleDataRow(row, idx);
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

/**
 * Generates and streams an Excel workbook of regular user accounts.
 */
async function exportUsersToExcel(res, users, filename = "users-report.xlsx") {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Smart Tourism System";
  const sheet = workbook.addWorksheet("Registered Users", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Username / Name", key: "username", width: 22 },
    { header: "Email", key: "email", width: 28 },
    { header: "Phone / WhatsApp", key: "phone", width: 18 },
    { header: "Role", key: "role", width: 14 },
    { header: "Bookings Count", key: "bookingCount", width: 16 },
    { header: "Active Spend (INR)", key: "totalSpent", width: 18 },
    { header: "Joined At", key: "createdAt", width: 22 },
  ];

  styleHeaderRow(sheet.getRow(1), "FF4C1D95");

  users.forEach((u, idx) => {
    const row = sheet.addRow({
      username: u.username || "",
      email: u.email || "",
      phone: u.phone || "N/A",
      role: (u.role || "user").toUpperCase(),
      bookingCount: u.bookingCount || 0,
      totalSpent: Number(u.totalSpent || 0),
      createdAt: u.createdAt ? fmtDateTime(u.createdAt) : "—",
    });
    row.getCell("totalSpent").numFmt = "₹#,##0";
    styleDataRow(row, idx);
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

module.exports = {
  exportBookingsToExcel,
  exportListingsToExcel,
  exportAdminsToExcel,
  exportUsersToExcel,
};
