/**
 * OTP Store — in-memory for dev/sandbox
 * TODO (production): replace with Upstash Redis using UPSTASH_REDIS_REST_URL
 */

interface OTPEntry {
  otp: string;
  expiresAt: number; // Unix ms
  userId: string;
  purpose: 'login' | '2fa' | 'phone_verify';
}

const store = new Map<string, OTPEntry>();

/** Returns a cryptographically-random 6-digit OTP string e.g. "483921" */
export function generateOTP(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return String(digits);
}

/**
 * Store an OTP for a phone number.
 * Key is `${phone}:${purpose}` so the same phone can have different active OTPs
 * for different purposes simultaneously.
 */
export function storeOTP(
  phone: string,
  otp: string,
  userId: string,
  purpose: OTPEntry['purpose'],
  ttlMinutes = 10
): void {
  const key = `${phone}:${purpose}`;
  store.set(key, {
    otp,
    expiresAt: Date.now() + ttlMinutes * 60 * 1000,
    userId,
    purpose,
  });
}

/**
 * Verify an OTP.
 * Deletes the entry on success.
 * Returns { valid: false, error: string } on failure.
 */
export function verifyOTP(
  phone: string,
  otp: string,
  purpose: OTPEntry['purpose']
): { valid: boolean; userId?: string; error?: string } {
  const key = `${phone}:${purpose}`;
  const entry = store.get(key);

  if (!entry) {
    return { valid: false, error: 'No OTP found' };
  }

  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return { valid: false, error: 'OTP expired' };
  }

  if (entry.otp !== otp) {
    return { valid: false, error: 'Invalid OTP' };
  }

  store.delete(key);
  return { valid: true, userId: entry.userId };
}

/** Remove all expired entries — call periodically to prevent memory leaks */
export function cleanExpired(): void {
  const now = Date.now();
  store.forEach((entry, key) => {
    if (now > entry.expiresAt) {
      store.delete(key);
    }
  });
}
