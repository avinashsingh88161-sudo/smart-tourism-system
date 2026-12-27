const express = require("express");
const router = express.Router();
const wrapAsync = require("../../shared/utils/wrapAsync");
const { isSuperAdmin } = require("../../shared/middleware");
const superAdminController = require("../controllers/superadmin");

// ALL routes strictly locked to the single Super Admin
router.use(isSuperAdmin);

router.get("/", wrapAsync(superAdminController.dashboard));

// Admin verification & management
router.get("/admins", wrapAsync(superAdminController.adminsIndex));
router.get("/admins/export", wrapAsync(superAdminController.exportAdmins));
router.post("/admins/:id/approve", wrapAsync(superAdminController.approveAdmin));
router.post("/admins/:id/reject", wrapAsync(superAdminController.rejectAdmin));

// Registered Users directory (read-only oversight)
router.get("/users", wrapAsync(superAdminController.usersIndex));
router.get("/users/export", wrapAsync(superAdminController.exportUsers));

// All listings (read-only oversight — Super Admin cannot add properties)
router.get("/listings", wrapAsync(superAdminController.listingsIndex));
router.get("/listings/export", wrapAsync(superAdminController.exportListings));

// All bookings (read-only oversight)
router.get("/bookings", wrapAsync(superAdminController.bookingsIndex));
router.get("/bookings/export", wrapAsync(superAdminController.exportBookings));
router.get("/bookings/:id/receipt", wrapAsync(superAdminController.renderReceipt));
router.get("/bookings/:id/receipt/pdf", wrapAsync(superAdminController.downloadReceiptPdf));

module.exports = router;
