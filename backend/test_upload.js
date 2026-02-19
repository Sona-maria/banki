const fs = require('fs');
const http = require('http');
const path = require('path');

const csvFilePath = path.join(__dirname, 'data', 'dummy_transactions.csv');
const csvContent = fs.readFileSync(csvFilePath, 'utf8');

const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/upload',
    method: 'POST',
    headers: {
        'Content-Type': 'text/csv',
        'Content-Length': Buffer.byteLength(csvContent)
    }
};

const req = http.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
        console.log('Status Code:', res.statusCode);
        console.log('Response:', JSON.parse(data));
    });
});

req.on('error', (e) => {
    console.error(`Problem with request: ${e.message}`);
    console.log('Make sure the server is running on http://localhost:5000');
});

req.write(csvContent);
req.end();
