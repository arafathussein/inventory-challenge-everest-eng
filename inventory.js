const db = require('./database');

const InventorySystem = {
    reserve: db.transaction((productId, customerId, qty) => {
        const summary = db.prepare(`
            SELECT 
                p.total_stock,
                (SELECT COALESCE(SUM(quantity), 0) FROM reservations 
                 WHERE product_id = p.id AND status = 'CONFIRMED') as confirmed,
                (SELECT COALESCE(SUM(quantity), 0) FROM reservations 
                 WHERE product_id = p.id AND status = 'ACTIVE' 
                 AND expires_at > datetime('now')) as active
            FROM products p WHERE p.id = ?
        `).get(productId);

        if (!summary) throw new Error('Product not found');

        const available = summary.total_stock - summary.confirmed - summary.active;

        if (available < qty) {
            throw new Error('Overselling prevented: Stock unavailable');
        }

        const expiry = new Date(Date.now() + 120000).toISOString();
        
        return db.prepare(`
            INSERT INTO reservations (product_id, customer_id, quantity, expires_at, status)
            VALUES (?, ?, ?, ?, 'ACTIVE')
        `).run(productId, customerId, qty, expiry);
    })
};

module.exports = InventorySystem;