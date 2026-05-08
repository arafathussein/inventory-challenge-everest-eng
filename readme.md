# Inventory Reservation System

A high-concurrency inventory management and reservation system built with Node.js, Express, and SQLite. This system is specifically architected to handle "Flash Sale" scenarios where massive concurrent demand must be managed without overselling.

## 🚀 Key Logic Pillars

1. Strict Inventory Math: Availability is calculated in real-time within a database lock:  
   Available = Total Stock - Sold (Confirmed) - Active Holds (Not Expired).
2. Level 2 Hold Lifecycle: Reservations grant a 120-second (2-minute) window to complete a purchase. If the time expires, the stock is automatically "released" by the math formula.
3. Level 3 Concurrency: Uses atomic transactions to place a write-lock on the database, ensuring that if 500 users click "Buy" at once, they are processed in a perfect queue.

---

## 🧠 Approach, Tradeoffs & Assumptions

* Approach: I utilized a "Stateless Expiry" model. Instead of relying on volatile memory timers (setTimeout) which clear on server restart, stock availability is calculated via a deterministic SQL formula comparing the current timestamp against 'expires_at'.
* Tradeoffs: I chose Pessimistic Locking (IMMEDIATE transactions) over Optimistic Locking. While this limits write-throughput slightly, it is the only way to guarantee 100% stock integrity in a true "Flash Sale" race condition.
* Assumptions: It is assumed the server system clock is synchronized and that the database is the single source of truth for stock state.

---

## 💻 Setup & Installation

### 1. Prerequisites
Ensure you have the following installed:
* Node.js (v16.x or higher recommended)
* npm (bundled with Node.js)

### 2. Install Project
Open your terminal in the project folder and run:

npm install

---

## 🧪 Testing Instructions

### Concurrency Stress Test (Level 3)
To verify that the system correctly handles race conditions (e.g., 500 users competing for only 1 item), run:

node test-concurrency.js

Expected Result: You should see 1 Success and 499 Failures, proving the database lock prevented double-selling.

### General Logic & Expiry Tests
To verify basic reservations and the 120-second auto-expiry logic:

node test-system.js

---

## 🚀 Postman Workflow

First, start the Express server:

node app.js

The server will be active at http://localhost:3000.

### Step 1: Create a Product
* Method: POST
* URL: http://localhost:3000/api/products
* Body (JSON):
{
  "id": 1,
  "name": "Limited Edition Item",
  "total_stock": 5
}

### Step 2: Reserve an Item (Start Hold)
* Method: POST
* URL: http://localhost:3000/api/reserve
* Body (JSON):
{
  "productId": 1,
  "customerId": 101,
  "quantity": 1
}
*Note: Copy the reservationId from the response.*

### Step 3: Confirm Purchase
* Method: POST
* URL: http://localhost:3000/api/confirm
* Body (JSON):
{
  "reservationId": 1
}

---

## 🛠 Engineering Principles Applied

* SOLID & Modular Design: Separate concerns between the database schema (database.js), business logic (inventory.js), and API interface (app.js).
* Atomic Transactions: Level 3 concurrency is solved using Pessimistic Locking within SQLite transactions to ensure data integrity during high-traffic race conditions.
* Test-Driven Development (TDD): The system was built to satisfy automated concurrency tests first, ensuring the "Flash Sale" requirement was met at the core logic level.
* Stateless Expiry: Instead of fragile background timers, the 2-minute hold is managed via a deterministic SQL formula, making the system easier to scale and maintain.