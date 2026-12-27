const Booking = require("../../shared/models/booking");
const Listing = require("../../shared/models/listing");
const {
  isValidGmail,
  isValidPhone,
  normalizePhone,
} = require("../../shared/utils/validators");
const { streamBookingReceiptPdf } = require("../../shared/utils/receiptPdf");

module.exports.createBooking = async (req, res) => {
  const { id } = req.params;
  const {
    checkInDate,
    checkOutDate,
    bookingTime,
    roomNumber,
    numberOfGuests,
    numberOfRooms,
    guestName,
    email,
    phone,
    specialRequest,
  } = req.body;

  const listing = await Listing.findById(id).populate("owner");
  if (!listing) {
    req.flash("error", "Property not found!");
    return res.redirect("/listings");
  }

  const cleanEmail = String(email || req.user.email || "").trim().toLowerCase();
  const cleanPhone = normalizePhone(phone || req.user.phone || "");

  if (!isValidGmail(cleanEmail)) {
    req.flash("error", "Please enter a valid @gmail.com email address to book.");
    return res.redirect(`/listings/${id}`);
  }

  if (!isValidPhone(cleanPhone)) {
    req.flash("error", "Please enter a valid 10-digit phone number to book.");
    return res.redirect(`/listings/${id}`);
  }

  const checkIn = new Date(checkInDate);
  const checkOut = new Date(checkOutDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
    req.flash("error", "Please provide valid check-in and check-out dates.");
    return res.redirect(`/listings/${id}`);
  }

  if (checkIn < today) {
    req.flash("error", "Check-in date cannot be in the past.");
    return res.redirect(`/listings/${id}`);
  }

  if (checkOut <= checkIn) {
    req.flash("error", "Check-out date must be after check-in date.");
    return res.redirect(`/listings/${id}`);
  }

  const overlapQuery = {
    listing: id,
    bookingStatus: { $ne: "Cancelled" },
    $or: [{ checkInDate: { $lt: checkOut }, checkOutDate: { $gt: checkIn } }],
  };
  if (roomNumber && roomNumber !== "Auto-Assigned") {
    overlapQuery.roomNumber = roomNumber;
  }

  const existingOverlap = await Booking.findOne(overlapQuery);
  if (existingOverlap) {
    req.flash(
      "error",
      roomNumber && roomNumber !== "Auto-Assigned"
        ? `Room/Table ${roomNumber} is already booked for those dates. Please pick another room or date.`
        : "This property is not available for the selected dates. Please choose different dates."
    );
    return res.redirect(`/listings/${id}`);
  }

  const timeDiff = checkOut.getTime() - checkIn.getTime();
  const numberOfNights = Math.ceil(timeDiff / (1000 * 3600 * 24));
  const pricePerNight = listing.price || 0;
  const roomsCount = parseInt(numberOfRooms, 10) || 1;
  const subtotal = pricePerNight * numberOfNights * roomsCount;
  const tax = Math.round(subtotal * 0.18);
  const totalAmount = subtotal + tax;

  const randomNum = Math.floor(10000 + Math.random() * 90000);
  const bookingId = `ST-${new Date().getFullYear()}-${randomNum}`;

  const assignedRoom =
    roomNumber && String(roomNumber).trim() !== ""
      ? String(roomNumber).trim()
      : listing.roomNumbers && listing.roomNumbers.length > 0
      ? listing.roomNumbers[0]
      : "Auto-Assigned";

  const newBooking = new Booking({
    bookingId,
    user: req.user._id,
    listing: listing._id,
    bookingType: listing.category || "Hotel",
    roomNumber: assignedRoom,
    bookingTime: String(bookingTime || "14:00").trim(),
    guestName: String(guestName || req.user.username).trim(),
    email: cleanEmail,
    phone: cleanPhone,
    checkInDate: checkIn,
    checkOutDate: checkOut,
    numberOfGuests: parseInt(numberOfGuests, 10) || 1,
    numberOfRooms: roomsCount,
    specialRequest: String(specialRequest || "").trim(),
    numberOfNights,
    pricePerNight,
    subtotal,
    tax,
    totalAmount,
    bookingStatus: "Confirmed",
    paymentStatus: "Pending",
  });

  await newBooking.save();

  req.flash(
    "success",
    `Booking Confirmed! Booking ID: ${newBooking.bookingId}. Your A4 receipt is ready.`
  );
  res.redirect(`/bookings/${newBooking._id}/confirmation`);
};

module.exports.renderConfirmation = async (req, res) => {
  const { id } = req.params;
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");

  if (!booking) {
    req.flash("error", "Booking not found!");
    return res.redirect("/listings");
  }

  if (
    !booking.user.equals(req.user._id) &&
    req.user.role !== "admin" &&
    req.user.role !== "superadmin"
  ) {
    req.flash("error", "Unauthorized access!");
    return res.redirect("/listings");
  }

  res.render("bookings/confirmation", { booking });
};

module.exports.renderReceipt = async (req, res) => {
  const { id } = req.params;
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");

  if (!booking) {
    req.flash("error", "Booking not found!");
    return res.redirect("/bookings");
  }

  if (
    !booking.user.equals(req.user._id) &&
    req.user.role !== "admin" &&
    req.user.role !== "superadmin"
  ) {
    req.flash("error", "Unauthorized access!");
    return res.redirect("/bookings");
  }

  res.render("bookings/receipt", {
    booking,
    pdfUrl: `/bookings/${booking._id}/receipt/pdf`,
    backUrl: `/bookings/${booking._id}/confirmation`,
  });
};

module.exports.downloadReceiptPdf = async (req, res) => {
  const { id } = req.params;
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");

  if (!booking) {
    req.flash("error", "Booking not found!");
    return res.redirect("/bookings");
  }

  if (
    !booking.user.equals(req.user._id) &&
    req.user.role !== "admin" &&
    req.user.role !== "superadmin"
  ) {
    req.flash("error", "Unauthorized access!");
    return res.redirect("/bookings");
  }

  streamBookingReceiptPdf(res, booking);
};

module.exports.index = async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id })
    .populate("listing")
    .sort({ createdAt: -1 });

  res.render("bookings/index", { bookings });
};

module.exports.show = async (req, res) => {
  const { id } = req.params;
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");

  if (!booking) {
    req.flash("error", "Booking not found!");
    return res.redirect("/bookings");
  }

  if (
    !booking.user.equals(req.user._id) &&
    req.user.role !== "admin" &&
    req.user.role !== "superadmin"
  ) {
    req.flash("error", "Unauthorized access!");
    return res.redirect("/bookings");
  }

  res.render("bookings/show", { booking });
};

module.exports.cancelBooking = async (req, res) => {
  const { id } = req.params;
  const booking = await Booking.findById(id);

  if (!booking) {
    req.flash("error", "Booking not found!");
    return res.redirect("/bookings");
  }

  if (
    !booking.user.equals(req.user._id) &&
    req.user.role !== "admin" &&
    req.user.role !== "superadmin"
  ) {
    req.flash("error", "Unauthorized access!");
    return res.redirect("/bookings");
  }

  if (booking.bookingStatus === "Cancelled") {
    req.flash("error", "This booking is already cancelled.");
    return res.redirect(`/bookings/${id}`);
  }

  booking.bookingStatus = "Cancelled";
  await booking.save();

  req.flash("success", "Booking has been cancelled successfully.");
  res.redirect(`/bookings/${id}`);
};
