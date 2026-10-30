// src/utils/crypto.js
// Cryptographic utilities using the native Web Crypto API (SubtleCrypto).
// Uses PBKDF2 with SHA-256 and 310,000 iterations for secure password/PIN hashing.

export const PBKDF2_ITERATIONS = 310000
export const PBKDF2_KEY_LENGTH = 256 // bits (32 bytes)
export const PBKDF2_VERSION = 1

/** Convert ArrayBuffer / Uint8Array to Base64 string */
export function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return window.btoa(binary)
}

/** Convert Base64 string to Uint8Array */
export function base64ToBuffer(base64) {
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * Constant-time comparison between two Uint8Array buffers.
 * Prevents timing attacks by accumulating bitwise XOR differences.
 */
export function constantTimeCompare(a, b) {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let i = 0; i < a.length; i++) {
    mismatch |= a[i] ^ b[i]
  }
  return mismatch === 0
}

/**
 * Hash a secret (PIN or recovery code) using PBKDF2-SHA-256 with 310,000 iterations.
 * @param {string} secret
 * @param {Uint8Array} [existingSaltBytes]
 * @returns {Promise<{ salt: string, iterations: number, hash: string, version: number }>}
 */
export async function hashSecret(secret, existingSaltBytes = null) {
  const enc = new TextEncoder()
  const secretBuffer = enc.encode(String(secret))

  // 16 bytes (128 bits) cryptographically random salt
  let saltBytes = existingSaltBytes
  if (!saltBytes) {
    saltBytes = new Uint8Array(16)
    window.crypto.getRandomValues(saltBytes)
  }

  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    secretBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    PBKDF2_KEY_LENGTH
  )

  return {
    salt: bufferToBase64(saltBytes),
    iterations: PBKDF2_ITERATIONS,
    hash: bufferToBase64(derivedBits),
    version: PBKDF2_VERSION,
  }
}

/**
 * Verify a candidate secret against a stored payload object.
 * Uses constant-time comparison across derived byte buffers.
 * @param {string} candidateSecret
 * @param {{ salt: string, hash: string, iterations?: number }} storedPayload
 * @returns {Promise<boolean>}
 */
export async function verifySecret(candidateSecret, storedPayload) {
  try {
    if (!storedPayload || !storedPayload.salt || !storedPayload.hash) {
      return false
    }

    const saltBytes = base64ToBuffer(storedPayload.salt)
    const expectedHashBytes = base64ToBuffer(storedPayload.hash)
    const iterations = storedPayload.iterations || PBKDF2_ITERATIONS

    const enc = new TextEncoder()
    const secretBuffer = enc.encode(String(candidateSecret))

    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      secretBuffer,
      'PBKDF2',
      false,
      ['deriveBits']
    )

    const derivedBits = await window.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      PBKDF2_KEY_LENGTH
    )

    const derivedHashBytes = new Uint8Array(derivedBits)
    return constantTimeCompare(derivedHashBytes, expectedHashBytes)
  } catch {
    return false
  }
}

/**
 * Generates an unguessable 16-character recovery code from Crockford Base32 alphabet.
 * Formatted as: XXXX-XXXX-XXXX-XXXX
 */
const BASE32_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ' // 32 characters, no ambiguous I, O, 1, 0

export function generateRecoveryCode() {
  const randomBytes = new Uint8Array(16)
  window.crypto.getRandomValues(randomBytes)

  let chars = ''
  for (let i = 0; i < 16; i++) {
    chars += BASE32_ALPHABET[randomBytes[i] % BASE32_ALPHABET.length]
  }

  // Format into 4 chunks of 4 characters: XXXX-XXXX-XXXX-XXXX
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`
}

/**
 * Normalize recovery code for comparison (uppercase, strip whitespace and hyphens).
 */
export function normalizeRecoveryCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/[^2-9A-Z]/g, '')
}

/**
 * Checks if a candidate PIN is common/obvious (e.g., 0000, 1234, 111111, etc.).
 * Returns a warning string if obvious, or null if safe.
 */
export function checkObviousPin(pin) {
  const p = String(pin).trim()
  if (!p) return null

  // All same digit (e.g. 0000, 1111, 777777)
  const allSame = /^(\d)\1+$/.test(p)
  if (allSame) {
    return 'Repeated digits (like 1111 or 000000) are very easy to guess.'
  }

  // Sequential digits ascending or descending
  const sequences = ['012345', '123456', '234567', '345678', '456789', '987654', '876543', '765432', '654321', '543210']
  for (const seq of sequences) {
    if (seq.includes(p) || p.startsWith(seq.slice(0, p.length))) {
      return 'Sequential digits (like 1234 or 654321) are easily guessed.'
    }
  }

  const commonPins = ['1234', '0000', '1111', '1212', '7777', '1004', '2000', '4321', '123456', '111111', '000000', '123123', '654321']
  if (commonPins.includes(p)) {
    return 'This PIN is one of the most commonly used.'
  }

  return null
}
