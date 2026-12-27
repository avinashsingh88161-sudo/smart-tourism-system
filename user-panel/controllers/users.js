const User = require("../../shared/models/user.js");
const Booking = require("../../shared/models/booking.js");
const Review = require("../../shared/models/review.js");
const {
  isValidGmail,
  isValidPhone,
  normalizePhone,
  isValidPassword,
  escapeRegex,
} = require("../../shared/utils/validators");

module.exports.renderSignupForm = (req, res) => {
  res.render("users/signup");
};

module.exports.renderLoginForm = (req, res) => {
  res.render("users/login");
};

module.exports.login = async (req, res) => {
  req.flash("success", "Welcome to Smart Tourism System! You are logged in.");
  let redirectUrl = res.locals.redirectUrl || "/listings";
  res.redirect(redirectUrl);
};

module.exports.logout = (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.flash("success", "You have been logged out of Smart Tourism System.");
    res.redirect("/listings");
  });
};

module.exports.signup = async (req, res, next) => {
  try {
    const { username, email, phone, password } = req.body;
    const cleanUsername = String(username || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPhone = normalizePhone(phone);

    if (!cleanUsername || cleanUsername.length < 3) {
      req.flash("error", "Username must be at least 3 characters.");
      return res.redirect("/signup");
    }

    if (!isValidGmail(cleanEmail)) {
      req.flash("error", "Please enter a valid @gmail.com email address.");
      return res.redirect("/signup");
    }

    if (!isValidPhone(cleanPhone)) {
      req.flash("error", "Phone / WhatsApp number must be exactly 10 digits.");
      return res.redirect("/signup");
    }

    if (!isValidPassword(password)) {
      req.flash(
        "error",
        "Password must be at least 6 characters and contain letters and numbers."
      );
      return res.redirect("/signup");
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      req.flash("error", "An account with this Gmail address already exists.");
      return res.redirect("/signup");
    }

    const existingUsername = await User.findOne({
      username: new RegExp(`^${escapeRegex(cleanUsername)}$`, "i"),
    });
    if (existingUsername) {
      req.flash("error", "This username is already taken.");
      return res.redirect("/signup");
    }

    const newUser = new User({
      email: cleanEmail,
      username: cleanUsername,
      phone: cleanPhone,
      role: "user",
      approvalStatus: "approved",
    });

    await User.register(newUser, password);
    req.login(newUser, (err) => {
      if (err) return next(err);
      req.flash("success", "Signup successful! You are now logged in.");
      res.redirect("/listings");
    });
  } catch (err) {
    console.error("Signup error:", err);
    req.flash("error", err.message);
    res.redirect("/signup");
  }
};

// ============ USER PROFILE CRUD ============

module.exports.renderProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    req.flash("error", "User not found.");
    return res.redirect("/listings");
  }
  const bookingsCount = await Booking.countDocuments({ user: user._id });
  const reviewsCount = await Review.countDocuments({ author: user._id });
  res.render("users/profile", { user, bookingsCount, reviewsCount });
};

module.exports.renderEditProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    req.flash("error", "User not found.");
    return res.redirect("/listings");
  }
  res.render("users/edit-profile", { user });
};

module.exports.updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      req.flash("error", "User not found.");
      return res.redirect("/listings");
    }

    const cleanUsername = String(req.body.username || "").trim();
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    const cleanPhone = normalizePhone(req.body.phone);
    const cleanBio = String(req.body.bio || "").trim();

    if (!cleanUsername || cleanUsername.length < 3) {
      req.flash("error", "Username must be at least 3 characters.");
      return res.redirect("/profile/edit");
    }

    if (!isValidGmail(cleanEmail)) {
      req.flash("error", "Please enter a valid @gmail.com email address.");
      return res.redirect("/profile/edit");
    }

    if (!isValidPhone(cleanPhone)) {
      req.flash("error", "Phone / WhatsApp number must be exactly 10 digits.");
      return res.redirect("/profile/edit");
    }

    // Check duplicate email/username excluding self
    const dupEmail = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
    if (dupEmail) {
      req.flash("error", "Another account already uses this Gmail address.");
      return res.redirect("/profile/edit");
    }

    const dupUsername = await User.findOne({
      username: new RegExp(`^${escapeRegex(cleanUsername)}$`, "i"),
      _id: { $ne: user._id },
    });
    if (dupUsername) {
      req.flash("error", "That username is already taken.");
      return res.redirect("/profile/edit");
    }

    user.username = cleanUsername;
    user.email = cleanEmail;
    user.phone = cleanPhone;
    user.bio = cleanBio;

    if (req.file) {
      user.avatar = { url: req.file.path, filename: req.file.filename };
    } else if (req.body.removeAvatar === "1") {
      user.avatar = { url: "", filename: "" };
    }

    await user.save();

    // Refresh session with updated username so user stays logged in seamlessly
    req.login(user, (err) => {
      if (err) return next(err);
      req.flash("success", "Profile updated successfully!");
      return res.redirect("/profile");
    });
  } catch (err) {
    console.error("Update profile error:", err);
    req.flash("error", err.message || "Could not update profile.");
    res.redirect("/profile/edit");
  }
};

module.exports.deleteProfile = async (req, res, next) => {
  try {
    const userId = req.user._id;
    await Review.deleteMany({ author: userId });
    await User.findByIdAndDelete(userId);
    req.logout((err) => {
      if (err) return next(err);
      req.session.destroy(() => {
        res.redirect("/listings");
      });
    });
  } catch (err) {
    console.error("Delete profile error:", err);
    req.flash("error", "Could not delete profile.");
    res.redirect("/profile");
  }
};
