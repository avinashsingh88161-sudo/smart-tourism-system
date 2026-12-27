const path = require("path");
if (process.env.NODE_ENV != "production") {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
}

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");

const ExpressError = require("../shared/utils/ExpressError");
const User = require("../shared/models/user.js");
const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");
const bookingRouter = require("./routes/booking.js");

// DB CONNECT
const atlasUrl = process.env.ATLASDB_URL;
const localUrl = "mongodb://127.0.0.1:27017/wanderlust";

const connectDB = async () => {
  try {
    if (atlasUrl) {
      await mongoose.connect(atlasUrl);
      console.log("[User Panel] Connected to Atlas DB");
    } else {
      await mongoose.connect(localUrl);
      console.log("[User Panel] Connected to local MongoDB");
    }
  } catch (err) {
    console.error("[User Panel] Primary MongoDB connection error:", err.message);
    if (atlasUrl) {
      console.log("[User Panel] Atlas failed, trying local MongoDB fallback...");
      try {
        await mongoose.connect(localUrl);
        console.log("[User Panel] Connected to local MongoDB fallback");
        return;
      } catch (fallbackErr) {
        console.error("[User Panel] Local MongoDB fallback failed:", fallbackErr.message);
      }
    }
    process.exit(1);
  }
};

connectDB();

// MIDDLEWARE
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.engine("ejs", ejsMate);
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));
app.use(express.static(path.join(__dirname, "public")));

// Isolated session cookie for User Panel
const sessionOptions = {
  name: "smarttourism.user.sid",
  secret: process.env.SECRET || "mysupersecretcode",
  resave: false,
  saveUninitialized: false,
  cookie: {
    expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
  },
};

app.use(session(sessionOptions));
app.use(flash());

// PASSPORT
app.use(passport.initialize());
app.use(passport.session());
passport.use(
  new LocalStrategy({ usernameField: "username" }, User.authenticate())
);
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// LOCALS
app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currentUser = req.user;
  next();
});

// Home
app.get("/", (req, res) => {
  res.redirect("/listings");
});

// ROUTES
app.use("/listings", listingRouter);
app.use("/listings", reviewRouter);
app.use("/", bookingRouter);
app.use("/", userRouter);

// 404
app.use((req, res, next) => {
  next(new ExpressError(404, "Page not found!"));
});

// ERROR HANDLER
app.use((err, req, res, next) => {
  console.error("[User Panel Error]:", err);
  let { statusCode = 500, message = "Something went wrong!" } = err;
  res.status(statusCode).render("error.ejs", { message });
});

// LISTEN
const port = Number(process.env.USER_PORT || process.env.PORT) || 8080;
app.listen(port, () => {
  console.log(`[User Panel] running on http://localhost:${port}`);
});
