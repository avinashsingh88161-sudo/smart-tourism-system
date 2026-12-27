const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./review.js");

const LISTING_CATEGORIES = [
  "Hotel",
  "Villa",
  "Resort",
  "Restaurant",
  "Homestay",
  "Cafe",
  "Event Hall",
  "Other",
];

const PREFERENCE_TAGS = [
  { key: "Trending", icon: "fa-fire", label: "Trending" },
  { key: "Bed & Breakfast", icon: "fa-bed", label: "Bed & Breakfast" },
  { key: "Iconic City", icon: "fa-city", label: "Iconic City" },
  { key: "Mountains", icon: "fa-mountain", label: "Mountains" },
  { key: "Castle", icon: "fa-chess-rook", label: "Castle" },
  { key: "Amazing Pool", icon: "fa-water-ladder", label: "Amazing Pool" },
  { key: "Campground", icon: "fa-campground", label: "Campground" },
  { key: "Farm Stay", icon: "fa-wheat-awn", label: "Farm Stay" },
  { key: "Arctic", icon: "fa-snowflake", label: "Arctic" },
  { key: "Doms", icon: "fa-igloo", label: "Doms" },
  { key: "Boats", icon: "fa-sailboat", label: "Boats" },
  { key: "Beachfront", icon: "fa-umbrella-beach", label: "Beachfront" },
  { key: "Heritage", icon: "fa-landmark", label: "Heritage" },
  { key: "Luxury", icon: "fa-gem", label: "Luxury" },
  { key: "Family Friendly", icon: "fa-people-roof", label: "Family Friendly" },
  { key: "Budget", icon: "fa-wallet", label: "Budget" },
];

const AMENITY_OPTIONS = [
  "Free WiFi",
  "Free Parking",
  "Swimming Pool",
  "Breakfast Included",
  "Air Conditioning",
  "Restaurant / Dining",
  "Room Service",
  "Gym / Fitness",
  "Spa & Wellness",
  "Pet Friendly",
  "Airport Shuttle",
  "24x7 Reception",
];

const listingSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: LISTING_CATEGORIES,
      default: "Hotel",
    },
    preferenceTags: {
      type: [String],
      default: [],
    },
    amenities: {
      type: [String],
      default: [],
    },
    description: String,
    image: {
      url: String,
      filename: String,
    },
    images: {
      type: [
        {
          url: { type: String, required: true },
          filename: { type: String, default: "" },
        },
      ],
      default: [],
      validate: {
        validator: function (arr) {
          return !arr || arr.length <= 10;
        },
        message: "You can upload a maximum of 10 images per property.",
      },
    },
    price: Number,
    location: String,
    country: String,
    roomNumbers: {
      type: [String],
      default: [],
    },
    totalRooms: {
      type: Number,
      default: 1,
      min: 1,
    },
    contactPhone: {
      type: String,
      default: "",
      trim: true,
    },
    reviews: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Review",
      },
    ],
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

listingSchema.post("findOneAndDelete", async (listing) => {
  if (listing) {
    await Review.deleteMany({ _id: { $in: listing.reviews } });
  }
});

const Listing = mongoose.model("Listing", listingSchema);
Listing.CATEGORIES = LISTING_CATEGORIES;
Listing.PREFERENCE_TAGS = PREFERENCE_TAGS;
Listing.AMENITY_OPTIONS = AMENITY_OPTIONS;
module.exports = Listing;
