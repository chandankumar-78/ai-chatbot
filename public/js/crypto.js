// MindGlow Client-Side Cryptography Layer
// Uses native Web Crypto API for secure, zero-server-knowledge encryption.

const CRYPTO_SALT_KEY = 'mindglow_vault_salt';
const CRYPTO_AUTH_KEY = 'mindglow_vault_auth';
const CRYPTO_VAULT_KEY = 'mindglow_vault_data';

// Helper: Convert Uint8Array to Base64 String safely
function arrayBufferToBase64(uint8) {
  let binary = '';
  const len = uint8.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary);
}

// Helper: Convert Base64 String to Uint8Array safely
function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Helper: Convert string to Uint8Array (UTF-8)
function stringToUint8Array(str) {
  return new TextEncoder().encode(str);
}

// Helper: Convert Uint8Array to string (UTF-8)
function uint8ArrayToString(arr) {
  return new TextDecoder().decode(arr);
}

/**
 * Derives a cryptographic key from a 4-digit PIN using PBKDF2 with SHA-256
 */
async function deriveKeyFromPin(pin, saltBytes) {
  const encoder = new TextEncoder();
  const pinBytes = encoder.encode(pin);

  // Import raw PIN bytes as a base key
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    pinBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  // Derive an AES-GCM 256-bit key
  return await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Initializes the secure vault. Sets up the PIN, generates a unique salt,
 * and creates an encrypted verification block to test PINs later.
 */
async function initializeVault(pin) {
  // Generate a random 16-byte salt
  const saltBytes = window.crypto.getRandomValues(new Uint8Array(16));
  const saltBase64 = arrayBufferToBase64(saltBytes);
  localStorage.setItem(CRYPTO_SALT_KEY, saltBase64);

  // Derive the AES key using the PIN and Salt
  const key = await deriveKeyFromPin(pin, saltBytes);

  // Create an authentication token to verify PIN correctly later
  const authString = 'MINDFLOW_VAULT_UNLOCKED';
  const authBytes = stringToUint8Array(authString);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  // Encrypt the auth block
  const encryptedAuth = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    key,
    authBytes
  );

  const authBlock = {
    iv: arrayBufferToBase64(iv),
    ciphertext: arrayBufferToBase64(new Uint8Array(encryptedAuth))
  };

  localStorage.setItem(CRYPTO_AUTH_KEY, JSON.stringify(authBlock));
  
  // Initialize empty vault data
  await saveVaultData({}, pin);
  return true;
}

/**
 * Checks if a vault setup exists in localStorage.
 */
function isVaultConfigured() {
  return localStorage.getItem(CRYPTO_SALT_KEY) !== null && localStorage.getItem(CRYPTO_AUTH_KEY) !== null;
}

/**
 * Verifies if the provided PIN is correct by attempting to decrypt the auth block.
 */
async function verifyPin(pin) {
  if (!isVaultConfigured()) return false;

  try {
    const saltBase64 = localStorage.getItem(CRYPTO_SALT_KEY);
    const authBlockStr = localStorage.getItem(CRYPTO_AUTH_KEY);
    
    if (!saltBase64 || !authBlockStr) return false;

    const saltBytes = base64ToArrayBuffer(saltBase64);
    const authBlock = JSON.parse(authBlockStr);

    const iv = base64ToArrayBuffer(authBlock.iv);
    const ciphertext = base64ToArrayBuffer(authBlock.ciphertext);

    // Derive key
    const key = await deriveKeyFromPin(pin, saltBytes);

    // Attempt decryption
    const decryptedBytes = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      ciphertext
    );

    const decryptedText = uint8ArrayToString(new Uint8Array(decryptedBytes));
    return decryptedText === 'MINDFLOW_VAULT_UNLOCKED';
  } catch (err) {
    // Decryption failure indicates wrong PIN
    return false;
  }
}

/**
 * Save encrypted data object into local storage.
 */
async function saveVaultData(dataObj, pin) {
  const saltBase64 = localStorage.getItem(CRYPTO_SALT_KEY);
  if (!saltBase64) throw new Error('Vault is not initialized');

  const saltBytes = base64ToArrayBuffer(saltBase64);
  const key = await deriveKeyFromPin(pin, saltBytes);

  const rawString = JSON.stringify(dataObj);
  const dataBytes = stringToUint8Array(rawString);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const encryptedData = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    key,
    dataBytes
  );

  const payload = {
    iv: arrayBufferToBase64(iv),
    ciphertext: arrayBufferToBase64(new Uint8Array(encryptedData))
  };

  localStorage.setItem(CRYPTO_VAULT_KEY, JSON.stringify(payload));
}

/**
 * Retrieve and decrypt data object from local storage.
 */
async function getVaultData(pin) {
  const payloadStr = localStorage.getItem(CRYPTO_VAULT_KEY);
  if (!payloadStr) return {};

  const saltBase64 = localStorage.getItem(CRYPTO_SALT_KEY);
  if (!saltBase64) throw new Error('Vault is not initialized');

  try {
    const saltBytes = base64ToArrayBuffer(saltBase64);
    const payload = JSON.parse(payloadStr);

    const iv = base64ToArrayBuffer(payload.iv);
    const ciphertext = base64ToArrayBuffer(payload.ciphertext);

    const key = await deriveKeyFromPin(pin, saltBytes);

    const decryptedBytes = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      ciphertext
    );

    const rawString = uint8ArrayToString(new Uint8Array(decryptedBytes));
    return JSON.parse(rawString);
  } catch (err) {
    console.error('Failed to decrypt vault data:', err);
    throw new Error('Decryption failed. Incorrect credentials or corrupted store.');
  }
}

/**
 * Resets/Wipes all local MindGlow storage.
 */
function wipeVault() {
  localStorage.removeItem(CRYPTO_SALT_KEY);
  localStorage.removeItem(CRYPTO_AUTH_KEY);
  localStorage.removeItem(CRYPTO_VAULT_KEY);
}
