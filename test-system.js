const test = require('node:test');
const assert = require('node:assert');
const db = require('./database');
const Inventory = require('./inventory');

/**
 * Helper to reset DB with a specific stock count
 * High stock (5) is needed for Level 2 logic tests.
 */
function reset(stockCount = 5) {
    db.prepare('DELETE FROM reservations').run();
    db.prepare('DELETE FROM products').run();
    db.prepare('DELETE FROM customers').run();
    
    // Seed Product (Using single quotes for SQL string literals)
    db.prepare("INSERT INTO products (id, name, total_stock) VALUES (1, 'Test Item', ?)").run(stockCount);
    
    // Seed Initial Customer
    db.prepare("INSERT INTO customers (id, name, email) VALUES (1, 'User 1', 'u1@test.com')").run();
}

test('Level 1: Basic Reservation', () => {
    reset(1); // Set stock to 1
    Inventory.reserve(1, 1, 1);
    const row = db.prepare('SELECT status FROM reservations WHERE customer_id = 1').get();
    assert.strictEqual(row.status, 'ACTIVE', 'Reservation should be ACTIVE');
});

test('Level 2: Availability Formula (Total - Active)', () => {
    reset(5); // Set stock to 5 for this specific test
    // Reserve 4 out of 5
    Inventory.reserve(1, 1, 4);
    
    // Try to reserve 2 more (should fail because 5 - 4 = 1 left)
    assert.throws(() => {
        Inventory.reserve(1, 1, 2);
    }, /Overselling prevented/, 'Should throw error when requesting more than available');
});

test('Level 2: Expiry Logic (Manual Simulation)', () => {
    reset(5);
    // Create an expired reservation manually (5 minutes ago)
    db.prepare(`
        INSERT INTO reservations (product_id, customer_id, quantity, expires_at, status)
        VALUES (1, 1, 5, datetime('now', '-5 minutes'), 'ACTIVE')
    `).run();

    // The formula should treat stock as fully available (5) because the 5-item hold is expired
    assert.doesNotThrow(() => {
        Inventory.reserve(1, 1, 5);
    }, 'Expired reservation should not block new stock');
});

test('Level 3: Concurrency Flash Sale (500 vs 1)', async () => {
    reset(1); // Set stock to exactly 1 for the flash sale test

    const requests = Array.from({ length: 500 }, (_, i) => {
        return new Promise((resolve) => {
            // Use setImmediate to ensure all requests hit the event loop queue at once
            setImmediate(() => {
                try {
                    const cid = i + 1; 
                    // Seed customers on the fly if they don't exist
                    db.prepare('INSERT OR IGNORE INTO customers (id, name, email) VALUES (?,?,?)')
                      .run(cid, `User${cid}`, `u${cid}@t.com`);
                    
                    Inventory.reserve(1, cid, 1);
                    resolve('SUCCESS');
                } catch (err) {
                    resolve('FAIL');
                }
            });
        });
    });

    const results = await Promise.all(requests);
    const successes = results.filter(r => r === 'SUCCESS').length;
    
    assert.strictEqual(successes, 1, `Only exactly 1 person should succeed, but got ${successes}`);
    console.log("   ✅ Concurrency Test Passed: 1 Success, 499 Failures");
});