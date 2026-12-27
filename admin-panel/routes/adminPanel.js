const express = require("express");
const router = express.Router();
const multer = require("multer");
const wrapAsync = require("../../shared/utils/wrapAsync");
const { isVerifiedAdminOnly } = require("../../shared/middleware");
const adminController = require("../controllers/admin");
const { storage } = require("../../shared/cloudConfig");

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only PNG, JPG, JPEG, and WEBP image files are allowed"), false);
    }
  },
});

const handleMultiUpload = (req, res, next) => {
  upload.array("listing[images]", 10)(req, res, (err) => {
    if (err) {
      const msg =
        err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT"
          ? "Maximum 10 images allowed per property."
          : err.message;
      req.flash("error", msg);
      return res.redirect(req.get("Referrer") || "/admin/listings/new");
    }
    next();
  });
};

// STRICTLY verified Admins only
router.use(isVerifiedAdminOnly);

router.get("/", wrapAsync(adminController.dashboard));

// Bookings
router.get("/bookings", wrapAsync(adminController.bookingsIndex));
router.get("/bookings/export", wrapAsync(adminController.exportBookings));
router.post("/bookings/:id/status", wrapAsync(adminController.updateBookingStatus));
router.get("/bookings/:id/receipt", wrapAsync(adminController.renderReceipt));
router.get("/bookings/:id/receipt/pdf", wrapAsync(adminController.downloadReceiptPdf));

// Properties / Listings CRUD (up to 10 images)
router.get("/listings", wrapAsync(adminController.listingsIndex));
router.get("/listings/export", wrapAsync(adminController.exportListings));
router.get("/listings/new", adminController.renderNewListing);
router.post("/listings", handleMultiUpload, wrapAsync(adminController.createListing));
router.get("/listings/:id/edit", wrapAsync(adminController.renderEditListing));
router.put("/listings/:id", handleMultiUpload, wrapAsync(adminController.updateListing));
router.delete("/listings/:id", wrapAsync(adminController.deleteListing));

// Guests who booked this admin's properties
router.get("/users", wrapAsync(adminController.usersIndex));

module.exports = router;
