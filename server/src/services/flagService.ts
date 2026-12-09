/**
 * flagService.ts
 *
 * Generates a unique flag per user by combining:
 * - the challenge's base flag
 * - the user's id
 * into a SHA256 hash and taking first 10 characters.
 *
 * Example:
 * Base flag: CTF{sql_injection_master}
 * User ID:   user-abc-123
 * Result:    CTF{sql_injection_master_a3f8c2e1d9}
 */

import crypto from 'crypto';

/**
 * Generates a user-specific flag from base flag and userId
 * @param baseFlag - the original challenge flag e.g. CTF{...}
 * @param userId   - the user's unique id
 * @returns unique flag string for this user
 */
export function generateUserFlag(baseFlag: string, userId: string): string {
  // Combine base flag + userId into one string
  const combined = `${baseFlag}:${userId}`;

  // Create SHA256 hash of the combined string
  const hash = crypto
    .createHash('sha256')
    .update(combined)
    .digest('hex');

  // Use the hash as a deterministic seed
const seed = parseInt(hash.substring(0, 8), 16);

// Choose a deterministic random start position
const start = seed % (hash.length - 10 + 1);

// Take 10 characters from that position
const hashSlice = hash.substring(start, start + 10);

  // Check if base flag has Cytutor{...} format
// Special handling for hash challenge
if (baseFlag.startsWith("Cytutor{hash_")) {
  const words = [
    "alpha",
    "bravo",
    "charlie",
    "delta",
    "echo",
    "foxtrot",
    "golf",
    "hotel",
    "india",
  ];

  const seed = parseInt(hash.substring(0, 8), 16);
  const chosenWord = words[seed % words.length];

  return `Cytutor{hash_${chosenWord}_${hashSlice}}`;
}

// Dynamic flag for Modular Inverse challenge
if (baseFlag.startsWith("Cytutor{inverse:")) {

  const primes = [
    991, 997, 1009, 1013, 1019,
    1021, 1031, 1033, 1039, 1049,
    1051, 1061, 1063, 1069, 1087,
    1091, 1093, 1097, 1103, 1109
  ];

  // Same hash used everywhere
  const hash = crypto
    .createHash("sha256")
    .update(`${baseFlag}:${userId}`)
    .digest("hex");

  // Same p and g as in challenges.ts
  const p = primes[
    parseInt(hash.substring(0, 8), 16) % primes.length
  ];

  const g =
    (parseInt(hash.substring(8, 16), 16) % (p - 2)) + 2;
  const d = modInverse(g, p);

  // Extended Euclidean Algorithm
  function modInverse(a: number, m: number): number {
    let m0 = m;
    let x0 = 0;
    let x1 = 1;

    while (a > 1) {
      const q = Math.floor(a / m);

      [a, m] = [m, a % m];
      [x0, x1] = [x1 - q * x0, x0];
    }

    if (x1 < 0) {
      x1 += m0;
    }

    return x1;
  }

  return `Cytutor{inverse:${d}}`;
}

// Default for all other challenges
if (baseFlag.startsWith("Cytutor{") && baseFlag.endsWith("}")) {
  const inner = baseFlag.slice("Cytutor{".length, -1);
  return `Cytutor{${inner}_${hashSlice}}`;
}

  // If flag is not in CTF{} format just append hash
  return `${baseFlag}_${hashSlice}`;
}

/**
 * Verifies if submitted flag matches user's unique flag
 * @param submittedFlag - what user typed in
 * @param baseFlag      - original challenge flag from database
 * @param userId        - user's id
 * @returns true if correct, false if wrong
 */
export function verifyUserFlag(
  submittedFlag: string,
  baseFlag: string,
  userId: string
): boolean {
  const expectedFlag = generateUserFlag(baseFlag, userId);
  return submittedFlag === expectedFlag;
}

