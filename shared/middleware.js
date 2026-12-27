const Listing = require("./models/listing");

module.exports.isLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.redirectUrl = req.originalUrl;
    req.flash("error", "You must be logged in to continue!");
    return res.redirect("/login");
  }
  next();
};

module.exports.saveRedirectUrl = (req, res, next) => {
  if (req.session.redirectUrl) {
    res.locals.redirectUrl = req.session.redirectUrl;
  }
  next();
};

/**
 * Only the owning verified Admin may edit/delete a listing.
 * Super Admin is strictly blocked from creating/editing/deleting properties.
 */
module.exports.isOwner = async (req, res, next) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing || !req.user) {
    req.flash("error", "You don't have permission to do that!");
    return res.redirect(`/listings/${id}`);
  }
  if (req.user.role === "superadmin") {
    req.flash("error", "Super Admin is only for verification and monitoring, not managing properties.");
    return res.redirect(`/listings/${id}`);
  }
  if (!listing.owner || !listing.owner.equals(req.user._id)) {
    req.flash("error", "You don't have permission to modify this property!");
    return res.redirect(`/listings/${id}`);
  }
  next();
};

/**
 * Allows ONLY verified Admins (STRICTLY blocks Super Admin from Admin property-management routes).
 */
module.exports.isVerifiedAdminOnly = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.redirectUrl = req.originalUrl;
    req.flash("error", "Please log in as a verified Admin to access this page.");
    return res.redirect("/login");
  }
  if (req.user.role === "superadmin") {
    req.flash(
      "error",
      "Super Admin cannot add or manage properties. Only verified Admins can add hotels, villas, and restaurants."
    );
    return res.redirect("/superadmin");
  }
  if (req.user.role !== "admin") {
    req.flash("error", "Access Denied: Verified Admin account required.");
    return res.redirect("/login");
  }
  if (req.user.approvalStatus !== "approved") {
    req.flash(
      "error",
      req.user.approvalStatus === "rejected"
        ? "Your admin access request was rejected by the Super Admin."
        : "Your admin account is pending verification by the Super Admin."
    );
    return res.redirect("/login");
  }
  next();
};

// Backwards-compatible alias
module.exports.isAdmin = module.exports.isVerifiedAdminOnly;

/**
 * Allows ONLY the single Super Admin account.
 */
module.exports.isSuperAdmin = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.redirectUrl = req.originalUrl;
    req.flash("error", "Please log in with your Super Admin credentials.");
    return res.redirect("/login");
  }
  if (req.user.role !== "superadmin") {
    req.flash("error", "Access Denied: Super Admin privileges required!");
    return res.redirect("/admin");
  }
  next();
};
