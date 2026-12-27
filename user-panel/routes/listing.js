const express = require("express");
const router = express.Router();
const { isOwner, isVerifiedAdminOnly } = require("../../shared/middleware.js");
const wrapAsync = require("../../shared/utils/wrapAsync.js");
const { listingSchema } = require("../../shared/schema.js");
const ExpressError = require("../../shared/utils/ExpressError");
const listingController = require("../controllers/listing.js");
const multer = require("multer");
const { storage } = require("../../shared/cloudConfig.js");

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PNG, JPG, JPEG, and WEBP files are allowed"), false);
  },
});

const validateListing = (req, res, next) => {
  let { error } = listingSchema.validate(req.body);
  if (error) {
    let errMsg = error.details.map((el) => el.message).join(" ,");
    throw new ExpressError(400, errMsg);
  }
  next();
};

router.get("/new", isVerifiedAdminOnly, listingController.renderNewForm);

router
  .route("/")
  .get(wrapAsync(listingController.index))
  .post(
    isVerifiedAdminOnly,
    (req, res, next) => {
      upload.single("listing[image]")(req, res, (err) => {
        if (err) return next(new ExpressError(400, err.message));
        next();
      });
    },
    validateListing,
    wrapAsync(listingController.create)
  );

router
  .route("/:id")
  .get(wrapAsync(listingController.show))
  .put(
    isVerifiedAdminOnly,
    isOwner,
    (req, res, next) => {
      upload.single("listing[image]")(req, res, (err) => {
        if (err) return next(new ExpressError(400, err.message));
        next();
      });
    },
    validateListing,
    wrapAsync(listingController.update)
  )
  .delete(isVerifiedAdminOnly, isOwner, wrapAsync(listingController.delete));

router.get("/:id/edit", isVerifiedAdminOnly, isOwner, wrapAsync(listingController.renderEditForm));

module.exports = router;
