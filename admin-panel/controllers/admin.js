const mongoose = require("mongoose");
const Booking = require("../../shared/models/booking");
const Listing = require("../../shared/models/listing");
const { listingSchema } = require("../../shared/schema.js");
const { normalizePhone, isValidPhone } = require("../../shared/utils/validators");
const { streamBookingReceiptPdf } = require("../../shared/utils/receiptPdf");
const {
  exportBookingsToExcel,
  exportListingsToExcel,
} = require("../../shared/utils/excelExport");

async function getMyListingIds(user) {
  const mine = await Listing.find({ owner: user._id }, "_id");
  return mine.map((l) => l._id);
}

function parseRoomNumbers(raw) {
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
}

function toStringArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  return String(val)
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

module.exports.dashboard = async (req, res) => {
  const listingIds = await getMyListingIds(req.user);
  const bookingScope = { listing: { $in: listingIds } };

  const [
    totalListings,
    totalBookings,
    pendingBookings,
    confirmedBookings,
    cancelledBookings,
    completedBookings,
  ] = await Promise.all([
    Listing.countDocuments({ owner: req.user._id }),
    Booking.countDocuments(bookingScope),
    Booking.countDocuments({ ...bookingScope, bookingStatus: "Pending" }),
    Booking.countDocuments({ ...bookingScope, bookingStatus: "Confirmed" }),
    Booking.countDocuments({ ...bookingScope, bookingStatus: "Cancelled" }),
    Booking.countDocuments({ ...bookingScope, bookingStatus: "Completed" }),
  ]);

  const revenueResult = await Booking.aggregate([
    { $match: { ...bookingScope, bookingStatus: { $ne: "Cancelled" } } },
    { $group: { _id: null, total: { $sum: "$totalAmount" } } },
  ]);
  const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingCheckIns = await Booking.find({
    ...bookingScope,
    checkInDate: { $gte: today },
    bookingStatus: { $ne: "Cancelled" },
  })
    .populate("listing")
    .populate("user")
    .sort({ checkInDate: 1 })
    .limit(6);

  const recentBookings = await Booking.find(bookingScope)
    .populate("listing")
    .populate("user")
    .sort({ createdAt: -1 })
    .limit(8);

  res.render("admin/dashboard", {
    title: "Admin Dashboard",
    stats: {
      totalListings,
      totalBookings,
      pendingBookings,
      confirmedBookings,
      cancelledBookings,
      completedBookings,
      totalRevenue,
    },
    upcomingCheckIns,
    recentBookings,
  });
};

module.exports.bookingsIndex = async (req, res) => {
  const { search, status, dateFilter } = req.query;
  const listingIds = await getMyListingIds(req.user);

  const filter = { listing: { $in: listingIds } };
  if (status && status !== "All") {
    filter.bookingStatus = status;
  }

  if (dateFilter) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    if (dateFilter === "today") {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      filter.checkInDate = { $gte: now, $lt: tomorrow };
    } else if (dateFilter === "upcoming") {
      filter.checkInDate = { $gte: now };
    } else if (dateFilter === "this_week") {
      const weekLater = new Date(now);
      weekLater.setDate(weekLater.getDate() + 7);
      filter.checkInDate = { $gte: now, $lte: weekLater };
    }
  }

  let bookings = await Booking.find(filter)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user")
    .sort({ createdAt: -1 });

  if (search && search.trim() !== "") {
    const q = search.trim().toLowerCase();
    bookings = bookings.filter((b) => {
      const bId = b.bookingId ? b.bookingId.toLowerCase() : "";
      const gName = b.guestName ? b.guestName.toLowerCase() : "";
      const email = b.email ? b.email.toLowerCase() : "";
      const phone = b.phone ? b.phone.toLowerCase() : "";
      const room = b.roomNumber ? b.roomNumber.toLowerCase() : "";
      const propTitle = b.listing && b.listing.title ? b.listing.title.toLowerCase() : "";
      return (
        bId.includes(q) ||
        gName.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        room.includes(q) ||
        propTitle.includes(q)
      );
    });
  }

  res.render("admin/bookings", {
    title: "Booking Management",
    bookings,
    currentSearch: search || "",
    currentStatus: status || "All",
    currentDateFilter: dateFilter || "all",
  });
};

module.exports.exportBookings = async (req, res) => {
  const listingIds = await getMyListingIds(req.user);
  const filter = { listing: { $in: listingIds } };
  if (req.query.status && req.query.status !== "All") {
    filter.bookingStatus = req.query.status;
  }

  const bookings = await Booking.find(filter)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user")
    .sort({ createdAt: -1 });

  const dateStamp = new Date().toISOString().slice(0, 10);
  await exportBookingsToExcel(
    res,
    bookings,
    `smart-tourism-bookings-${dateStamp}.xlsx`,
    "Bookings Record"
  );
};

module.exports.updateBookingStatus = async (req, res) => {
  const { id } = req.params;
  const { bookingStatus, paymentStatus } = req.body;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid booking ID.");
    return res.redirect("/admin/bookings");
  }

  const booking = await Booking.findById(id).populate("listing");
  if (!booking) {
    req.flash("error", "Booking not found!");
    return res.redirect("/admin/bookings");
  }

  if (
    !booking.listing ||
    !booking.listing.owner ||
    !booking.listing.owner.equals(req.user._id)
  ) {
    req.flash("error", "You don't have permission to update this booking.");
    return res.redirect("/admin/bookings");
  }

  if (bookingStatus) booking.bookingStatus = bookingStatus;
  if (paymentStatus) booking.paymentStatus = paymentStatus;
  await booking.save();

  req.flash(
    "success",
    `Booking ${booking.bookingId} updated to '${booking.bookingStatus}'.`
  );
  res.redirect("/admin/bookings");
};

module.exports.renderReceipt = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid booking ID.");
    return res.redirect("/admin/bookings");
  }
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");
  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/admin/bookings");
  }
  if (!booking.listing || !booking.listing.owner || !booking.listing.owner.equals(req.user._id)) {
    req.flash("error", "You don't have permission to view this receipt.");
    return res.redirect("/admin/bookings");
  }
  res.render("receipt", {
    booking,
    pdfUrl: `/admin/bookings/${booking._id}/receipt/pdf`,
    backUrl: "/admin/bookings",
  });
};

module.exports.downloadReceiptPdf = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid booking ID.");
    return res.redirect("/admin/bookings");
  }
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");
  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/admin/bookings");
  }
  if (!booking.listing || !booking.listing.owner || !booking.listing.owner.equals(req.user._id)) {
    req.flash("error", "You don't have permission to download this receipt.");
    return res.redirect("/admin/bookings");
  }
  streamBookingReceiptPdf(res, booking);
};

module.exports.listingsIndex = async (req, res) => {
  const listings = await Listing.find({ owner: req.user._id })
    .populate("owner")
    .sort({ createdAt: -1 });

  const listingsWithCounts = await Promise.all(
    listings.map(async (l) => {
      const bookingCount = await Booking.countDocuments({ listing: l._id });
      return { ...l.toObject(), bookingCount };
    })
  );

  res.render("admin/listings", {
    title: "My Properties",
    listings: listingsWithCounts,
  });
};

module.exports.exportListings = async (req, res) => {
  const listings = await Listing.find({ owner: req.user._id })
    .populate("owner")
    .sort({ createdAt: -1 });

  const listingsWithCounts = await Promise.all(
    listings.map(async (l) => {
      const bookingCount = await Booking.countDocuments({ listing: l._id });
      return { ...l.toObject(), bookingCount };
    })
  );

  const dateStamp = new Date().toISOString().slice(0, 10);
  await exportListingsToExcel(
    res,
    listingsWithCounts,
    `smart-tourism-properties-${dateStamp}.xlsx`
  );
};

module.exports.renderNewListing = (req, res) => {
  res.render("admin/listing-form", {
    title: "Add New Property",
    listing: null,
    categories: Listing.CATEGORIES,
    preferenceTags: Listing.PREFERENCE_TAGS,
    amenityOptions: Listing.AMENITY_OPTIONS,
    formAction: "/admin/listings",
    isEdit: false,
  });
};

module.exports.createListing = async (req, res) => {
  const { error } = listingSchema.validate(req.body);
  if (error) {
    req.flash("error", error.details.map((e) => e.message).join(", "));
    return res.redirect("/admin/listings/new");
  }

  const data = req.body.listing;
  const contactPhone = data.contactPhone
    ? normalizePhone(data.contactPhone)
    : req.user.phone || "";

  if (contactPhone && !isValidPhone(contactPhone)) {
    req.flash("error", "Contact WhatsApp number must be exactly 10 digits.");
    return res.redirect("/admin/listings/new");
  }

  const rooms = parseRoomNumbers(data.roomNumbers);
  const preferenceTags = toStringArray(data.preferenceTags);
  const amenities = toStringArray(data.amenities);

  const files = Array.isArray(req.files) ? req.files : [];
  const images = files.slice(0, 10).map((f) => ({
    url: f.path,
    filename: f.filename,
  }));

  if (data.image && data.image.url && data.image.url.trim() !== "" && images.length < 10) {
    images.push({ url: data.image.url.trim(), filename: "external-url" });
  }

  if (images.length === 0) {
    images.push({
      url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80",
      filename: "default-hotel",
    });
  }

  const newListing = new Listing({
    title: data.title,
    category: data.category || "Hotel",
    preferenceTags,
    amenities,
    description: data.description,
    price: Number(data.price),
    location: data.location,
    country: data.country,
    roomNumbers: rooms,
    totalRooms: Number(data.totalRooms) || Math.max(rooms.length, 1),
    contactPhone,
    owner: req.user._id,
    images,
    image: images[0],
  });

  await newListing.save();
  req.flash("success", `Property "${newListing.title}" published!`);
  res.redirect("/admin/listings");
};

module.exports.renderEditListing = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid property ID.");
    return res.redirect("/admin/listings");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Property not found.");
    return res.redirect("/admin/listings");
  }

  if (!listing.owner || !listing.owner.equals(req.user._id)) {
    req.flash("error", "You can only edit your own properties.");
    return res.redirect("/admin/listings");
  }

  res.render("admin/listing-form", {
    title: "Edit Property",
    listing,
    categories: Listing.CATEGORIES,
    preferenceTags: Listing.PREFERENCE_TAGS,
    amenityOptions: Listing.AMENITY_OPTIONS,
    formAction: `/admin/listings/${listing._id}?_method=PUT`,
    isEdit: true,
  });
};

module.exports.updateListing = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid property ID.");
    return res.redirect("/admin/listings");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Property not found.");
    return res.redirect("/admin/listings");
  }

  if (!listing.owner || !listing.owner.equals(req.user._id)) {
    req.flash("error", "You can only edit your own properties.");
    return res.redirect("/admin/listings");
  }

  const data = req.body.listing || {};
  const contactPhone = data.contactPhone
    ? normalizePhone(data.contactPhone)
    : listing.contactPhone || req.user.phone || "";

  if (contactPhone && !isValidPhone(contactPhone)) {
    req.flash("error", "Contact WhatsApp number must be exactly 10 digits.");
    return res.redirect(`/admin/listings/${id}/edit`);
  }

  const rooms = parseRoomNumbers(data.roomNumbers);

  listing.title = data.title;
  listing.category = data.category || listing.category;
  listing.preferenceTags = toStringArray(data.preferenceTags);
  listing.amenities = toStringArray(data.amenities);
  listing.description = data.description;
  listing.price = Number(data.price);
  listing.location = data.location;
  listing.country = data.country;
  listing.roomNumbers = rooms;
  listing.totalRooms = Number(data.totalRooms) || Math.max(rooms.length, 1);
  listing.contactPhone = contactPhone;

  // Build updated images array (existing minus removed + newly uploaded, max 10)
  const removeList = toStringArray(req.body.removeImages);
  let currentImages =
    Array.isArray(listing.images) && listing.images.length > 0
      ? listing.images.map((img) => ({ url: img.url, filename: img.filename || "" }))
      : listing.image && listing.image.url
      ? [{ url: listing.image.url, filename: listing.image.filename || "" }]
      : [];

  if (removeList.length > 0) {
    currentImages = currentImages.filter((img) => !removeList.includes(img.url));
  }

  const uploadedFiles = Array.isArray(req.files) ? req.files : [];
  for (const f of uploadedFiles) {
    if (currentImages.length >= 10) break;
    currentImages.push({ url: f.path, filename: f.filename });
  }

  if (data.image && data.image.url && data.image.url.trim() !== "" && currentImages.length < 10) {
    const extUrl = data.image.url.trim();
    if (!currentImages.some((i) => i.url === extUrl)) {
      currentImages.push({ url: extUrl, filename: "external-url" });
    }
  }

  if (currentImages.length === 0) {
    currentImages.push({
      url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80",
      filename: "default-hotel",
    });
  }

  listing.images = currentImages.slice(0, 10);
  listing.image = listing.images[0];

  await listing.save();
  req.flash("success", `Property "${listing.title}" updated!`);
  res.redirect("/admin/listings");
};

module.exports.deleteListing = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid property ID.");
    return res.redirect("/admin/listings");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Property not found.");
    return res.redirect("/admin/listings");
  }

  if (!listing.owner || !listing.owner.equals(req.user._id)) {
    req.flash("error", "You can only delete your own properties.");
    return res.redirect("/admin/listings");
  }

  await Listing.findByIdAndDelete(id);
  req.flash("success", "Property deleted successfully.");
  res.redirect("/admin/listings");
};

module.exports.usersIndex = async (req, res) => {
  const listingIds = await getMyListingIds(req.user);
  const bookings = await Booking.find({ listing: { $in: listingIds } }).populate("user");

  const userMap = new Map();
  for (const b of bookings) {
    const key = b.user ? b.user._id.toString() : b.email;
    if (!userMap.has(key)) {
      userMap.set(key, {
        username: b.user ? b.user.username : b.guestName,
        email: b.email || (b.user ? b.user.email : ""),
        phone: b.phone || (b.user ? b.user.phone : ""),
        bookingCount: 1,
        totalSpent: b.bookingStatus !== "Cancelled" ? b.totalAmount : 0,
      });
    } else {
      const entry = userMap.get(key);
      entry.bookingCount += 1;
      if (b.bookingStatus !== "Cancelled") entry.totalSpent += b.totalAmount;
    }
  }

  res.render("admin/users", {
    title: "Property Guests",
    users: Array.from(userMap.values()),
  });
};
