const db = require('./config/db');

async function testInsert() {
    let connection;
    try {
        connection = await db.getConnection();
        console.log('Connected to MySQL.');

        await connection.beginTransaction();

        // 1. Insert test account
        const [accResult] = await connection.query(`
            INSERT IGNORE INTO miniproject_main.ACCOUNT 
            (id, account_no, account_holder_name, account_type) 
            VALUES (?, ?, ?, ?)
        `, ['TEST_ACC_1', '123456', 'Test User', 'Savings']);
        console.log('Account insert (ignore) result:', accResult.affectedRows);

        // 2. Insert test transaction
        const [txResult] = await connection.query(`
            INSERT INTO miniproject_main.TRANSACTIONS 
            (transaction_id, account_id, account_holder, transaction_date, transaction_type, amount, account_balance, merchant_id, location, sender_name, sender_id, sender_account_no) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            'TXN_TEST_' + Date.now(), 'TEST_ACC_1', 'Test User', '2024-02-20 12:00:00',
            'Debit', 100.0, 5000.0, 'M_TEST', 'Remote', 'Test Sender', 'S_TEST', 'SA_TEST'
        ]);
        console.log('Transaction insert result:', txResult.affectedRows);

        await connection.commit();
        console.log('Transaction COMMITTED.');

        // 3. Verify
        const [rows] = await db.query('SELECT * FROM miniproject_main.TRANSACTIONS WHERE account_id = ?', ['TEST_ACC_1']);
        console.log('Rows found:', rows.length);

    } catch (err) {
        if (connection) await connection.rollback();
        console.error('Test Failed:', err.message);
    } finally {
        if (connection) connection.release();
        process.exit();
    }
}

testInsert();
