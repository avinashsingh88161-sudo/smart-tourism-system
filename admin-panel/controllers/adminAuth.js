const User = require("../../shared/models/user");
const {
  isValidGmail,
  isValidPhone,
  normalizePhone,
  isValidPassword,
  escapeRegex,
} = require("../../shared/utils/validators");

module.exports.renderLogin = (req, res) => {
  if (req.isAuthenticated()) {
    if (req.user.role === "superadmin") {
      return res.redirect("/superadmin");
    }
    if (req.user.role === "admin" && req.user.approvalStatus === "approved") {
      return res.redirect("/admin");
    }
  }
  res.render("adminAuth/login", { title: "Admin & Super Admin Login" });
};

module.exports.login = async (req, res, next) => {
  const { identifier, password } = req.body;
  const rawIdentifier = String(identifier || "").trim();

  if (!rawIdentifier || !password) {
    req.flash("error", "Please enter your email/username and password.");
    return res.redirect("/login");
  }

  try {
    const emailCandidate = rawIdentifier.toLowerCase();
    const user = await User.findOne({
      $or: [
        { email: emailCandidate },
        { username: new RegExp(`^${escapeRegex(rawIdentifier)}$`, "i") },
      ],
    });

    if (!user) {
      req.flash("error", "No account found with that email or username.");
      return res.redirect("/login");
    }

    if (user.role !== "admin" && user.role !== "superadmin") {
      req.flash(
        "error",
        "This portal is only for Admins and Super Admin. Please use the User website."
      );
      return res.redirect("/login");
    }

    const authResult = await user.authenticate(password);
    if (!authResult || !authResult.user) {
      req.flash("error", "Incorrect password. Please try again.");
      return res.redirect("/login");
    }

    if (user.role === "admin") {
      if (user.approvalStatus === "pending") {
        req.flash(
          "error",
          "Your admin registration is still pending Super Admin verification. Please wait for approval."
        );
        return res.redirect("/login");
      }
      if (user.approvalStatus === "rejected") {
        const reason = user.rejectionReason
          ? ` Reason: ${user.rejectionReason}`
          : "";
        req.flash(
          "error",
          `Your admin access request was rejected by the Super Admin.${reason}`
        );
        return res.redirect("/login");
      }
    }

    req.login(user, (err) => {
      if (err) return next(err);
      if (user.role === "superadmin") {
        req.flash("success", "Welcome back, Super Admin!");
        return res.redirect("/superadmin");
      }
      req.flash("success", `Welcome back, ${user.username}!`);
      return res.redirect("/admin");
    });
  } catch (err) {
    console.error("Admin login error:", err);
    req.flash("error", "Unable to sign in right now. Please try again.");
    return res.redirect("/login");
  }
};

module.exports.renderRegister = (req, res) => {
  if (req.isAuthenticated()) {
    if (req.user.role === "superadmin") return res.redirect("/superadmin");
    if (req.user.role === "admin" && req.user.approvalStatus === "approved") {
      return res.redirect("/admin");
    }
  }
  res.render("adminAuth/register", { title: "Admin Registration Request" });
};

module.exports.register = async (req, res) => {
  try {
    const {
      username,
      businessName,
      email,
      phone,
      password,
      confirmPassword,
    } = req.body;

    const cleanUsername = String(username || "").trim();
    const cleanBusiness = String(businessName || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPhone = normalizePhone(phone);

    if (!cleanUsername || cleanUsername.length < 3) {
      req.flash("error", "Full name / username must be at least 3 characters.");
      return res.redirect("/register");
    }

    if (!cleanBusiness || cleanBusiness.length < 2) {
      req.flash("error", "Please enter your hotel / property / business name.");
      return res.redirect("/register");
    }

    if (!isValidGmail(cleanEmail)) {
      req.flash("error", "Please enter a valid @gmail.com email address.");
      return res.redirect("/register");
    }

    if (!isValidPhone(cleanPhone)) {
      req.flash("error", "Phone / WhatsApp number must be exactly 10 digits.");
      return res.redirect("/register");
    }

    if (!isValidPassword(password)) {
      req.flash(
        "error",
        "Password must be at least 6 characters and contain both letters and numbers."
      );
      return res.redirect("/register");
    }

    if (password !== confirmPassword) {
      req.flash("error", "Passwords do not match.");
      return res.redirect("/register");
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      req.flash("error", "An account with this Gmail address already exists.");
      return res.redirect("/register");
    }

    const existingUsername = await User.findOne({
      username: new RegExp(`^${escapeRegex(cleanUsername)}$`, "i"),
    });
    if (existingUsername) {
      req.flash("error", "This username is already taken. Please choose another.");
      return res.redirect("/register");
    }

    const newAdmin = new User({
      username: cleanUsername,
      businessName: cleanBusiness,
      email: cleanEmail,
      phone: cleanPhone,
      role: "admin",
      approvalStatus: "pending",
      approvedAt: null,
      rejectionReason: "",
    });

    await User.register(newAdmin, password);

    req.flash(
      "success",
      "Registration request submitted! Your request has been sent to the Super Admin for verification. You can log in once approved."
    );
    return res.redirect("/login");
  } catch (err) {
    console.error("Admin registration error:", err);
    req.flash("error", err.message || "Registration failed. Please try again.");
    return res.redirect("/register");
  }
};

module.exports.logout = (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.flash("success", "You have been logged out securely.");
    res.redirect("/login");
  });
};
