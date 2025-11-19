const { Connection, PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL, Keypair } = require('@solana/web3.js');
const { getAssociatedTokenAddress, createTransferInstruction } = require('@solana/spl-token');
const EC = require('elliptic').ec;
const ec = new EC('secp256k1');
const bs58 = require('bs58');

class SolanaService {
    constructor() {
        // Connect ke Solana Devnet (gratis untuk testing)
        this.connection = new Connection('https://api.devnet.solana.com', 'confirmed');
        this.lamportsPerSol = LAMPORTS_PER_SOL;
    }

    /**
     * Convert ECDSA private key ke Solana Keypair
     */
    createKeypairFromPrivateKey(privateKeyHex) {
        try {
            console.log('🔑 Converting ECDSA private key to Solana keypair...');
            
            // Convert hex private key ke Buffer yang compatible dengan Solana
            const keyPair = ec.keyFromPrivate(privateKeyHex, 'hex');
            const privateKeyBuffer = keyPair.getPrivate().toArrayLike(Buffer, 'be', 32);
            
            // Generate keypair dari seed
            const solanaKeypair = Keypair.fromSeed(privateKeyBuffer);
            
            console.log('✅ Solana Public Key:', solanaKeypair.publicKey.toString());
            return solanaKeypair;
        } catch (error) {
            throw new Error(`Failed to create Solana keypair: ${error.message}`);
        }
    }

    /**
     * Generate Solana keypair dari ECDSA key pair existing
     */
    generateSolanaKeypairFromECDSA(ecdsaKeyPair) {
        try {
            const privateKeyHex = ecdsaKeyPair.privateKey;
            return this.createKeypairFromPrivateKey(privateKeyHex);
        } catch (error) {
            throw new Error(`Failed to generate Solana keypair from ECDSA: ${error.message}`);
        }
    }

    /**
     * Get SOL balance
     */
    async getBalance(publicKey) {
        try {
            console.log(`💰 Checking balance for: ${publicKey}`);
            const pubKey = new PublicKey(publicKey);
            const balance = await this.connection.getBalance(pubKey);
            const balanceInSOL = balance / this.lamportsPerSol;
            
            console.log(`✅ Balance: ${balanceInSOL} SOL`);
            return {
                lamports: balance,
                sol: balanceInSOL,
                publicKey: publicKey
            };
        } catch (error) {
            throw new Error(`Failed to get balance: ${error.message}`);
        }
    }

    /**
     * Request airdrop (hanya bekerja di devnet)
     */
    async requestAirdrop(publicKey, solAmount = 1) {
        try {
            console.log(`🌊 Requesting airdrop of ${solAmount} SOL to: ${publicKey}`);
            const pubKey = new PublicKey(publicKey);
            
            const signature = await this.connection.requestAirdrop(
                pubKey, 
                solAmount * this.lamportsPerSol
            );
            
            // Confirm transaction
            await this.connection.confirmTransaction(signature);
            
            console.log(`✅ Airdrop successful! Signature: ${signature}`);
            return {
                signature,
                amount: solAmount,
                publicKey: publicKey
            };
        } catch (error) {
            throw new Error(`Airdrop failed: ${error.message}`);
        }
    }

    /**
     * Transfer SOL antara wallet
     */
    async transferSOL(fromPrivateKey, toPublicKey, solAmount) {
        try {
            console.log(`🔄 Transferring ${solAmount} SOL...`);
            
            const fromKeypair = this.createKeypairFromPrivateKey(fromPrivateKey);
            const toPubKey = new PublicKey(toPublicKey);

            // Get recent blockhash
            const { blockhash } = await this.connection.getLatestBlockhash();

            // Create transaction
            const transaction = new Transaction({
                recentBlockhash: blockhash,
                feePayer: fromKeypair.publicKey
            }).add(
                SystemProgram.transfer({
                    fromPubkey: fromKeypair.publicKey,
                    toPubkey: toPubKey,
                    lamports: solAmount * this.lamportsPerSol,
                })
            );

            // Sign transaction
            transaction.sign(fromKeypair);

            // Send transaction
            const signature = await this.connection.sendRawTransaction(transaction.serialize());
            
            // Confirm transaction
            await this.connection.confirmTransaction(signature);

            console.log(`✅ Transfer successful! Signature: ${signature}`);
            return {
                signature,
                from: fromKeypair.publicKey.toString(),
                to: toPublicKey,
                amount: solAmount,
                explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`
            };
        } catch (error) {
            throw new Error(`Transfer failed: ${error.message}`);
        }
    }

    /**
     * Get transaction history
     */
    async getTransactionHistory(publicKey, limit = 10) {
        try {
            console.log(`📜 Getting transaction history for: ${publicKey}`);
            const pubKey = new PublicKey(publicKey);
            
            const signatures = await this.connection.getSignaturesForAddress(pubKey, { limit });
            
            console.log(`✅ Found ${signatures.length} transactions`);
            return signatures.map(sig => ({
                signature: sig.signature,
                slot: sig.slot,
                blockTime: sig.blockTime ? new Date(sig.blockTime * 1000).toISOString() : null,
                status: sig.confirmationStatus,
                explorerUrl: `https://explorer.solana.com/tx/${sig.signature}?cluster=devnet`
            }));
        } catch (error) {
            throw new Error(`Failed to get transaction history: ${error.message}`);
        }
    }

    /**
     * Get network info
     */
    async getNetworkInfo() {
        try {
            const version = await this.connection.getVersion();
            const slot = await this.connection.getSlot();
            const epochInfo = await this.connection.getEpochInfo();
            
            return {
                network: 'devnet',
                version: version['solana-core'],
                currentSlot: slot,
                epoch: epochInfo.epoch,
                slotIndex: epochInfo.slotIndex,
                slotsInEpoch: epochInfo.slotsInEpoch
            };
        } catch (error) {
            throw new Error(`Failed to get network info: ${error.message}`);
        }
    }

    /**
     * Check jika address valid
     */
    isValidSolanaAddress(address) {
        try {
            new PublicKey(address);
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Create new Solana wallet (generate new keypair)
     * Untuk testing purposes
     */
    generateNewWallet() {
        try {
            const newKeypair = Keypair.generate();
            return {
                publicKey: newKeypair.publicKey.toString(),
                privateKey: Buffer.from(newKeypair.secretKey).toString('hex'),
                keypair: newKeypair
            };
        } catch (error) {
            throw new Error(`Failed to generate new wallet: ${error.message}`);
        }
    }

    /**
     * Get account info
     */
    async getAccountInfo(publicKey) {
        try {
            const pubKey = new PublicKey(publicKey);
            const accountInfo = await this.connection.getAccountInfo(pubKey);
            
            return {
                exists: !!accountInfo,
                executable: accountInfo?.executable || false,
                balance: accountInfo?.lamports || 0,
                owner: accountInfo?.owner?.toString(),
                data: accountInfo?.data ? Buffer.from(accountInfo.data).toString('hex') : null
            };
        } catch (error) {
            throw new Error(`Failed to get account info: ${error.message}`);
        }
    }
}

module.exports = new SolanaService();