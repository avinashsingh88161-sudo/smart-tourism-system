const express = require("express");
const router = express.Router();
const multer = require("multer");
const wrapAsync = require("../../shared/utils/wrapAsync.js");
const passport = require("passport");
const { saveRedirectUrl, isLoggedIn } = require("../../shared/middleware.js");
const { storage } = require("../../shared/cloudConfig.js");
const usersController = require("../controllers/users.js");

const avatarUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PNG, JPG, JPEG, and WEBP images are allowed"), false);
  },
});

const handleAvatarUpload = (req, res, next) => {
  avatarUpload.single("avatar")(req, res, (err) => {
    if (err) {
      req.flash("error", err.message);
      return res.redirect("/profile/edit");
    }
    next();
  });
};

router
  .route("/signup")
  .get(usersController.renderSignupForm)
  .post(wrapAsync(usersController.signup));

router
  .route("/login")
  .get(usersController.renderLoginForm)
  .post(
    saveRedirectUrl,
    passport.authenticate("local", {
      failureRedirect: "/login",
      failureFlash: true,
    }),
    usersController.login
  );

router.get("/logout", usersController.logout);

// Profile Routes
router.get("/profile", isLoggedIn, wrapAsync(usersController.renderProfile));
router.get("/profile/edit", isLoggedIn, wrapAsync(usersController.renderEditProfile));
router.put("/profile", isLoggedIn, handleAvatarUpload, wrapAsync(usersController.updateProfile));
router.delete("/profile", isLoggedIn, wrapAsync(usersController.deleteProfile));

module.exports = router;
