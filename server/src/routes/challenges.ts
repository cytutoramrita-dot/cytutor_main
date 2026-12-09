import { awardCommunityScore } from '../services/communityService.js';
import { Router } from 'express';
import { query } from '../db/index.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { challengeManager } from '../orchestrator/challengeManager.js';
import { generateUserFlag, verifyUserFlag } from '../services/flagService.js';
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import crypto from "crypto";
import * as openpgp from "openpgp";
import argon2 from "argon2";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const router = Router();

const skatingOptions = [
  {
    file: "Skating/image.png",
    flag: "Cytutor{Pampeloponnisiako_Stadium}",
  },
  {
    file: "Skating/panathenaic_stadium.png",
    flag: "Cytutor{Panathenaic_Stadium}",
  },
  {
    file: "Skating/oaka_stadium.png",
    flag: "Cytutor{OAKA_Stadium}",
  },
  {
    file: "Skating/karaiskakis_stadium.png",
    flag: "Cytutor{Karaiskakis_Stadium}",
  },
  {
    file: "Skating/toumba_stadium.png",
    flag: "Cytutor{Toumba_Stadium}",
  },
];

function getSkatingOption(userId: string) {
  const hash = crypto
    .createHash("sha256")
    .update(`Skating:${userId}`)
    .digest("hex");

  const index =
    parseInt(hash.substring(0, 8), 16) % skatingOptions.length;

  return skatingOptions[index];
}

const beautifulDateOptions = [
  {
    file: "Beautiful_Date/date.jpeg",
    flag: "Cytutor{Marvel_Stadium}",
  },
  {
    file: "Beautiful_Date/mcg.jpeg",
    flag: "Cytutor{Melbourne_Cricket_Ground}",
  },
  {
    file: "Beautiful_Date/optus_stadium.jpeg",
    flag: "Cytutor{Optus_Stadium}",
  },
  {
    file: "Beautiful_Date/adelaide_oval.jpeg",
    flag: "Cytutor{Adelaide_Oval}",
  },
  {
    file: "Beautiful_Date/accor_stadium.jpeg",
    flag: "Cytutor{Accor_Stadium}",
  },
];


const historicSiteOptions = [
  {
    file: "Historic_Divine/historic_divine.jpeg",
    flag: "Cytutor{choub_poul_temple}",
  },
  {
    file: "Historic_Divine/angkor_wat.jpeg",
    flag: "Cytutor{angkor_wat}",
  },
  {
    file: "Historic_Divine/konark_sun_temple.jpeg",
    flag: "Cytutor{konark_sun_temple}",
  },
  {
    file: "Historic_Divine/brihadeeswara_temple.jpeg",
    flag: "Cytutor{brihadeeswara_temple}",
  },
  {
    file: "Historic_Divine/meenakshi_amman_temple.jpeg",
    flag: "Cytutor{meenakshi_amman_temple}",
  },
];

function getHistoricSiteOption(userId: string) {
  const hash = crypto
    .createHash("sha256")
    .update(`Historic_Site:${userId}`)
    .digest("hex");

  const index =
    parseInt(hash.substring(0, 8), 16) %
    historicSiteOptions.length;

  return historicSiteOptions[index];
}


function getBeautifulDateOption(userId: string) {
  const hash = crypto
    .createHash("sha256")
    .update(`beautifulDate:${userId}`)
    .digest("hex");

  const index = parseInt(hash.substring(0, 8), 16)
    % beautifulDateOptions.length;

  return beautifulDateOptions[index];
}

// ─── GET /:id/file  –  download challenge file ─────────────────────────────



router.get('/:id/file', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const result = await query(
      'SELECT * FROM challenges WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    const challenge = result.rows[0];

    if (id === "Skating") {
  const option = getSkatingOption(req.userId!);

  const imagePath = path.resolve(
    process.cwd(),
    "challenge-files",
    option.file
  );

  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({
      error: `Assigned image is missing: ${option.file}`,
    });
  }

  res.setHeader("Content-Type", "image/png");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${path.basename(imagePath)}"`
  );

  return res.sendFile(imagePath);
}

    
if (id === "Historic_Site") {
  const option = getHistoricSiteOption(req.userId!);

  const imagePath = path.resolve(
    process.cwd(),
    "challenge-files",
    option.file
  );

  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({
      error: `Assigned image is missing: ${option.file}`,
    });
  }

  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${path.basename(imagePath)}"`
  );

  return res.sendFile(imagePath);
}

// ─────────────────────────────────────────────
// Layers_of_trust — dynamic EML
// ─────────────────────────────────────────────

if (id === "layers of trust" && challenge.flag) {

  const logoPath = path.resolve(
    process.cwd(),
    "challenge-files",
    "Layers_of_trust",
    "logo.png"
  );

  if (!fs.existsSync(logoPath)) {
    return res.status(404).json({
      error: "Layers_of_trust logo not found"
    });
  }

  const logoBase64 = fs
    .readFileSync(logoPath)
    .toString("base64");

  const dynamicEmail =
    await generateLayersOfTrustEmail(
      challenge.flag,
      req.userId!,
      logoBase64
    );

  res.setHeader(
    "Content-Type",
    "message/rfc822"
  );

  res.setHeader(
    "Content-Disposition",
    'attachment; filename="mysterious_mail.eml"'
  );

  return res.send(dynamicEmail);
}

async function generateLayersOfTrustEmail(
  baseFlag: string,
  userId: string,
  logoBase64: string
): Promise<string> {

  // --------------------------------------------------
  // 1. Generate deterministic user-specific values
  // --------------------------------------------------

  const hash = crypto
    .createHash("sha256")
    .update(`Layers_of_trust:${userId}`)
    .digest("hex");

  const token = hash.substring(0, 8);

  // Different subject for each user
  const innerSubject = `Confidential Notes ${token}`;

  // Deterministic timestamp
  const baseTimestamp = 1763623800; // 20 Nov 2025 13:00:00 UTC

  const offset =
    parseInt(hash.substring(8, 16), 16) % 3600;

  const innerTimestamp = baseTimestamp + offset;

  const innerDate = new Date(innerTimestamp * 1000);

  // Format as email date in +0530
  const innerDateString =
    innerDate
      .toLocaleString("en-GB", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      })
      .replace(",", "") + " +0530";


  // --------------------------------------------------
  // 2. Generate this user's dynamic flag
  // --------------------------------------------------

  const userFlag = generateUserFlag(
    baseFlag,
    userId
  );


  // --------------------------------------------------
  // 3. Build the base secret
  // --------------------------------------------------

  const baseSecret =
    `admin@example.com|` +
    `${innerSubject.toLowerCase().replace(/\s+/g, "")}|` +
    `${innerTimestamp}`;


  // --------------------------------------------------
  // 4. Argon2id parameters
  //    These match the logo metadata
  // --------------------------------------------------

  const salt = Buffer.from(
    "7f3c8a21b4d9e012f3a5c9de7e12ab77",
    "hex"
  );

  const hardenedKey = await argon2.hash(
    baseSecret,
    {
      type: argon2.argon2id,
      timeCost: 3,
      memoryCost: 65536,
      parallelism: 1,
      hashLength: 32,
      salt,
      raw: true
    }
  );


  // --------------------------------------------------
  // 5. SHA-256 → first 16 hex characters
  // --------------------------------------------------

  const passphrase = crypto
    .createHash("sha256")
    .update(hardenedKey)
    .digest("hex")
    .substring(0, 16);


  // --------------------------------------------------
  // 6. Encrypt the user's flag using symmetric PGP
  // --------------------------------------------------

  const message = await openpgp.createMessage({
    text: userFlag
  });

  const encrypted = await openpgp.encrypt({
    message,
    passwords: [passphrase],
    format: "armored"
  });


  // --------------------------------------------------
  // 7. Build nested email
  // --------------------------------------------------

  const innerEmail = [
    `From: "A L1ce" <alice314@example.com>`,
    `To: "Admin" <admin@example.com>`,
    `Subject: ${innerSubject}`,
    `Date: ${innerDateString}`,
    `Message-ID: <inner-${token}@example.com>`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset=UTF-8`,
    ``,
    `As agreed, the message itself defines the key.`,
    ``,
    `base_secret = outer_from_addr + "|" +
inner_subject_processed + "|" +
inner_unix_timestamp`,
    ``,
    `The base secret must be hardened using the memory-hard`,
    `function and the parameters stored in the company logo.`,
    ``,
    `After hardening, derive the final passphrase as:`,
    ``,
    `passphrase = first 16 hex characters (lowercase)`,
    `of SHA-256(hardened_key_bytes)`,
    ``,
    `-----BEGIN PGP MESSAGE-----`,
    ``,
    encrypted,
    ``,
    `-----END PGP MESSAGE-----`
  ].join("\r\n");


  // --------------------------------------------------
  // 8. Outer email
  // --------------------------------------------------

  const outerEmail = [
    `From: "Admin" <admin@example.com>`,
    `To: "Bob" <bob@example.org>`,
    `Subject: Fwd: internal memo`,
    `Date: Thu, 20 Nov 2025 13:37:42 +0530`,
    `Message-ID: <outer-${token}@example.com>`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="BOUNDARY1"`,
    ``,

    `--BOUNDARY1`,
    `Content-Type: text/plain; charset=UTF-8`,
    ``,

    `Hey Bob,`,
    ``,
    `Forwarding the memo from Alice.`,
    ``,
    `As usual, the real key comes from the message itself.`,
    `We mix fields from the wrapper and what's wrapped.`,
    ``,
    `Remember the recipe:`,
    `- the sender of the outer envelope`,
    `- the subject of the inner note`,
    `- and the moment the inner note was sealed`,
    `  in UNIX seconds, UTC.`,
    ``,
    `But that is only the base secret.`,
    `You still need to harden it using our standard`,
    `memory-hard function and the parameters encoded in the logo.`,
    ``,

    `--BOUNDARY1`,
    `Content-Type: image/png; name="logo.png"`,
    `Content-Transfer-Encoding: base64`,
    `Content-Disposition: inline; filename="logo.png"`,
    ``,

    logoBase64,

    ``,
    `--BOUNDARY1`,
    `Content-Type: message/rfc822`,
    ``,

    innerEmail,

    ``,
    `--BOUNDARY1--`
  ].join("\r\n");

  return outerEmail;
}



function randomBigInt(bits: number): bigint {
  const bytes = Math.ceil(bits / 8);
  const buffer = crypto.randomBytes(bytes);

  // Set highest bit so we actually get the requested bit length
  buffer[0] |= 0x80;

  // Make it odd
  buffer[buffer.length - 1] |= 0x01;

  return BigInt("0x" + buffer.toString("hex"));
}

function isProbablePrime(n: bigint, rounds = 40): boolean {
  if (n < 2n) return false;

  const smallPrimes = [
    2n, 3n, 5n, 7n, 11n, 13n, 17n,
    19n, 23n, 29n, 31n, 37n
  ];

  for (const p of smallPrimes) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }

  // n - 1 = d * 2^s
  let d = n - 1n;
  let s = 0;

  while (d % 2n === 0n) {
    d /= 2n;
    s++;
  }

  for (let i = 0; i < rounds; i++) {
    const a = randomBigIntBelow(n - 3n) + 2n;

    let x = modPow(a, d, n);

    if (x === 1n || x === n - 1n) {
      continue;
    }

    let probablyPrime = false;

    for (let r = 1; r < s; r++) {
      x = (x * x) % n;

      if (x === n - 1n) {
        probablyPrime = true;
        break;
      }
    }

    if (!probablyPrime) {
      return false;
    }
  }

  return true;
}

function randomBigIntBelow(max: bigint): bigint {
  const bits = max.toString(2).length;
  const bytes = Math.ceil(bits / 8);

  while (true) {
    const buffer = crypto.randomBytes(bytes);
    const value = BigInt("0x" + buffer.toString("hex"));

    if (value <= max) {
      return value;
    }
  }
}

function modPow(
  base: bigint,
  exponent: bigint,
  modulus: bigint
): bigint {
  let result = 1n;
  base %= modulus;

  while (exponent > 0n) {
    if (exponent & 1n) {
      result = (result * base) % modulus;
    }

    base = (base * base) % modulus;
    exponent >>= 1n;
  }

  return result;
}

function generatePrime(bits: number): bigint {
  while (true) {
    const candidate = randomBigInt(bits);

    if (isProbablePrime(candidate)) {
      return candidate;
    }
  }
}

function generateKnapsackInstance(
  userFlag: string,
  userId: string
) {
  const flagBytes = Buffer.from(userFlag, "utf8");

  // One bit for every flag byte
  const bits: number[] = [];

  for (const byte of flagBytes) {
    const binary = byte.toString(2).padStart(8, "0");

    for (const bit of binary) {
      bits.push(Number(bit));
    }
  }

  // IMPORTANT:
  // Dynamic user flags are longer than 24 characters,
  // so n must be based on the actual flag length.
  const sequence: bigint[] = [];

  let total = 0n;

  for (let i = 0; i < bits.length; i++) {
    const hash = crypto
      .createHash("sha256")
      .update(`knapsack:${userId}:${i}`)
      .digest("hex");

    const extra =
      (BigInt(parseInt(hash.substring(0, 8), 16)) % 100n) + 1n;

    // This guarantees:
    // sequence[i] > sum(sequence[0..i-1])
    const value = total + extra;

    sequence.push(value);
    total += value;
  }

  let ciphertext = 0n;

  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === 1) {
      ciphertext += sequence[i];
    }
  }

  return {
    sequence,
    ciphertext,
  };
}

if (id === "beautifulDate") {
  const option = getBeautifulDateOption(req.userId!);

  const imagePath = path.resolve(
    process.cwd(),
    "challenge-files",
    option.file
  );

  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({
      error: `Assigned image is missing: ${option.file}`,
    });
  }

  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${path.basename(imagePath)}"`
  );

  return res.sendFile(imagePath);
}

// Dynamic Knapsack challenge.txt
if (id === "c13") {
  const requestedFile = (req.query.file as string) ?? "";

  if (requestedFile === "challenge.txt" && challenge.flag) {

    // Generate this user's actual flag FIRST
    const userFlag = generateUserFlag(
      challenge.flag,
      req.userId!
    );

    // Generate the knapsack using that user's flag
    const { sequence, ciphertext } = generateKnapsackInstance(
      userFlag,
      req.userId!
    );

    // EXACTLY two lines
    const dynamicTxt =
      `${sequence.join(",")}\n${ciphertext}\n`;

    return res.type("text/plain").send(dynamicTxt);
  }
}
    // ── BabyRSA — generate dynamic Python file ─────────────────────────
if (id === 'BabyRSA' && challenge.flag) {
  const userFlag = generateUserFlag(
    challenge.flag,
    req.userId!
  );

  // Convert the FULL dynamic flag to an integer
  const m = BigInt(
    '0x' + Buffer.from(userFlag, 'utf8').toString('hex')
  );

  // Generate a sufficiently large modulus.
  // 2048 bits is enough for a normal ~60-byte flag.
  const p = generatePrime(1024);
  const q = generatePrime(1024);
  const n = p * q;

  const e = 3;

  // Intentionally vulnerable BabyRSA:
  // m^3 is smaller than n, so cube-root recovers m.
  const ciphertext = m * m * m;

  if (ciphertext >= n) {
    throw new Error(
      'BabyRSA: m^3 >= n. Generate a larger modulus.'
    );
  }

  const pythonContent = `n = ${n}
e = ${e}
ciphertext = ${ciphertext}

print(f"{n = }")
print(f"{e = }")
print(f"{ciphertext = }")
`;

  res.setHeader('Content-Type', 'text/x-python');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="challenge.py"'
  );

  return res.send(pythonContent);
}

// ── AES ECB — generate dynamic enc.txt ─────────────────────────
// ── AES ECB — serve files dynamically or statically ─────────────────
if (id === 'c7') {
  const requestedFile = (req.query.file as string) ?? '';

  // Dynamic enc.txt — unique per user
  if (requestedFile === 'enc.txt' && challenge.flag) {
    const userFlag = generateUserFlag(challenge.flag, req.userId!);

    const passphrases = [
      'password', 'Password', 'p@ssw0rd',
      'secret123', 'Secret123', 'secret',
      'letmein', 'letm3in', 'crypto',
      'Crypto', 'crYpT0', 'challenge',
      'Challenge', 'ch@ll3ng3',
    ];

    const hash = crypto
      .createHash('sha256')
      .update(`${challenge.flag}:${req.userId!}`)
      .digest('hex');

    const index = parseInt(hash.substring(0, 8), 16) % passphrases.length;
    const passphrase = passphrases[index];

    const key = crypto.createHash('md5').update(passphrase).digest();
    const cipher = crypto.createCipheriv('aes-128-ecb', key, null);
    cipher.setAutoPadding(true);

    const encrypted = Buffer.concat([
      cipher.update(Buffer.from(userFlag, 'utf8')),
      cipher.final(),
    ]);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="enc.txt"');
    return res.send(encrypted);
  }

  // Static phrase_list.txt — same for everyone
  if (requestedFile === 'phrase_list.txt') {
    const staticPath = path.resolve(process.cwd(), 'challenge-files', 'AES', 'phrase_list.txt');
    if (fs.existsSync(staticPath)) {
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', 'attachment; filename="phrase_list.txt"');
      return res.sendFile(staticPath);
    }
    return res.status(404).json({ error: 'phrase_list.txt not found' });
  }

  // No file specified — return error
  return res.status(400).json({ error: 'Please specify file=enc.txt or file=phrase_list.txt' });
}

// ── DeathNote — generate dynamic output.txt ─────────────────────
if (id === 'Death_note' && challenge.flag) {
  const userFlag = generateUserFlag(
    challenge.flag,
    req.userId!
  );

  // Generate a fresh 2048-bit RSA key
  const { generateKeyPairSync } = crypto;

  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicExponent: 0x10001,
  });

  const jwk = privateKey.export({
    format: 'jwk',
  });

  const n = BigInt(
    '0x' +
      Buffer.from(jwk.n!, 'base64url').toString('hex')
  );

  const p = BigInt(
    '0x' +
      Buffer.from(jwk.p!, 'base64url').toString('hex')
  );

  const q = BigInt(
    '0x' +
      Buffer.from(jwk.q!, 'base64url').toString('hex')
  );

  const e = 65537n;

  // Convert dynamic flag to integer
  const m = BigInt(
    '0x' +
      Buffer.from(userFlag, 'utf8').toString('hex')
  );

  // RSA encryption
  const cipher = modPow(m, e, n);

  // Convert ciphertext to Python bytes representation
  const cipherHex = cipher
    .toString(16)
    .padStart(512, '0');

  const cipherBuffer = Buffer.from(cipherHex, 'hex');

  let cipherPython = "b'";

  for (const byte of cipherBuffer) {
    if (
      byte >= 32 &&
      byte <= 126 &&
      byte !== 39 &&
      byte !== 92
    ) {
      cipherPython += String.fromCharCode(byte);
    } else if (byte === 39) {
      cipherPython += "\\'";
    } else if (byte === 92) {
      cipherPython += "\\\\";
    } else {
      cipherPython +=
        '\\x' + byte.toString(16).padStart(2, '0');
    }
  }

  cipherPython += "'";

  // DeathNote values
  const k0 =
    BigInt(
      '0x' +
        crypto.randomBytes(4).toString('hex')
    ) % (1n << 26n) +
    (1n << 26n);

  const t = BigInt(
    crypto.randomInt(-1000, 1001)
  );

  const note =
    p * p +
    q * q -
    p -
    q +
    k0 * n +
    t;

  const noteBitLength =
    note.toString(2).length;

  const hiddenBitsCount = 22;

  const mask =
    (1n << BigInt(
      noteBitLength - hiddenBitsCount
    )) - 1n;

  const noteLeak = note & mask;

  const outputContent = `n = ${n}
e = ${e}
cipher = ${cipherPython}
note_leak = ${noteLeak}
note_bit_length = ${noteBitLength}
hidden_bits_count = ${hiddenBitsCount}`;

  res.setHeader(
    'Content-Type',
    'text/plain; charset=utf-8'
  );

  res.setHeader(
    'Content-Disposition',
    'attachment; filename="output.txt"'
  );

  return res.send(outputContent);
}
    // ── All other challenges — serve static file ────────────────────────
    const fileAttachments = challenge.file_attachments;
    if (!fileAttachments || fileAttachments.length === 0) {
      return res.status(404).json({ error: 'No file attached' });
    }
let filePath = fileAttachments[0];

if (id === 'Death_note') {
  const requestedFile = (req.query.file as string) ?? '';

  // Dynamic output.txt — already handled above
  if (requestedFile === 'output.txt') {
    // already returned above in the Death_note dynamic block
  }

  // Static deathnote.py — same for everyone
  if (requestedFile === 'deathnote.py') {
    filePath = fileAttachments[0]; // deathnote.py is first
  } else {
    filePath = fileAttachments[0]; // default to first file
  }
}

const fileName = filePath.split('/').pop() ?? 'download';
    const ext = (fileName.split('.').pop() ?? '').toLowerCase();

    const mimeTypes: Record<string, string> = {
      jpg:  'image/jpeg',
      jpeg: 'image/jpeg',
      png:  'image/png',
      gif:  'image/gif',
      pdf:  'application/pdf',
      zip:  'application/zip',
      txt:  'text/plain',
      pcap: 'application/vnd.tcpdump.pcap',
      py:   'text/x-python',
      js:   'application/javascript',
      eml:  'message/rfc822',
      pem:  'application/x-pem-file',
      sig:  'application/octet-stream',
    };

    const contentType = mimeTypes[ext] ?? 'application/octet-stream';

const normalizedFilePath = filePath
  .replace(/\\/g, '/')
  .replace(/^\/?challenge-files\//, '');

const possiblePaths = [
  // If DB stores: Signed_Not_Signed/public.pem
  path.resolve(process.cwd(), 'challenge-files', normalizedFilePath),

  // If DB stores: challenge-files/Signed_Not_Signed/public.pem
  path.resolve(process.cwd(), normalizedFilePath),

  // If DB stores: server/challenge-files/Signed_Not_Signed/public.pem
  path.resolve(process.cwd(), '..', normalizedFilePath),

  // Fallback using only folder + filename
  path.resolve(
    process.cwd(),
    'challenge-files',
    path.basename(path.dirname(normalizedFilePath)),
    fileName
  ),

  path.resolve(
    process.cwd(),
    '..',
    'server',
    'challenge-files',
    path.basename(path.dirname(normalizedFilePath)),
    fileName
  ),
];

    const existingPath = possiblePaths.find(p => {
      try { return fs.existsSync(p); } catch { return false; }
    });

    if (!existingPath) {
      console.error('File not found in paths:', possiblePaths);
      return res.status(404).json({ error: 'File not found on server' });
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.sendFile(existingPath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed to send file' });
      }
    });

  } catch (error) {
    console.error('File download error:', error);
    res.status(500).json({ error: 'Failed to download file' });
  }
});

// ─── GET /  –  list all challenges ────────────────────────────────────────

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await query(
      `SELECT c.id, c.title, c.category, c.difficulty, c.points, c.description,
        c.challenge_type, c.hints, c.file_attachments,
        COALESCE(uc.status, 'available') as status,
        uc.instance_port, uc.container_id
      FROM challenges c
      LEFT JOIN user_challenges uc ON c.id = uc.challenge_id AND uc.user_id = $1
      ORDER BY c.difficulty, c.category`,
      [req.userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Get challenges error:', error);
    res.status(500).json({ error: 'Failed to fetch challenges' });
  }
});

// ─── GET /:id  –  get one challenge with user-specific flag ───────────────

router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT c.*,
        COALESCE(uc.status, 'available') as status,
        uc.instance_port, uc.container_id, uc.last_started_at
      FROM challenges c
      LEFT JOIN user_challenges uc ON c.id = uc.challenge_id AND uc.user_id = $1
      WHERE c.id = $2`,
      [req.userId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    const challenge = result.rows[0];

    // Generate unique flag for this user
    if (challenge.flag) {
      const userFlag = generateUserFlag(challenge.flag, req.userId!);

      function encodeDNA(text: string): string {
        const dnaMap: Record<string, string> = {
          "00": "A",
          "01": "C",
          "10": "G",
          "11": "T",
        };
        return text
          .split("")
          .map((char) => {
            const binary = char.charCodeAt(0).toString(2).padStart(8, "0");
            return binary
              .match(/.{2}/g)!
              .map(bits => dnaMap[bits])
              .join("");
          })
          .join(" ");
      }
      
      // Base64 challenge
      if (challenge.id === "crypto-basics") {
        const originalEncoded = Buffer.from(challenge.flag).toString("base64");
        const encodedUserFlag = Buffer.from(userFlag).toString("base64");
        challenge.description = challenge.description.replace(
          originalEncoded,
          encodedUserFlag
        );
      }

      // DNA encoding challenge
      if (challenge.id === "SecretStrand") {
        const originalDNA = encodeDNA(challenge.flag).replace(/ /g, "");
        const userDNA = encodeDNA(userFlag).replace(/ /g, "");
        challenge.description = challenge.description.replace(
          originalDNA,
          userDNA
        );
      }

  if (challenge.id === "c2") {
  const asciiCodes = [...userFlag]
    .map(char => char.charCodeAt(0))
    .join(",");

  challenge.description = challenge.description.replace(
    /\[[\d,\s]+\]/,
    `[${asciiCodes}]`
  );
}

      // SHA256 hash challenge
      if (challenge.id === "c14") {
        const originalHash = crypto
          .createHash("sha256")
          .update("flag:" + challenge.flag)
          .digest("hex");

        const userHash = crypto
          .createHash("sha256")
          .update("flag:" + userFlag)
          .digest("hex");

        challenge.description = challenge.description.replace(
          originalHash.replace(/ /g, ""),
          userHash.replace(/ /g, "")
        );

        const suffix = userFlag.substring(
          userFlag.lastIndexOf("_") + 1,
          userFlag.length - 1
        );

        challenge.description = challenge.description.replace(
          "The FLAG matches `Cytutor{hash_<word>}` for some word in this list:",
          `The FLAG matches \`Cytutor{hash_<word>_<suffix>} = Cytutor{hash_<word>_${suffix}}\` for some word in this list:`
        );
      }

      // JWT challenge
      if (challenge.id === "c5") {
        function group4(text: string): string {
          return text.match(/.{1,4}/g)!.join(" ");
        }

        const userPayload = JSON.stringify({
          flag: userFlag,
        });

        const userJWT = group4(
          Buffer.from(userPayload).toString("base64url")
        );

        challenge.description = challenge.description.replace(
          "eyJmbGFnIjoiQ3l0dXRvcntqd3RfY29udGVudHNfY2FuX2Vhc2lseV92aWV3ZWR9In0",
          userJWT
        );
      }

  if (challenge.id === "c1") {
  const shift =
    (parseInt(
      crypto
        .createHash("sha256")
        .update(`${challenge.flag}:${req.userId}`)
        .digest("hex")
        .substring(0, 8),
      16
    ) % 25) + 1;

  let encrypted = "";

  for (const char of userFlag) {
    if (char >= "a" && char <= "z") {
      encrypted += String.fromCharCode(
        ((char.charCodeAt(0) - 97 + shift) % 26) + 97
      );
    } else if (char >= "A" && char <= "Z") {
      encrypted += String.fromCharCode(
        ((char.charCodeAt(0) - 65 + shift) % 26) + 65
      );
    } else {
      encrypted += char;
    }
  }

  challenge.description = challenge.description.replace(
    /svaq gur synt:.*?(?=<br>|$)/i,
    `svaq gur synt: ${encrypted}`
  );
}

function isPrime(n: number): boolean {
  if (n < 2) return false;

  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }

  return true;
}

if (challenge.id === "c3-1") {
  const hash = crypto
    .createHash("sha256")
    .update(`${challenge.flag}:${req.userId}`)
    .digest("hex");

  // Generate a deterministic prime for this user
  let p =
    28001 +
    (parseInt(hash.substring(0, 8), 16) % 1000);

  while (!isPrime(p)) {
    p++;
  }

  // Factor p - 1
  const factors: number[] = [];
  let n = p - 1;

  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) {
      factors.push(i);

      while (n % i === 0) {
        n /= i;
      }
    }
  }

  if (n > 1) {
    factors.push(n);
  }

  // Modular exponentiation
  const modPow = (
    base: number,
    exponent: number,
    modulus: number
  ): number => {
    let result = 1;
    base %= modulus;

    while (exponent > 0) {
      if (exponent % 2 === 1) {
        result = (result * base) % modulus;
      }

      base = (base * base) % modulus;
      exponent = Math.floor(exponent / 2);
    }

    return result;
  };

  // Find smallest primitive root
  let g = 2;

  while (g < p) {
    let valid = true;

    for (const q of factors) {
      if (modPow(g, (p - 1) / q, p) === 1) {
        valid = false;
        break;
      }
    }

    if (valid) {
      break;
    }

    g++;
  }

  // Show user's p
  challenge.description = challenge.description.replace(
    /p\s*=\s*\d+/g,
    `p = ${p}`
  );

  // User-specific flag
  challenge.flag = `Cytutor{generator:${g}}`;
}

function modPowBigInt(
  base: bigint,
  exponent: bigint,
  modulus: bigint
): bigint {
  let result = 1n;
  base %= modulus;

  while (exponent > 0n) {
    if (exponent & 1n) {
      result = (result * base) % modulus;
    }

    base = (base * base) % modulus;
    exponent >>= 1n;
  }

  return result;
}

if (challenge.id === "c6") {
  const p = BigInt(
    "152933908726088000025981821717328900253841375038873501148415965946834656401640031351528841350980891403699057384028031438869081577476655254545307973436745130347696405243778481262922512227444915738801835842194123487258255790292004204412236314558718035967575479232723997430178018130995420315759809636522091902529"
  );

  const q = BigInt(
    "173403581892981708663967289381727914513043623656015065332774927693090954681172215632003125824638611519248812013286298011144213434368768979531792528759533473573346156338400142951284462417074992959330154930806611253683603690442142765076944118447174491399811297223146324861971722035746276165056022562961558299229"
  );

  const e = 65537n;

  const message = BigInt(
    "0x" + Buffer.from(userFlag, "utf8").toString("hex")
  );

  const n = p * q;

  const ct = modPowBigInt(message, e, n);

  const ctString = ct.toString().replace(
    /\B(?=(\d{4})+(?!\d))/g,
    " "
  );

  challenge.description = challenge.description.replace(
    /ct:[\s\S]*?(?=\n|$)/,
    `ct:${ctString}`
  );
}

if (challenge.id === "c6-2") {

  const userFlag = generateUserFlag(
    challenge.flag,
    req.userId!
  );

  const p = 1000000007n;
  const q = 1000000009n;

  const n = p * q;
  const e = 65537n;

  const chunks = [
    userFlag.slice(0, 8),
    userFlag.slice(8, 16),
    userFlag.slice(16, 24),
    userFlag.slice(24)
  ];

  const ct = chunks.map((chunk) => {

    const hex = Buffer
      .from(chunk, "utf8")
      .toString("hex");

    const m = BigInt("0x" + hex);

    if (m >= n) {
      throw new Error(`RSA chunk too large: ${chunk}`);
    }

    return modPowBigInt(m, e, n).toString();
  });

  challenge.description = `
The message was split into 4 small chunks and each chunk encrypted with RSA.

e: ${e}
n: ${n}

ct = [${ct.join(", ")}]

Hint 1:
Factor the small modulus n (try FactorDB), compute d,
then decrypt each chunk and concatenate.

Flag format:
Cytutor{...}
`;
}

if (challenge.id === "c10") {

  const p = 104729;
  const threshold = 3;

  // Create a deterministic value from the user's ID
  const seed = crypto
    .createHash("sha256")
    .update(`shamir:${req.userId}`)
    .digest("hex");

  // Generate a unique secret for each user
  const secret =
    parseInt(seed.substring(0, 8), 16) % p;

  // Generate deterministic polynomial coefficients
  const a1 =
    (parseInt(seed.substring(8, 16), 16) % (p - 1)) + 1;

  const a2 =
    (parseInt(seed.substring(16, 24), 16) % (p - 1)) + 1;

  // Generate 5 Shamir shares
  const shares = [];

  for (let x = 1; x <= 5; x++) {

    const y =
      (
        secret +
        a1 * x +
        a2 * x * x
      ) % p;

    shares.push(
      `Share ${x}: (${x}, ${y})`
    );
  }

  challenge.description = `
A secret has been split into multiple pieces using Shamir's Secret Sharing.

Threshold = ${threshold}, prime modulus p = ${p}.

Shares intercepted:

${shares.join("\n")}

Use any 3 shares to reconstruct the secret.

The reconstructed secret is a verification value derived from your unique challenge instance.

Submit the generated challenge flag in Cytutor{...} format.
`;
}

if (challenge.id === "c6-1") {

  const n = BigInt(
    "17832697294201997154036617011957221780954165482288666773904510458098283881743910060438108775052144170769164876758249100567442926826366952851643073820832317493086415304740069439166953466125367940677570548218324219386987869433677168670642103353927101790341856159406926994785020050276564014860180970395749578442970075496442876475883003906961049702649859496118324912885388643435496490714787250248674106609008480469275474003204569939827440755088185674752545044815620967637493017436192224578973531435587836271487041360849521252487391460570821542133100188344560058362465543815400123049022070509265654833863216558318819906675"
  );

  const e = 3n;

  // Convert user-specific flag to integer
  const m = BigInt(
    "0x" + Buffer.from(userFlag, "utf8").toString("hex")
  );

  // Ensure low-exponent condition remains valid
  if (m ** e >= n) {
    throw new Error("Plaintext is too large for e=3 challenge");
  }

  // RSA encryption
  const ct = m ** e;

  // Format ciphertext in groups of 4 digits
  const ctString = ct
    .toString()
    .replace(/\B(?=(\d{4})+(?!\d))/g, " ");

  challenge.description = challenge.description.replace(
    /ct:[\s\S]*?(?=\n|$)/,
    `ct:${ctString}`
  );
}


      // Diffie-Hellman challenge
      if (challenge.id === "c3") {
        const primes = [
          991, 997, 1009, 1013, 1019,
          1021, 1031, 1033, 1039, 1049,
          1051, 1061, 1063, 1069, 1087,
          1091, 1093, 1097, 1103, 1109
        ];

        const hash = crypto
          .createHash("sha256")
          .update(`${challenge.flag}:${req.userId}`)
          .digest("hex");

        const p = primes[
          parseInt(hash.substring(0, 8), 16) % primes.length
        ];

        const g =
          (parseInt(hash.substring(8, 16), 16) % (p - 2)) + 2;

        challenge.description = challenge.description
          .replace("p = 991", `p = ${p}`)
          .replace("g = 209", `g = ${g}`)
          .replace("(209 × d)", `(${g} × d)`)
          .replace("mod 991", `mod ${p}`);
      }

      // Never send base flag to frontend
      delete challenge.flag;
    }

    res.json(challenge);
  } catch (error) {
    console.error('Get challenge error:', error);
    res.status(500).json({ error: 'Failed to fetch challenge' });
  }
});

// ─── POST /:id/start  –  start challenge instance ─────────────────────────

router.post('/:id/start', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const result = await challengeManager.startChallenge(req.userId!, id);

    if (!result) {
      return res.status(500).json({ error: 'Failed to start challenge' });
    }

    res.json(result);
  } catch (error) {
    console.error('Start challenge error:', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

// ─── POST /:id/stop  –  stop challenge instance ───────────────────────────

router.post('/:id/stop', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const success = await challengeManager.stopChallenge(req.userId!, id);

    res.json({ success });
  } catch (error) {
    console.error('Stop challenge error:', error);
    res.status(500).json({ error: 'Failed to stop challenge' });
  }
});

// ─── POST /:id/reset  –  reset challenge instance ─────────────────────────

router.post('/:id/reset', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const result = await challengeManager.resetChallenge(req.userId!, id);

    if (!result) {
      return res.status(500).json({ error: 'Failed to reset challenge' });
    }

    res.json(result);
  } catch (error) {
    console.error('Reset challenge error:', error);
    res.status(500).json({ error: 'Failed to reset challenge' });
  }
});

// ─── GET /:id/status  –  get challenge instance status ────────────────────

router.get('/:id/status', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const status = await challengeManager.getChallengeStatus(req.userId!, id);

    res.json(status);
  } catch (error) {
    console.error('Get challenge status error:', error);
    res.status(500).json({ error: 'Failed to get challenge status' });
  }
});

// ─── POST /:id/submit  –  submit flag ─────────────────────────────────────

router.post('/:id/submit', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { flag } = req.body;

    const challengeResult = await query(
      'SELECT * FROM challenges WHERE id = $1',
      [id]
    );

    if (challengeResult.rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    const challenge = challengeResult.rows[0];

    // Verify submitted flag against user's unique flag
 let isCorrect: boolean;

 if (id === "Skating") {
  const option = getSkatingOption(req.userId!);
  isCorrect = flag?.trim() === option.flag;

}

 else if (id === "Historic_Site") {
  const option = getHistoricSiteOption(req.userId!);
  isCorrect = flag?.trim() === option.flag;}

else if (id === "beautifulDate") {
  const option = getBeautifulDateOption(req.userId!);
  isCorrect = flag?.trim() === option.flag;

} else if (id === 'c10') {

  const p = 104729;

  // Use the EXACT same seed as the C10 GET logic
  const seed = crypto
    .createHash('sha256')
    .update(`shamir:${req.userId}`)
    .digest('hex');

  // Generate the EXACT same secret
  const secret =
    parseInt(seed.substring(0, 8), 16) % p;

  // The flag reconstructed from Shamir
  const expectedFlag = `Cytutor{${secret}}`;

  isCorrect = flag === expectedFlag;

} else {

  isCorrect = verifyUserFlag(
    flag,
    challenge.flag,
    req.userId!
  );

}

if (!isCorrect) {
  return res.status(400).json({ error: 'Incorrect flag' });
}

    const existingProgress = await query(
      'SELECT status FROM user_challenges WHERE user_id = $1 AND challenge_id = $2',
      [req.userId, id]
    );

    if (existingProgress.rows.length > 0 && existingProgress.rows[0].status === 'completed') {
      return res.status(400).json({ error: 'Challenge already completed' });
    }

    await query(
      `INSERT INTO user_challenges (user_id, challenge_id, status, completed_at)
       VALUES ($1, $2, 'completed', CURRENT_TIMESTAMP)
       ON CONFLICT (user_id, challenge_id)
       DO UPDATE SET status = 'completed', completed_at = CURRENT_TIMESTAMP`,
      [req.userId, id]
    );

    await query(
      `UPDATE user_stats SET
        challenges_solved = challenges_solved + 1,
        total_points = total_points + $1,
        xp = xp + $2,
        level = FLOOR((xp + $2) / 1000) + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $3`,
      [challenge.points, challenge.points, req.userId]
    );

    // Award community score
    await awardCommunityScore(req.userId!, challenge.points);

    // Recalculate global rank based on total_points
    await query(
      `UPDATE user_stats SET
        global_rank = (
          SELECT COUNT(*) + 1
          FROM user_stats
          WHERE total_points > (
            SELECT total_points FROM user_stats WHERE user_id = $1
          )
        )
      WHERE user_id = $1`,
      [req.userId]
    );

    res.json({ success: true, points: challenge.points });
  } catch (error) {
    console.error('Submit challenge error:', error);
    res.status(500).json({ error: 'Failed to submit challenge' });
  }
});

export default router;
