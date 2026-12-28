const express = require("express");
const router = express.Router();
const wrapAsync = require("../../shared/utils/wrapAsync.js");
const listingController = require("../controllers/listing.js");

// User Panel is strictly READ-ONLY for listings.
// Creating, editing, and deleting listings is allowed ONLY in admin-panel (verified Admins).
router.get("/", wrapAsync(listingController.index));
router.get("/:id", wrapAsync(listingController.show));

module.exports = router;
