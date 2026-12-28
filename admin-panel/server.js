const path = require("path");
if (process.env.NODE_ENV !== "production") {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
}

const express = require("express");
const adminApp = express();
const mongoose = require("mongoose");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");

const ExpressError = require("../shared/utils/ExpressError");
const User = require("../shared/models/user.js");
const { ensureSuperAdmin } = require("../init/superAdminSeed.js");
const adminAuthRouter = require("./routes/adminAuth.js");
const adminPanelRouter = require("./routes/adminPanel.js");
const superAdminRouter = require("./routes/superadmin.js");

// DB CONNECT
const atlasUrl = process.env.ATLASDB_URL;
const localUrl = "mongodb://127.0.0.1:27017/wanderlust";

const connectDB = async () => {
  try {
    if (atlasUrl) {
      await mongoose.connect(atlasUrl);
      console.log("[Admin Panel] Connected to Atlas DB");
    } else {
      await mongoose.connect(localUrl);
      console.log("[Admin Panel] Connected to local MongoDB");
    }
  } catch (err) {
    console.error("[Admin Panel] Primary MongoDB error:", err.message);
    if (atlasUrl) {
      console.log("[Admin Panel] Trying local MongoDB fallback...");
      try {
        await mongoose.connect(localUrl);
        console.log("[Admin Panel] Connected to local MongoDB fallback");
      } catch (fallbackErr) {
        console.error("[Admin Panel] Local MongoDB fallback failed:", fallbackErr.message);
        process.exit(1);
      }
    } else {
      process.exit(1);
    }
  }

  try {
    await ensureSuperAdmin();
  } catch (seedErr) {
    console.error("[Admin Panel] Super Admin sync warning:", seedErr.message);
  }
};

connectDB();

// MIDDLEWARE
adminApp.use(express.urlencoded({ extended: true }));
adminApp.use(express.json());
adminApp.use(methodOverride("_method"));
adminApp.set("view engine", "ejs");
adminApp.set("views", path.join(__dirname, "views"));
adminApp.engine("ejs", ejsMate);
adminApp.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));
adminApp.use(express.static(path.join(__dirname, "public")));

// Isolated session cookie so Admin and User panels NEVER clash on localhost
const sessionOptions = {
  name: "smarttourism.admin.sid",
  secret: process.env.ADMIN_SECRET || process.env.SECRET || "mysuperadminsecretcode",
  resave: false,
  saveUninitialized: false,
  cookie: {
    expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
  },
};

adminApp.use(session(sessionOptions));
adminApp.use(flash());

// PASSPORT
adminApp.use(passport.initialize());
adminApp.use(passport.session());
passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// LOCALS (including live pending admin count badge for Super Admin sidebar)
adminApp.use(async (req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currentUser = req.user;
  res.locals.currentPath = req.originalUrl ? req.originalUrl.split("?")[0] : req.path;
  res.locals.userPanelUrl =
    process.env.USER_PANEL_URL ||
    `http://localhost:${process.env.USER_PORT || 8080}`;
  res.locals.pendingAdminBadge = 0;

  if (req.user && req.user.role === "superadmin") {
    try {
      res.locals.pendingAdminBadge = await User.countDocuments({
        role: "admin",
        approvalStatus: "pending",
      });
    } catch {
      res.locals.pendingAdminBadge = 0;
    }
  }
  next();
});

// Root redirects smartly based on role
adminApp.get("/", (req, res) => {
  if (req.isAuthenticated()) {
    if (req.user.role === "superadmin") return res.redirect("/superadmin");
    if (req.user.role === "admin" && req.user.approvalStatus === "approved") {
      return res.redirect("/admin");
    }
  }
  return res.redirect("/login");
});

// ROUTES
adminApp.use("/", adminAuthRouter);
adminApp.use("/admin", adminPanelRouter);
adminApp.use("/superadmin", superAdminRouter);

// 404
adminApp.use((req, res, next) => {
  next(new ExpressError(404, "Admin Portal page not found!"));
});

// ERROR HANDLER
adminApp.use((err, req, res, next) => {
  console.error("[Admin Panel Error]:", err);
  const { statusCode = 500, message = "Something went wrong!" } = err;
  res.status(statusCode).render("error.ejs", { message });
});

// LISTEN (uses Render's PORT in production, ADMIN_PORT=8081 locally)
const port = Number(process.env.PORT || process.env.ADMIN_PORT) || 8081;
adminApp.listen(port, () => {
  console.log(`[Admin & Super Admin Panel] running on http://localhost:${port}`);
});
