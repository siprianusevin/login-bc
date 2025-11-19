const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve static files

// Initialize SQLite Database
const db = new sqlite3.Database('./auth.db');

// Create users table
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama TEXT NOT NULL,
        nim TEXT UNIQUE NOT NULL,
        jurusan TEXT,
        fakultas TEXT,
        email_kampus TEXT,
        password_hash TEXT NOT NULL,
        ecdsa_public_key TEXT NOT NULL,
        ecdsa_private_key_encrypted TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// ECDSA Key Generation and Encryption
function generateECDSAKeys() {
    const keyPair = crypto.generateKeyPairSync('ec', {
        namedCurve: 'secp256k1',
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });
    return keyPair;
}

function encryptPrivateKey(privateKey, password) {
    const algorithm = 'aes-256-gcm';
    const key = crypto.scryptSync(password, 'salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipher(algorithm, key);
    cipher.setAAD(Buffer.from('additional-data'));
    
    let encrypted = cipher.update(privateKey, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
        encryptedData: encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex')
    };
}

function decryptPrivateKey(encryptedData, password, iv, authTag) {
    try {
        const algorithm = 'aes-256-gcm';
        const key = crypto.scryptSync(password, 'salt', 32);
        const decipher = crypto.createDecipher(algorithm, key);
        
        decipher.setAAD(Buffer.from('additional-data'));
        decipher.setAuthTag(Buffer.from(authTag, 'hex'));
        
        let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        return decrypted;
    } catch (error) {
        throw new Error('Failed to decrypt private key');
    }
}

function signMessage(message, privateKey) {
    const sign = crypto.createSign('SHA256');
    sign.update(message);
    sign.end();
    return sign.sign(privateKey, 'hex');
}

function verifySignature(message, signature, publicKey) {
    const verify = crypto.createVerify('SHA256');
    verify.update(message);
    verify.end();
    return verify.verify(publicKey, signature, 'hex');
}

// Routes
app.post('/api/auth/register-ecdsa', async (req, res) => {
    console.log('Register request received:', req.body);
    
    const { nama, nim, jurusan, fakultas, email_kampus, password, confirm_password } = req.body;

    try {
        // Validation
        if (!nama || !nim || !password || !confirm_password) {
            return res.json({ success: false, error: 'Semua field wajib diisi' });
        }

        if (password !== confirm_password) {
            return res.json({ success: false, error: 'Password dan konfirmasi password tidak cocok' });
        }

        if (password.length < 6) {
            return res.json({ success: false, error: 'Password harus minimal 6 karakter' });
        }

        // Check if user already exists
        db.get('SELECT id FROM users WHERE nim = ? OR email_kampus = ?', [nim, email_kampus], async (err, row) => {
            if (err) {
                console.error('Database error:', err);
                return res.json({ success: false, error: 'Database error' });
            }

            if (row) {
                return res.json({ success: false, error: 'NIM atau email sudah terdaftar' });
            }

            // Generate ECDSA key pair
            const keyPair = generateECDSAKeys();
            
            // Encrypt private key with password
            const encryptedPrivateKey = encryptPrivateKey(keyPair.privateKey, password);
            
            // Hash password
            const passwordHash = await bcrypt.hash(password, 12);

            // Insert user into database
            const stmt = db.prepare(`INSERT INTO users 
                (nama, nim, jurusan, fakultas, email_kampus, password_hash, ecdsa_public_key, ecdsa_private_key_encrypted) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
            
            const privateKeyData = JSON.stringify(encryptedPrivateKey);
            
            stmt.run([nama, nim, jurusan, fakultas, email_kampus, passwordHash, keyPair.publicKey, privateKeyData], function(err) {
                if (err) {
                    console.error('Insert error:', err);
                    return res.json({ success: false, error: 'Gagal mendaftarkan user' });
                }

                console.log('User registered successfully:', this.lastID);
                
                res.json({
                    success: true,
                    message: 'Registrasi berhasil dengan ECDSA!',
                    user: {
                        id: this.lastID,
                        nama,
                        nim,
                        jurusan,
                        fakultas,
                        email_kampus
                    },
                    ecdsa: {
                        publicKeyGenerated: true,
                        privateKeyEncrypted: true,
                        algorithm: 'ECDSA secp256k1',
                        privateKeyPreview: keyPair.privateKey.substring(0, 50) + '...'
                    }
                });
            });

            stmt.finalize();
        });

    } catch (error) {
        console.error('Register error:', error);
        res.json({ success: false, error: 'Server error: ' + error.message });
    }
});

app.post('/api/auth/login-ecdsa', async (req, res) => {
    console.log('Login request received:', req.body);
    
    const { login_id, password } = req.body;

    try {
        // Find user by NIM or email
        db.get('SELECT * FROM users WHERE nim = ? OR email_kampus = ?', [login_id, login_id], async (err, user) => {
            if (err) {
                console.error('Database error:', err);
                return res.json({ success: false, error: 'Database error' });
            }

            if (!user) {
                console.log('User not found:', login_id);
                return res.json({ success: false, error: 'User tidak ditemukan' });
            }

            // Verify password
            const validPassword = await bcrypt.compare(password, user.password_hash);
            if (!validPassword) {
                console.log('Invalid password for user:', login_id);
                return res.json({ success: false, error: 'Password salah' });
            }

            try {
                // Decrypt private key
                const privateKeyData = JSON.parse(user.ecdsa_private_key_encrypted);
                const decryptedPrivateKey = decryptPrivateKey(
                    privateKeyData.encryptedData,
                    password,
                    privateKeyData.iv,
                    privateKeyData.authTag
                );

                // Create test message and signature
                const testMessage = `Login verification for ${user.nim} at ${Date.now()}`;
                const newSignature = signMessage(testMessage, decryptedPrivateKey);
                
                // Verify the new signature
                const signatureVerified = verifySignature(testMessage, newSignature, user.ecdsa_public_key);

                // Parse signature components (r and s)
                const signatureBuffer = Buffer.from(newSignature, 'hex');
                const r = signatureBuffer.slice(0, 32).toString('hex');
                const s = signatureBuffer.slice(32, 64).toString('hex');

                console.log('Login successful for user:', user.nim);
                
                res.json({
                    success: true,
                    message: 'Login berhasil dengan verifikasi ECDSA!',
                    data: {
                        user: {
                            id: user.id,
                            nama: user.nama,
                            nim: user.nim,
                            jurusan: user.jurusan,
                            fakultas: user.fakultas,
                            email_kampus: user.email_kampus
                        },
                        ecdsa: {
                            signatureVerified,
                            publicKeyRecovered: true,
                            privateKeyDecrypted: true,
                            testMessage,
                            newSignature: { r, s }
                        },
                        token: 'ecdsa-auth-token-' + Date.now()
                    }
                });

            } catch (decryptError) {
                console.error('Decrypt error:', decryptError);
                res.json({ 
                    success: false, 
                    error: 'Gagal mendekripsi private key. Password mungkin salah.' 
                });
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.json({ success: false, error: 'Server error: ' + error.message });
    }
});

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'login.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
    console.log(`📁 Static files served from: ${__dirname}`);
});