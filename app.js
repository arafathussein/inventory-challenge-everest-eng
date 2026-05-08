const express = require('express');
const db = require('./database');
const Inventory = require('./inventory');

const app = express();
app.use(express.json());

// GET: Fetch all products (Viewable in Browser or Postman)
app.get('/api/products', (req, res) => {
    try {
        const products = db.prepare("SELECT * FROM products").all();
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// CREATE: Add a new product
app.post('/api/products', (req, res) => {
    const { id, name, total_stock } = req.body;
    try {
        db.prepare("INSERT INTO products (id, name, total_stock) VALUES (?, ?, ?)").run(id, name, total_stock);
        res.status(201).json({ message: 'Product created successfully' });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// PURCHASE: Step 1 - Reserve
app.post('/api/reserve', (req, res) => {
    const { productId, customerId, quantity } = req.body;
    try {
        const info = Inventory.reserve(productId, customerId, quantity);
        res.json({ reservationId: info.lastInsertRowid, message: 'Stock held for 2 mins' });
    } catch (err) {
        res.status(409).json({ error: err.message });
    }
});

// PURCHASE: Step 2 - Confirm
app.post('/api/confirm', (req, res) => {
    const { reservationId } = req.body;
    try {
        const result = Inventory.confirm(reservationId);
        if (result.changes === 0) throw new Error('Hold expired or not found');
        res.json({ message: 'Purchase successful!' });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.listen(3000, () => console.log('🚀 API running at http://localhost:3000'));