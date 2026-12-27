const express = require("express");
const router = express.Router();
const wrapAsync = require("../../shared/utils/wrapAsync.js");
const ExpressError = require("../../shared/utils/ExpressError");
const { reviewSchema } = require("../../shared/schema.js");
const { isLoggedIn } = require("../../shared/middleware.js");
const reviewController = require("../controllers/reviews.js");

const validateReview = (req, res, next) => {
  let { error } = reviewSchema.validate(req.body);
  if (error) {
    let errMsg = error.details.map((el) => el.message).join(",");
    throw new ExpressError(400, errMsg);
  }
  next();
};

router.post("/:id/reviews", isLoggedIn, validateReview, wrapAsync(reviewController.createReview));
router.delete("/:id/reviews/:reviewID", isLoggedIn, wrapAsync(reviewController.deleteReview));

module.exports = router;
