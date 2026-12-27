const express = require("express");
const router = express.Router();
const wrapAsync = require("../../shared/utils/wrapAsync");
const adminAuth = require("../controllers/adminAuth");

router
  .route("/login")
  .get(adminAuth.renderLogin)
  .post(wrapAsync(adminAuth.login));

router
  .route("/register")
  .get(adminAuth.renderRegister)
  .post(wrapAsync(adminAuth.register));

router.get("/logout", adminAuth.logout);

module.exports = router;
