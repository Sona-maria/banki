const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const db = require('./config/db');
require('dotenv').config();

const app = express();
const PORT = 5000;

app.use((req, res, next) => {
    console.log(`[REQUEST] ${new Date().toISOString()} - ${req.method} ${req.url}`);
    if (req.method === 'OPTIONS') {
        console.log(`[CORS] Preflight check for ${req.url}`);
    }
    next();
});

app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Heartbeat log every 10 seconds to verify server is alive
setInterval(() => {
    console.log(`[HEARTBEAT] ${new Date().toISOString()} - Server is alive on port ${PORT}`);
}, 10000);

// Request logging
app.use((req, res, next) => {
    console.log(`[REQUEST] ${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// --- API ROUTES ---

// Upload CSV and store in database
app.post('/api/upload', express.text({ type: 'text/csv', limit: '10mb' }), async (req, res) => {
    console.log('[BACKEND] /api/upload endpoint reached!');

    const csvData = req.body;
    if (!csvData) {
        console.error('[BACKEND] ERROR: No data in request body.');
        return res.status(400).json({ success: false, message: 'No data received' });
    }

    console.log(`[BACKEND] Received ${csvData.length} bytes of CSV data.`);

    let connection;
    try {
        const lines = csvData.split(/\r?\n/).filter(line => line.trim().length > 0);
        console.log(`[BACKEND] Total non-empty lines: ${lines.length}`);

        if (lines.length < 2) {
            console.error('[BACKEND] ERROR: CSV has no data rows.');
            return res.status(400).json({ success: false, message: 'CSV too short' });
        }

        const headers = lines[0].split(',').map(h => h.trim());
        const rows = lines.slice(1);
        console.log(`[${new Date().toISOString()}] [BACKEND] Headers:`, headers);

        console.log(`[${new Date().toISOString()}] [BACKEND] Attempting db.getConnection()...`);
        connection = await db.getConnection();
        console.log(`[${new Date().toISOString()}] [BACKEND] Connection acquired.`);

        await connection.beginTransaction();
        console.log(`[${new Date().toISOString()}] [BACKEND] Transaction started.`);

        let successCount = 0;
        for (let i = 0; i < rows.length; i++) {
            const values = rows[i].split(',').map(v => v.trim());
            if (values.length < headers.length) {
                console.log(`[BACKEND] Row ${i + 2} skipped: Expected ${headers.length} cols, found ${values.length}`);
                continue;
            }

            const tx = {};
            headers.forEach((h, idx) => tx[h] = values[idx]);

            // 1. Ensure Account exists
            await connection.query(`
                INSERT IGNORE INTO miniproject_main.account 
                (id, account_no, account_holder_name, account_type) 
                VALUES (?, ?, ?, ?)
            `, [tx.AccountID, tx.SenderAccountNo || 'N/A', tx.AccountHolder || 'Unknown', 'Uploaded Account']);

            // 2. Insert Transaction
            await connection.query(`
                INSERT INTO miniproject_main.transactions 
                (transaction_id, account_id, account_holder, transaction_date, transaction_type, amount, account_balance, merchant_id, location, sender_name, sender_id, sender_account_no) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE transaction_id = transaction_id
            `, [
                tx.TransactionID, tx.AccountID, tx.AccountHolder, tx.TransactionDate,
                tx.TransactionType, tx.Amount, tx.AccountBalance, tx.MerchantID,
                tx.Location, tx.SenderName, tx.SenderID, tx.SenderAccountNo
            ]);

            successCount++;
            if (successCount % 20 === 0) console.log(`[BACKEND] Progress: ${successCount}/${rows.length} rows inserted...`);
        }

        await connection.commit();
        console.log(`[BACKEND] SUCCESS: Committed ${successCount} transactions.`);

        const [verify] = await connection.query('SELECT COUNT(*) as count FROM miniproject_main.transactions');
        console.log(`[BACKEND] DB Verify: total rows now = ${verify[0].count}`);

        res.json({ success: true, message: `Successfully stored ${successCount} transactions` });

    } catch (error) {
        console.error('[BACKEND CRITICAL ERROR]:', error.message);
        if (connection) {
            console.log('[BACKEND] Attempting rollback...');
            await connection.rollback();
        }
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    } finally {
        if (connection) {
            connection.release();
            console.log('[BACKEND] DB Connection released.');
        }
    }
});

// Auth
app.post('/api/auth/login', async (req, res) => {
    try {
        const { mailId, password } = req.body;
        const [rows] = await db.query('SELECT * FROM admin_portal.users WHERE email = ? AND password_hash = ? AND status = "active"', [mailId, password]);
        if (rows.length > 0) {
            res.json({ success: true, user: rows[0] });
        } else {
            res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Dashboard Data
app.get('/api/dashboard/graph', (req, res) => {
    const p = path.join(__dirname, 'data', 'model1.json');
    fs.readFile(p, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ success: false, message: 'Model file not found' });
        try {
            res.json({ success: true, data: JSON.parse(data) });
        } catch (e) {
            res.status(500).json({ success: false, message: 'Error parsing JSON' });
        }
    });
});

app.get('/api/dashboard/alerts', (req, res) => {
    res.json({ success: true, data: [] }); // Explicitly return empty array for now
});

app.get('/api/dashboard/cases', (req, res) => {
    res.json({ success: true, data: [] });
});

app.get('/api/dashboard/search', async (req, res) => {
    const { query } = req.query;
    try {
        const [rows] = await db.query(`
            SELECT id, account_no as number, account_holder_name as holder, risk_score as riskScore, account_type
            FROM miniproject_main.account 
            WHERE id = ? OR account_no LIKE ?
        `, [query, `%${query}%`]);
        res.json({ success: true, data: rows[0] || null });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 404 Handler - MUST BE LAST
app.use((req, res) => {
    console.warn(`[404] ${req.method} ${req.url} - Not Found`);
    res.status(404).json({ success: false, message: `Route ${req.url} not found` });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`[STARTUP] Server running on http://localhost:${PORT}`);
    console.log(`[STARTUP] Accepting connections from all interfaces (0.0.0.0)`);
});
