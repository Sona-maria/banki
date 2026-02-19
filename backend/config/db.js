const mysql = require('mysql2');
const dotenv = require('dotenv');

dotenv.config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test connection
console.log(`[DB] Attempting to connect to ${process.env.DB_HOST} as ${process.env.DB_USER}...`);
pool.getConnection((err, connection) => {
    if (err) {
        console.error('[DB] CONNECTION FAILED:', err.message);
        console.error('[DB] CODE:', err.code);
        console.error('[DB] FATAL:', err.fatal);
    } else {
        console.log('[DB] SUCCESS: Connected to MySQL database.');
        connection.release();
    }
});

module.exports = pool.promise();
