const Joi = require("joi");

const listingSchema = Joi.object({
  listing: Joi.object({
    title: Joi.string().required(),
    description: Joi.string().required(),
    location: Joi.string().required(),
    country: Joi.string().required(),
    price: Joi.number().required().min(0),
    category: Joi.string()
      .valid("Hotel", "Villa", "Resort", "Restaurant", "Homestay", "Cafe", "Event Hall", "Other")
      .allow("", null),
    preferenceTags: Joi.alternatives().try(
      Joi.array().items(Joi.string()),
      Joi.string().allow("", null)
    ),
    amenities: Joi.alternatives().try(
      Joi.array().items(Joi.string()),
      Joi.string().allow("", null)
    ),
    roomNumbers: Joi.string().allow("", null),
    totalRooms: Joi.number().integer().min(1).allow("", null),
    contactPhone: Joi.string().allow("", null),
    image: Joi.object({
      url: Joi.string().uri().allow("", null),
    }).allow(null),
  }).required(),
});

const reviewSchema = Joi.object({
  review: Joi.object({
    rating: Joi.number().required().min(1).max(5),
    comment: Joi.string().required(),
  }).required(),
});

module.exports = { listingSchema, reviewSchema };
