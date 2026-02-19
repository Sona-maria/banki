const db = require('./config/db');

async function discover() {
    try {
        const [dbs] = await db.query('SHOW DATABASES');
        console.log('Available Databases:', dbs.map(d => d.Database));

        for (const dbInfo of dbs) {
            const dbName = dbInfo.Database;
            if (['information_schema', 'mysql', 'performance_schema', 'sys'].includes(dbName)) continue;

            try {
                const [tables] = await db.query(`SHOW TABLES FROM ${dbName}`);
                console.log(`Tables in ${dbName}:`, tables.map(t => Object.values(t)[0]));

                for (const tableObj of tables) {
                    const tableName = Object.values(tableObj)[0];
                    const [rows] = await db.query(`SELECT COUNT(*) as count FROM ${dbName}.${tableName}`);
                    console.log(`  - ${tableName}: ${rows[0].count} rows`);
                }
            } catch (e) {
                console.log(`  - Error reading ${dbName}: ${e.message}`);
            }
        }
    } catch (err) {
        console.error('Discovery Failed:', err.message);
    } finally {
        process.exit();
    }
}

discover();
