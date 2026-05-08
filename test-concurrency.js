const db = require('./database');
const Inventory = require('./inventory');

(async () => {
    try {
        console.log('--- Initializing Level 3 Concurrency Test ---');

        // Clean slate
        db.prepare('DELETE FROM reservations').run();
        db.prepare('DELETE FROM customers').run();
        db.prepare('DELETE FROM products').run();

        // SEED: Using SINGLE QUOTES for 'Flash Sale Item'
        db.prepare("INSERT INTO products (id, name, total_stock) VALUES (1, 'Flash Sale Item', 1)").run();

        // Seed 500 customers
        console.log('Seeding 500 customers...');
        const insertCustomer = db.prepare('INSERT INTO customers (id, name, email) VALUES (?, ?, ?)');
        db.transaction(() => {
            for (let i = 1; i <= 500; i++) {
                insertCustomer.run(i, `User ${i}`, `user${i}@example.com`);
            }
        })();

        console.log('🚀 Simulating 500 simultaneous requests for 1 item...');

        const requests = Array.from({ length: 500 }, (_, i) => {
            return new Promise((resolve) => {
                setImmediate(() => {
                    try {
                        const customerId = i + 1;
                        Inventory.reserve(1, customerId, 1);
                        resolve('SUCCESS');
                    } catch (err) {
                        resolve('FAIL');
                    }
                });
            });
        });

        const results = await Promise.all(requests);
        const successCount = results.filter(r => r === 'SUCCESS').length;
        const failCount = results.filter(r => r === 'FAIL').length;

        console.log('\n--- Results ---');
        console.log(`Successes: ${successCount}`);
        console.log(`Failures:  ${failCount}`);

        if (successCount === 1) {
            console.log('\n✅ PASSED: Race condition prevented!');
        } else {
            console.log(`\n❌ FAILED: Got ${successCount} successes instead of 1.`);
        }

    } catch (error) {
        console.error('Critical Error:', error.message);
    }
})();
