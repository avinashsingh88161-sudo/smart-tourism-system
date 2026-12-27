# SmartTourism System

A full-stack hospitality and travel booking platform built with **Node.js**, **Express 5**, **MongoDB**, and **EJS**. It cleanly separates the **User Website** (`port 8080`) from the **Admin & Super Admin Portal** (`port 8081`), shares one database and utilities layer, and generates full-color **A4 PDF & printable receipts** on every booking.

---

## ✨ Key Features

### User Panel (`user-panel/` — Port `8080`)
- Browse hotels, villas, resorts, restaurants, homestays, cafes, and event halls.
- Live filtering by **traveler preference tags** (`Mountains`, `Castle`, `Amazing Pool`, `Beachfront`, `Heritage`, `Luxury`, etc.), **property type pills**, and **search**.
- Clicking **Trending** resets filters to display all properties and villas.
- Multi-image **gallery carousel** on property pages (up to 10 images; 1st image shown as the home cover).
- Booking form with **check-in/out dates**, **arrival time**, **room/table number selection**, **guest count**, and automatic **18% GST** calculation.
- **Full-Color A4 Booking Receipt & Tax Invoice** generated instantly after booking:
  - Printable A4 web view (`/bookings/:id/receipt`)
  - Direct downloadable full-color A4 PDF via **PDFKit** (`/bookings/:id/receipt/pdf`)
- Complete **User Profile** management: view profile, upload/change/remove avatar picture, edit details, and delete account.
- Strict client + server validation (`@gmail.com` email, exact 10-digit phone number, password rules).

### Admin Portal (`admin-panel/` — Port `8081`)
- Unified **SmartTourism** light theme (`#fe424d` accent, clean white surfaces, `Plus Jakarta Sans`).
- **Partner Admin Registration** with live `@gmail.com` & 10-digit phone validation and password strength meter.
- New admins start as **`pending`** and cannot log in until approved by the Super Admin.
- Verified Admins manage only their own properties with a compact **single-page property form**:
  - Property type, preference tags, amenities, room/table numbers, pricing, and **up to 10 images**.
- Booking management dashboard with search, filters, status updates, **A4 Receipt view & PDF download**, and **styled Excel (`.xlsx`) export** via `exceljs`.

### Super Admin Control Center (`admin-panel/` — `/superadmin`)
- Enforces **only one Super Admin** account at the database level via a partial unique index (`unique_single_superadmin`).
- Reviews, **approves**, or **rejects** (with optional reason) partner Admin access requests.
- Read-only oversight of **All Users**, **All Properties**, and **All Bookings** (Super Admin cannot add or edit properties).
- One-click **Excel (`.xlsx`) exports** for admins, users, properties, and bookings, plus **A4 PDF receipt** access.

---

## 📁 Folder Structure

```text
├── admin-panel/           # Admin & Super Admin Portal (Port 8081)
│   ├── server.js
│   ├── controllers/       # adminAuth.js, admin.js, superadmin.js
│   ├── routes/            # adminAuth.js, adminPanel.js, superadmin.js
│   ├── views/             # layouts/, adminAuth/, admin/, superadmin/, receipt.ejs
│   └── public/            # css/portal.css, images/
├── user-panel/            # Customer Booking Website (Port 8080)
│   ├── server.js
│   ├── controllers/       # listing.js, bookings.js, reviews.js, users.js
│   ├── routes/            # listing.js, booking.js, review.js, user.js
│   ├── views/             # layouts/, includes/, listings/, bookings/, users/
│   └── public/            # css/, js/, images/
├── shared/                # Shared database models, config & utilities
│   ├── models/            # user.js, listing.js, booking.js, review.js
│   ├── utils/             # validators.js, receiptPdf.js, excelExport.js, ExpressError.js, wrapAsync.js
│   ├── middleware.js
│   ├── cloudConfig.js
│   └── schema.js
├── init/                  # Seed scripts (superAdminSeed.js, adminSeed.js, data.js, index.js)
├── startAll.js            # Launches both servers together
├── package.json
└── README.md
```

---

## ⚙️ Installation & Setup

### 1. Clone & install dependencies
```bash
git clone https://github.com/avinashsingh88161-sudo/smart-tourism-system.git
cd smart-tourism-system
npm install
```

### 2. Create `.env` file (do **not** commit `.env`)
```env
# Ports
USER_PORT=8080
ADMIN_PORT=8081

# Database
ATLASDB_URL=your_mongodb_atlas_connection_string

# Session Secrets
SECRET=your_user_session_secret
ADMIN_SECRET=your_admin_session_secret

# Cloudinary (for image & avatar uploads)
CLOUD_NAME=your_cloud_name
CLOUDINARY_KEY=your_cloudinary_key
CLOUDINARY_SECRET=your_cloudinary_secret

# Single Super Admin Seed Credentials
SUPERADMIN_EMAIL=your_superadmin@gmail.com
SUPERADMIN_PASSWORD=your_strong_password
SUPERADMIN_PHONE=10_digit_number
```
*(If `ATLASDB_URL` is unreachable, both servers fall back to local MongoDB at `mongodb://127.0.0.1:27017/wanderlust`.)*

### 3. Seed the single Super Admin
```bash
npm run seed:superadmin
```

### 4. Start the application
```bash
# Run both panels together
npm run start:all

# Or run separately
npm run start:user     # http://localhost:8080
npm run start:admin    # http://localhost:8081
```

---

## 🔗 Main URLs

| Panel | URL |
| --- | --- |
| User Website | http://localhost:8080/listings |
| User Login / Signup | http://localhost:8080/login · http://localhost:8080/signup |
| User Profile | http://localhost:8080/profile |
| Admin Login | http://localhost:8081/login |
| Admin Registration | http://localhost:8081/register |
| Admin Dashboard | http://localhost:8081/admin |
| Super Admin HQ | http://localhost:8081/superadmin |

---

## 📜 Scripts

| Script | Description |
| --- | --- |
| `npm run start:all` | Starts both User Panel (`8080`) and Admin Portal (`8081`) |
| `npm run start:user` | Starts only the User Panel (`8080`) |
| `npm run start:admin` | Starts only the Admin & Super Admin Portal (`8081`) |
| `npm run seed:superadmin` | Creates/updates the single Super Admin account from `.env` |
| `npm run dev` | Runs User Panel with nodemon |
| `npm run dev:admin` | Runs Admin Portal with nodemon |

---

## 🛠 Tech Stack

- **Backend:** Node.js, Express 5, Mongoose, Passport.js (`passport-local-mongoose`)
- **Frontend:** EJS, `ejs-mate`, Bootstrap 5, Font Awesome, Plus Jakarta Sans
- **Uploads & Storage:** Cloudinary + Multer (up to 10 property photos & profile avatars)
- **Documents:** PDFKit (full-color A4 PDF receipts) & ExcelJS (styled `.xlsx` reports)
- **Database:** MongoDB Atlas / Local MongoDB

---

## 👨‍💻 Author

**Avinash Singh** — [@avinashsingh88161-sudo](https://github.com/avinashsingh88161-sudo)

*Built for educational and project demonstration purposes.*
