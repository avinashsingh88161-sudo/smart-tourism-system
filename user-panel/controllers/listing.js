const Listing = require("../../shared/models/listing");
const { escapeRegex } = require("../../shared/utils/validators");
const mongoose = require("mongoose");

module.exports.index = async (req, res) => {
  const { category, type, search } = req.query;
  const conditions = [];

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

  if (type && type.trim() !== "" && type.toLowerCase() !== "all") {
    conditions.push({
      category: { $regex: new RegExp(`^${escapeRegex(type.trim())}$`, "i") },
    });
  }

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
