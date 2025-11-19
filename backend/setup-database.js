const { createTables, resetDatabase } = require('./config/database');

async function setupDatabase() {
  console.log('🚀 Memulai setup database...');
  console.log('Database:', process.env.DB_NAME);
  
  try {
    // Buat semua tabel
    await createTables();
    
    console.log('\n📊 STATUS DATABASE:');
    console.log('✅ Tabel users - Ready untuk menyimpan data user');
    console.log('✅ Tabel login_attempts - Ready untuk log percobaan login');
    console.log('✅ Tabel sessions - Ready untuk management session');
    console.log('✅ Tabel audit_logs - Ready untuk audit trail');
    console.log('\n🎉 Setup database SELESAI!');
    console.log('➡️  Lanjut ke Tahap 3: Implementasi ECDSA Encryption');
    
  } catch (error) {
    console.error('❌ Setup database gagal:', error.message);
  }
}

// Jalankan setup
setupDatabase();