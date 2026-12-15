require("dotenv").config();

const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const mongoUri = process.env.MONGODB_URI;
const sessionSecret = process.env.SESSION_SECRET;

if (!mongoUri) throw new Error("MONGODB_URI is required. Set it in Backend/.env.");
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET must contain at least 32 characters. Set it in Backend/.env.");
}

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false }
}, { timestamps: true });

const bookingSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, required: true, match: /^\d{10}$/ },
  date: { type: String, required: true },
  time: { type: String, required: true },
  people: { type: Number, required: true, min: 1, max: 20, validate: Number.isInteger }
}, { timestamps: true });

const contactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  message: { type: String, required: true, trim: true, maxlength: 2000 }
}, { timestamps: true });

const orderSchema = new mongoose.Schema({
  items: {
    type: [{
      name: { type: String, required: true },
      price: { type: Number, required: true, min: 1 },
      quantity: { type: Number, required: true, min: 1, max: 20, validate: Number.isInteger }
    }],
    required: true,
    validate: items => items.length > 0
  },
  total: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["new"], default: "new", required: true }
}, { timestamps: true });

const User = mongoose.model("User", userSchema);
const Booking = mongoose.model("Booking", bookingSchema);
const ContactMessage = mongoose.model("ContactMessage", contactSchema);
const Order = mongoose.model("Order", orderSchema);
const app = express();
const asyncHandler = handler => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));
app.use(session({
  name: "amoura.sid",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: mongoUri,
    collectionName: "sessions",
    ttl: 7 * 24 * 60 * 60
  }),
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

function requestBody(body) {
  return body && typeof body === "object" && !Array.isArray(body) ? body : {};
}

function isValidEmail(email) {
  return typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const menuPrices = new Map([
  ["Lasagna", 550],
  ["Bruschetta", 320],
  ["Pizza Margherita", 480],
  ["Spaghetti Carbonara", 590],
  ["Falafel", 240],
  ["Greek Salad", 320],
  ["Chicken Souvlaki", 450],
  ["Hummus Platter", 290],
  ["Veg Hakka Noodles", 180],
  ["Chilli Chicken", 260],
  ["Schezwan Fried Rice", 220],
  ["Veg Manchurian Dry", 240],
  ["Burritos", 320],
  ["Tacos", 280],
  ["Cheese Quesadillas", 360],
  ["Chicken Enchiladas", 410],
  ["Thai Basil Chicken", 350],
  ["Pad Thai", 420],
  ["Thai Green Curry", 490],
  ["Tom Yum Soup", 310],
  ["Mango Sticky Rice", 250]
]);

function startSession(req, res, user, next) {
  req.session.regenerate(error => {
    if (error) return next(error);
    req.session.userId = user.id;
    req.session.save(saveError => {
      if (saveError) return next(saveError);
      res.json({ user: { id: user.id, name: user.name, email: user.email } });
    });
  });
}

app.post("/api/auth/signup", asyncHandler(async (req, res, next) => {
  const { name, email, password } = requestBody(req.body);
  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!normalizedName || normalizedName.length > 80) {
    return res.status(400).json({ message: "Please enter a name of 1 to 80 characters." });
  }
  if (!isValidEmail(normalizedEmail)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes." });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name: normalizedName, email: normalizedEmail, passwordHash });
  startSession(req, res, user, next);
}));

app.post("/api/auth/login", asyncHandler(async (req, res, next) => {
  const { email, password } = requestBody(req.body);
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (
    !isValidEmail(normalizedEmail) ||
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: "Please enter a valid email and password." });
  }

  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid credentials. Please check your email and password." });
  }

  startSession(req, res, user, next);
}));

app.get("/api/auth/me", asyncHandler(async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ message: "Not signed in." });
  const user = await User.findById(req.session.userId).select("name email");
  if (!user) return res.status(401).json({ message: "Not signed in." });
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
}));

app.post("/api/auth/logout", (req, res, next) => {
  req.session.destroy(error => {
    if (error) return next(error);
    res.clearCookie("amoura.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/"
    });
    res.json({ message: "Signed out." });
  });
});

app.post("/api/orders", asyncHandler(async (req, res) => {
  const { items } = requestBody(req.body);
  if (!Array.isArray(items) || items.length === 0 || items.length > menuPrices.size) {
    return res.status(400).json({ message: "Please add valid menu items to your cart." });
  }

  const seenItems = new Set();
  const orderItems = [];
  for (const item of items) {
    if (
      !item ||
      typeof item.name !== "string" ||
      !menuPrices.has(item.name) ||
      seenItems.has(item.name) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 20
    ) {
      return res.status(400).json({ message: "Please check the items and quantities in your cart." });
    }

    seenItems.add(item.name);
    orderItems.push({
      name: item.name,
      price: menuPrices.get(item.name),
      quantity: item.quantity
    });
  }

  const total = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const order = await Order.create({ items: orderItems, total });
  res.status(201).json({ message: "Your order has been placed.", orderId: order.id });
}));

app.get("/api/orders", asyncHandler(async (req, res) => {
  const orders = await Order.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .select("items total status createdAt")
    .lean();
  res.json({ orders });
}));

app.post("/api/bookings", asyncHandler(async (req, res) => {
  const body = requestBody(req.body);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const date = body.date;
  const time = body.time;
  const people = Number(body.people);

  if (!name || name.length > 80 || !isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid name and email address." });
  }
  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ message: "Please enter a valid 10-digit phone number." });
  }
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00.000Z`)) ||
    new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date ||
    date < new Date().toISOString().slice(0, 10)
  ) {
    return res.status(400).json({ message: "Please choose today or a future booking date." });
  }
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return res.status(400).json({ message: "Please choose a valid booking time." });
  }
  if (!Number.isInteger(people) || people < 1 || people > 20) {
    return res.status(400).json({ message: "Guest count must be between 1 and 20." });
  }

  await Booking.create({ name, email, phone, date, time, people });
  res.status(201).json({ message: "Your table is reserved." });
}));

app.post("/api/contact", asyncHandler(async (req, res) => {
  const body = requestBody(req.body);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name || name.length > 80 || !isValidEmail(email) || !message || message.length > 2000) {
    return res.status(400).json({ message: "Please enter a valid name, email, and message (up to 2000 characters)." });
  }

  await ContactMessage.create({ name, email, message });
  res.status(201).json({ message: "Your message has been sent." });
}));

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API endpoint not found." });
});

app.use((req, res, next) => {
  if (
    ["/server.js", "/package.json", "/package-lock.json"].includes(req.path) ||
    req.path.startsWith("/node_modules/")
  ) {
    return res.sendStatus(404);
  }
  next();
});
app.use(express.static(__dirname, { index: false }));

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ message: "Request body must contain valid JSON." });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: "Please check the submitted information." });
  }
  console.error("Request failed:", error);
  res.status(500).json({ message: "Something went wrong. Please try again." });
});

const port = Number(process.env.PORT) || 3000;

mongoose.connect(mongoUri)
  .then(() => {
    app.listen(port, () => {
      console.log(`Amoura is running at http://localhost:${port}`);
    });
  })
  .catch(error => {
    console.error("Unable to connect to MongoDB:", error);
    process.exitCode = 1;
  });
