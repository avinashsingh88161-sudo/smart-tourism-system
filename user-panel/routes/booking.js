const express = require("express");
const router = express.Router();
const wrapAsync = require("../../shared/utils/wrapAsync");
const { isLoggedIn } = require("../../shared/middleware");
const bookingsController = require("../controllers/bookings");

router.post("/listings/:id/bookings", isLoggedIn, wrapAsync(bookingsController.createBooking));
router.get("/bookings", isLoggedIn, wrapAsync(bookingsController.index));
router.get("/bookings/:id/confirmation", isLoggedIn, wrapAsync(bookingsController.renderConfirmation));
router.get("/bookings/:id/receipt", isLoggedIn, wrapAsync(bookingsController.renderReceipt));
router.get("/bookings/:id/receipt/pdf", isLoggedIn, wrapAsync(bookingsController.downloadReceiptPdf));
router.get("/bookings/:id", isLoggedIn, wrapAsync(bookingsController.show));
router.post("/bookings/:id/cancel", isLoggedIn, wrapAsync(bookingsController.cancelBooking));

module.exports = router;
