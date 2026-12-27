const mongoose = require("mongoose");
const initData = require("./data.js");
const Listing = require("../shared/models/listing.js");

const MONGO_URL = "mongodb://127.0.0.1:27017/wanderlust";

async function main() {
  await mongoose.connect(MONGO_URL);
}
main()
  .then(() => console.log("connected to DB"))
  .catch((err) => console.log(err));

const initDB = async () => {
  await Listing.deleteMany({});
  initData.data = initData.data = initData.data.map((obj) => ({
    ...obj,
    owner: "69bc23eb1ea1ee746dd52472",
  }));
  await Listing.insertMany(initData.data);
  console.log("data was initialized");
};

initDB();
