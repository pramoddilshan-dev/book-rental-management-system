# Library & Book Rental Management System (MERN Stack)

A full-stack Library & Book Rental Management System built with **MongoDB Atlas** (including **GridFS** binary cover image storage), **Express.js**, **React (Vite)**, and **Node.js**.

## Key Features

* **Authentication & Authorization:** User registration and login with `bcrypt` password hashing, JWT authentication, and protected endpoints.
* **Book Catalog & GridFS Covers:** Search by title, author, or description; combine filters by category (`Fiction`, `Non-Fiction`, `Academic`, `Comics`), format (`Hardcover`, `Paperback`, `E-Book`), and availability; paginate results; and stream book cover images directly from MongoDB GridFS (`/api/books/:id/cover`).
* **Guest & Persistent Rental Cart:** Browse and add books as a guest (`localStorage`) and automatically merge/sync items into the user's persistent MongoDB cart upon login (`/api/cart/sync`).
* **Mock Rental Checkout & Due Dates:** Server-side rental fee calculation, configurable rental duration (`RENTAL_DAYS`, default `14` days), atomic stock reservation with rollback on failure, order history persistence, and confirmation emails via **Nodemailer**.

## Project Structure

```text
library-rental-mern/
├── backend/
│   ├── config/          # MongoDB connection, GridFS bucket helpers, Nodemailer mailer
│   ├── controllers/     # Auth, Book, Cart, and RentalOrder controllers
│   ├── middleware/      # JWT protect middleware and Multer memory upload
│   ├── models/          # User, Book, Cart, and RentalOrder Mongoose schemas
│   ├── routes/          # Express route definitions (/api/auth, /api/books, /api/cart, /api/orders)
│   ├── seed/            # Seed script for demo books with GridFS cover images
│   ├── .env.example     # Backend environment variable template
│   └── server.js        # Express application entry point
├── frontend/
│   ├── src/
│   │   ├── api/         # Shared API client and GridFS cover URL helper
│   │   ├── context/     # Auth and unified guest/server cart state
│   │   ├── pages/       # Catalog, Book Detail, Cart, Auth, and Orders views
│   │   └── App.jsx      # Router and navigation layout
│   └── .env.example     # Frontend environment variable template
└── README.md
```

## Prerequisites

* **Node.js** (v18+ or v20+/v24+ recommended)
* **npm**
* **MongoDB Atlas** cluster (or local MongoDB instance)

## Environment Setup

### 1. Backend (`backend/.env`)

Create `backend/.env` from `backend/.env.example` and fill in your values:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=replace_with_a_strong_secret_key
JWT_EXPIRES_IN=7d

# Rental configuration
RENTAL_FEE_PER_BOOK=250
RENTAL_DAYS=14

# Optional CORS client origin(s), comma-separated
CLIENT_ORIGIN=http://localhost:5173

# Nodemailer SMTP configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@example.com
SMTP_PASS=your_app_password
FROM_EMAIL="Library Rental System <your_email@example.com>"
```

### 2. Frontend (`frontend/.env`)

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

## Installation & Running Locally

### 1. Start the Backend

```bash
cd backend
npm install
npm run dev
```

### 2. Seed Demo Books (22 Books with GridFS Covers)

With the database accessible, run the seed script from the `backend` directory:

```bash
node seed/seedBooks.js
```

### 3. Start the Frontend

Open a second terminal in the `frontend` directory:

```bash
cd frontend
npm install
npm run dev
```

## API Overview

* `GET /api/health` — Checks server health and GridFS bucket initialization.
* `POST /api/auth/register` — Registers a new user and returns a JWT.
* `POST /api/auth/login` — Authenticates credentials and returns a JWT.
* `GET /api/auth/me` — Returns the authenticated user's profile (`Bearer` token required).
* `GET /api/books` — Lists books with `search`, `category`, `format`, `availability`, `page`, and `limit` query parameters.
* `GET /api/books/:id` — Returns details for a single book.
* `GET /api/books/:id/cover` — Streams the book's cover image from MongoDB GridFS.
* `POST /api/books` — Creates a book and uploads its cover image to GridFS (`Bearer` token + `multipart/form-data` `coverImage`).
* `GET /api/cart` — Retrieves the logged-in user's cart (`Bearer` token required).
* `POST /api/cart/items` — Adds or increments a book item in the cart (`Bearer` token required).
* `PATCH /api/cart/items` — Updates item quantity or removes it if `<= 0` (`Bearer` token required).
* `DELETE /api/cart/items/:bookId` — Removes an item from the cart (`Bearer` token required).
* `POST /api/cart/sync` — Merges guest cart items into the user's persistent cart (`Bearer` token required).
* `POST /api/orders/checkout` — Reserves stock atomically, calculates rental fees and due date, saves a rental order, clears the cart, and triggers the confirmation email (`Bearer` token required).
* `GET /api/orders` — Lists rental orders for the authenticated user (`Bearer` token required).
* `GET /api/orders/:id` — Retrieves a single rental order for the authenticated user (`Bearer` token required).

## Security & Reliability Notes

* **Atomic Stock Reservation:** Checkout decrements `availableCopies` conditionally (`availableCopies >= quantity`) and rolls back earlier decrements if a subsequent item fails validation.
* **Request Size & HTML Escaping:** JSON/URL-encoded request bodies are capped at `1MB`, and dynamic fields interpolated into Nodemailer HTML templates are HTML-escaped.
* **Secret Hygiene:** Environment files (`.env`) and dependency folders (`node_modules/`) are excluded via `.gitignore`.