const db = require('./db');

// Check schema
const tableInfo = db.pragma('table_info(feedback)');
console.log('Feedback Table Schema:', tableInfo);

if (tableInfo.length === 0) {
    console.error('Feedback table does not exist!');
    process.exit(1);
}

// simulate insertion
try {
    const result = db.prepare('INSERT INTO feedback (student_id, category, comment, rating) VALUES (?, ?, ?, ?)').run('TEST-001', 'test_category', 'Test comment', 5);
    console.log('Test insertion result:', result);

    // verify insertion
    const row = db.prepare('SELECT * FROM feedback WHERE id = ?').get(result.lastInsertRowid);
    console.log('Retrieved row:', row);

    if (row.comment === 'Test comment') {
        console.log('Verification SUCCESS');
    } else {
        console.error('Verification FAILED: Content mismatch');
    }
} catch (err) {
    console.error('Verification FAILED:', err);
}
