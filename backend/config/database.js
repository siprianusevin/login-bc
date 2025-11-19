const mysql = require('mysql2');  // tanpa promise
require('dotenv').config();

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'tradisional_login_system',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

const pool = mysql.createPool(dbConfig);

// Function untuk create tables
async function createTables() {
    const connection = await pool.getConnection();

    try {
        console.log('🗃️ Membuat tabel database...');

        // ✅ TABEL USERS BARU dengan field lengkap
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS users (
                id INT PRIMARY KEY AUTO_INCREMENT,
                nama VARCHAR(100) NOT NULL,
                nim VARCHAR(20) UNIQUE NOT NULL,
                jurusan VARCHAR(50) NOT NULL,
                fakultas VARCHAR(50) NOT NULL,
                email_kampus VARCHAR(100) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                public_key TEXT NOT NULL,
                private_key_encrypted TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP NULL,
                login_attempts INT DEFAULT 0,
                is_locked BOOLEAN DEFAULT FALSE,
                is_active BOOLEAN DEFAULT TRUE
            )
        `);
        console.log('✅ Tabel users berhasil dibuat');

        // Tabel login_attempts
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS login_attempts (
                id INT PRIMARY KEY AUTO_INCREMENT,
                user_id INT,
                attempt_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                ip_address VARCHAR(45),
                user_agent TEXT,
                success BOOLEAN,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log('✅ Tabel login_attempts berhasil dibuat');

        console.log('\n📊 STRUKTUR TABEL USERS BARU:');
        console.log('   - nama (VARCHAR 100)');
        console.log('   - nim (VARCHAR 20) UNIQUE');
        console.log('   - jurusan (VARCHAR 50)');
        console.log('   - fakultas (VARCHAR 50)');
        console.log('   - email_kampus (VARCHAR 100) UNIQUE');
        console.log('   - password_hash (VARCHAR 255)');
        console.log('   - public_key (TEXT) ECDSA');
        console.log('   - private_key_encrypted (TEXT) ECDSA');
        
        console.log('🎉 Semua tabel berhasil dibuat!');

    } catch (error) {
        console.error('❌ Error membuat tabel:', error.message);
        throw error;
    } finally {
        connection.release();
    }
}

// Tambahkan function resetDatabase
async function resetDatabase() {
    const connection = await pool.getConnection();
    
    try {
        console.log('🔄 Mereset database...');
        
        await connection.execute('DROP TABLE IF EXISTS login_attempts');
        await connection.execute('DROP TABLE IF EXISTS users');
        
        console.log('✅ Database reset berhasil');
        await createTables();
        
    } catch (error) {
        console.error('❌ Error reset database:', error.message);
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = { pool, createTables, resetDatabase };