const mongoose = require("mongoose");
const User = require("../../shared/models/user");
const Listing = require("../../shared/models/listing");
const Booking = require("../../shared/models/booking");
const {
  exportBookingsToExcel,
  exportListingsToExcel,
  exportAdminsToExcel,
  exportUsersToExcel,
} = require("../../shared/utils/excelExport");
const { streamBookingReceiptPdf } = require("../../shared/utils/receiptPdf");

module.exports.dashboard = async (req, res) => {
  const [
    pendingAdmins,
    approvedAdmins,
    rejectedAdmins,
    totalUsers,
    totalListings,
    totalBookings,
  ] = await Promise.all([
    User.countDocuments({ role: "admin", approvalStatus: "pending" }),
    User.countDocuments({ role: "admin", approvalStatus: "approved" }),
    User.countDocuments({ role: "admin", approvalStatus: "rejected" }),
    User.countDocuments({ role: "user" }),
    Listing.countDocuments(),
    Booking.countDocuments(),
  ]);

  const revenueAgg = await Booking.aggregate([
    { $match: { bookingStatus: { $ne: "Cancelled" } } },
    { $group: { _id: null, total: { $sum: "$totalAmount" } } },
  ]);
  const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

  const recentPendingRequests = await User.find({
    role: "admin",
    approvalStatus: "pending",
  })
    .sort({ createdAt: -1 })
    .limit(6);

  const recentUsersRaw = await User.find({ role: "user" })
    .sort({ createdAt: -1 })
    .limit(6);

  const recentUsers = await Promise.all(
    recentUsersRaw.map(async (u) => {
      const bookingCount = await Booking.countDocuments({ user: u._id });
      return { ...u.toObject(), bookingCount };
    })
  );

  const recentBookings = await Booking.find()
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user")
    .sort({ createdAt: -1 })
    .limit(6);

  res.render("superadmin/dashboard", {
    title: "Super Admin Control Center",
    stats: {
      pendingAdmins,
      approvedAdmins,
      rejectedAdmins,
      totalUsers,
      totalListings,
      totalBookings,
      totalRevenue,
    },
    recentPendingRequests,
    recentUsers,
    recentBookings,
  });
};

module.exports.adminsIndex = async (req, res) => {
  const statusFilter = req.query.status || "all";
  const query = { role: "admin" };
  if (["pending", "approved", "rejected"].includes(statusFilter)) {
    query.approvalStatus = statusFilter;
  }

  const admins = await User.find(query).sort({ createdAt: -1 });

  const adminsWithCounts = await Promise.all(
    admins.map(async (a) => {
      const listingCount = await Listing.countDocuments({ owner: a._id });
      return { ...a.toObject(), listingCount };
    })
  );

  const [pendingCount, approvedCount, rejectedCount] = await Promise.all([
    User.countDocuments({ role: "admin", approvalStatus: "pending" }),
    User.countDocuments({ role: "admin", approvalStatus: "approved" }),
    User.countDocuments({ role: "admin", approvalStatus: "rejected" }),
  ]);

  res.render("superadmin/admins", {
    title: "Admin Verification Requests",
    admins: adminsWithCounts,
    currentStatus: statusFilter,
    counts: { pendingCount, approvedCount, rejectedCount },
  });
};

module.exports.approveAdmin = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid admin ID.");
    return res.redirect("/superadmin/admins");
  }

  const admin = await User.findOne({ _id: id, role: "admin" });
  if (!admin) {
    req.flash("error", "Admin request not found.");
    return res.redirect("/superadmin/admins");
  }

  admin.approvalStatus = "approved";
  admin.approvedAt = new Date();
  admin.rejectionReason = "";
  await admin.save();

  req.flash(
    "success",
    `Approved! "${admin.username}" (${admin.email}) can now log in to the Admin Panel.`
  );
  res.redirect(req.get("Referrer") || "/superadmin/admins");
};

module.exports.rejectAdmin = async (req, res) => {
  const { id } = req.params;
  const reason = String(req.body.reason || "").trim();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid admin ID.");
    return res.redirect("/superadmin/admins");
  }

  const admin = await User.findOne({ _id: id, role: "admin" });
  if (!admin) {
    req.flash("error", "Admin request not found.");
    return res.redirect("/superadmin/admins");
  }

  admin.approvalStatus = "rejected";
  admin.rejectionReason = reason || "Verification declined by Super Admin.";
  await admin.save();

  req.flash(
    "success",
    `Rejected access request for "${admin.username}" (${admin.email}).`
  );
  res.redirect(req.get("Referrer") || "/superadmin/admins");
};

/**
 * Dedicated Super Admin Registered Users directory with accurate counts & spend.
 */
module.exports.usersIndex = async (req, res) => {
  const { search } = req.query;
  const users = await User.find({ role: "user" }).sort({ createdAt: -1 });

  let enrichedUsers = await Promise.all(
    users.map(async (u) => {
      const userBookings = await Booking.find({ user: u._id });
      const bookingCount = userBookings.length;
      const totalSpent = userBookings
        .filter((b) => b.bookingStatus !== "Cancelled")
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
      const lastBooking =
        userBookings.length > 0
          ? userBookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
          : null;
      return {
        ...u.toObject(),
        phone: u.phone || (lastBooking ? lastBooking.phone : ""),
        bookingCount,
        totalSpent,
        lastBookingDate: lastBooking ? lastBooking.createdAt : null,
      };
    })
  );

  if (search && search.trim() !== "") {
    const q = search.trim().toLowerCase();
    enrichedUsers = enrichedUsers.filter(
      (u) =>
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.phone || "").toLowerCase().includes(q)
    );
  }

  res.render("superadmin/users", {
    title: "All Registered Users",
    users: enrichedUsers,
    currentSearch: search || "",
  });
};

module.exports.exportUsers = async (req, res) => {
  const users = await User.find({ role: "user" }).sort({ createdAt: -1 });
  const enrichedUsers = await Promise.all(
    users.map(async (u) => {
      const userBookings = await Booking.find({ user: u._id });
      const bookingCount = userBookings.length;
      const totalSpent = userBookings
        .filter((b) => b.bookingStatus !== "Cancelled")
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
      const lastBooking = userBookings[0] || null;
      return {
        ...u.toObject(),
        phone: u.phone || (lastBooking ? lastBooking.phone : ""),
        bookingCount,
        totalSpent,
      };
    })
  );

  const dateStamp = new Date().toISOString().slice(0, 10);
  await exportUsersToExcel(res, enrichedUsers, `all-users-${dateStamp}.xlsx`);
};

module.exports.listingsIndex = async (req, res) => {
  const listings = await Listing.find()
    .populate("owner")
    .sort({ createdAt: -1 });

  const listingsWithCounts = await Promise.all(
    listings.map(async (l) => {
      const bookingCount = await Booking.countDocuments({ listing: l._id });
      return { ...l.toObject(), bookingCount };
    })
  );

  res.render("superadmin/listings", {
    title: "All Platform Properties",
    listings: listingsWithCounts,
  });
};

module.exports.bookingsIndex = async (req, res) => {
  const { search, status } = req.query;
  const filter = {};
  if (status && status !== "All") {
    filter.bookingStatus = status;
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
      const prop = b.listing && b.listing.title ? b.listing.title.toLowerCase() : "";
      return (
        bId.includes(q) ||
        gName.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        prop.includes(q)
      );
    });
  }

  res.render("superadmin/bookings", {
    title: "All Platform Bookings",
    bookings,
    currentSearch: search || "",
    currentStatus: status || "All",
  });
};

module.exports.exportBookings = async (req, res) => {
  const bookings = await Booking.find()
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user")
    .sort({ createdAt: -1 });

  const dateStamp = new Date().toISOString().slice(0, 10);
  await exportBookingsToExcel(
    res,
    bookings,
    `all-bookings-${dateStamp}.xlsx`,
    "All Bookings"
  );
};

module.exports.exportAdmins = async (req, res) => {
  const admins = await User.find({ role: "admin" }).sort({ createdAt: -1 });
  const adminsWithCounts = await Promise.all(
    admins.map(async (a) => {
      const listingCount = await Listing.countDocuments({ owner: a._id });
      return { ...a.toObject(), listingCount };
    })
  );

  const dateStamp = new Date().toISOString().slice(0, 10);
  await exportAdminsToExcel(res, adminsWithCounts, `admins-${dateStamp}.xlsx`);
};

module.exports.exportListings = async (req, res) => {
  const listings = await Listing.find()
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
    `all-properties-${dateStamp}.xlsx`
  );
};

module.exports.renderReceipt = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid booking ID.");
    return res.redirect("/superadmin/bookings");
  }
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");
  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/superadmin/bookings");
  }
  res.render("receipt", {
    booking,
    pdfUrl: `/superadmin/bookings/${booking._id}/receipt/pdf`,
    backUrl: "/superadmin/bookings",
  });
};

module.exports.downloadReceiptPdf = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid booking ID.");
    return res.redirect("/superadmin/bookings");
  }
  const booking = await Booking.findById(id)
    .populate({ path: "listing", populate: { path: "owner" } })
    .populate("user");
  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/superadmin/bookings");
  }
  streamBookingReceiptPdf(res, booking);
};
