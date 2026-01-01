const db = require('./db');

const tables = ['users', 'buses', 'routes', 'schedules', 'bookings', 'notifications'];

tables.forEach(table => {
    console.log(`--- Table: ${table} ---`);
    const data = db.prepare(`SELECT * FROM ${table}`).all();
    console.table(data);
    console.log('\n');
});
