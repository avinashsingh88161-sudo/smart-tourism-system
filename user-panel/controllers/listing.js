const Listing = require("../../shared/models/listing");
const { listingSchema } = require("../../shared/schema.js");
const ExpressError = require("../../shared/utils/ExpressError");
const { escapeRegex } = require("../../shared/utils/validators");
const mongoose = require("mongoose");

module.exports.index = async (req, res) => {
  const { category, type, search } = req.query;
  const conditions = [];

  // Filter by Traveler Preference / Experience tag (e.g., Mountains, Castle, Amazing Pool)
  if (category && category.trim() !== "" && category.toLowerCase() !== "trending") {
    const safeCat = escapeRegex(category.trim());
    conditions.push({
      $or: [
        { preferenceTags: { $regex: new RegExp(`^${safeCat}$`, "i") } },
        { category: { $regex: new RegExp(`^${safeCat}$`, "i") } },
        { title: { $regex: new RegExp(safeCat, "i") } },
        { description: { $regex: new RegExp(safeCat, "i") } },
      ],
    });
  }

  // Filter by Property Type (Hotel, Villa, Resort, Restaurant, etc.)
  if (type && type.trim() !== "" && type.toLowerCase() !== "all") {
    conditions.push({
      category: { $regex: new RegExp(`^${escapeRegex(type.trim())}$`, "i") },
    });
  }

  // Free-text search by title, location, country, preference tag, or property type
  if (search && search.trim() !== "") {
    const safeSearch = escapeRegex(search.trim());
    const re = new RegExp(safeSearch, "i");
    conditions.push({
      $or: [
        { title: re },
        { location: re },
        { country: re },
        { category: re },
        { preferenceTags: re },
        { description: re },
      ],
    });
  }

  const query = conditions.length > 0 ? { $and: conditions } : {};
  const allListings = await Listing.find(query).sort({ createdAt: -1 });

  res.render("listings/index.ejs", {
    allListings,
    activeCategory: category || "Trending",
    activeType: type || "All",
    currentSearch: search || "",
    propertyTypes: Listing.CATEGORIES,
    preferenceTags: Listing.PREFERENCE_TAGS,
  });
};

module.exports.renderNewForm = (req, res) => {
  res.redirect(`${res.locals.adminPanelUrl}/admin/listings/new`);
};

module.exports.show = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid listing ID");
    return res.redirect("/listings");
  }

  try {
    const listing = await Listing.findById(id)
      .populate({
        path: "reviews",
        populate: { path: "author" },
      })
      .populate("owner");

    if (!listing) {
      req.flash("error", "Listing not found");
      return res.redirect("/listings");
    }

    res.render("listings/show", { listing });
  } catch (error) {
    console.error("Error in show listing:", error);
    req.flash("error", "Something went wrong!");
    res.redirect("/listings");
  }
};

module.exports.create = async (req, res) => {
  let result = listingSchema.validate(req.body);
  if (result.error) {
    throw new ExpressError(400, result.error.message);
  }
  const newListing = new Listing(req.body.listing);
  newListing.owner = req.user._id;
  if (req.file) {
    newListing.image = { url: req.file.path, filename: req.file.filename };
  }
  await newListing.save();
  req.flash("success", "Successfully created a new listing!");
  res.redirect("/listings");
};

module.exports.renderEditForm = async (req, res) => {
  let { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid listing ID");
    return res.redirect("/listings");
  }
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing not found");
    return res.redirect("/listings");
  }
  res.render("listings/edit.ejs", { listing });
};

module.exports.update = async (req, res) => {
  let { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid listing ID");
    return res.redirect("/listings");
  }
  let listing = await Listing.findByIdAndUpdate(id, req.body.listing, {
    runValidators: true,
    new: true,
  });
  if (req.file) {
    listing.image = { url: req.file.path, filename: req.file.filename };
    await listing.save();
  }
  req.flash("success", "Successfully updated the listing!");
  res.redirect(`/listings/${id}`);
};

module.exports.delete = async (req, res) => {
  let { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    req.flash("error", "Invalid listing ID");
    return res.redirect("/listings");
  }
  await Listing.findByIdAndDelete(id);
  req.flash("success", "Successfully deleted the listing!");
  res.redirect("/listings");
};
