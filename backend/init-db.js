const fs = require('fs');
const path = require('path');
require('dotenv').config();
const db = require('./config/database');

const schemaPath = path.join(__dirname, 'models', 'schema.sql');

console.log('🔄 Initializing HealthVault Database...');
console.log(`📦 Database: ${process.env.DB_NAME}`);
console.log(`🖥️  Host: ${process.env.DB_HOST}`);

const schema = fs.readFileSync(schemaPath, 'utf-8');

db.query(schema, (err, result) => {
  if (err) {
    console.error('❌ Error initializing database:', err);
    process.exit(1);
  } else {
    console.log('✅ Database tables created successfully!');
    console.log('📊 Tables initialized:');
    console.log('   - users');
    console.log('   - profiles');
    console.log('   - medications');
    console.log('   - medication_times');
    console.log('   - medical_visits');
    console.log('   - appointments');
    console.log('   - reports');
    console.log('   - emergency_contacts');
    console.log('   - notifications');
    console.log('   - calendar_events');
    console.log('   - health_tips');
    console.log('   - medical_records');
    console.log('   - health_ai_sessions');
    console.log('   - health_ai_messages');
    console.log('\n✨ Database initialization complete!');
    process.exit(0);
  }
});