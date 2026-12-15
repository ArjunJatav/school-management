import crypto from 'crypto';
import type { EncryptedEnvelope } from '../src/shared/types.ts';

const MASTER_SALT = 'scholavault-institutional-master-kdf-v1';

export class CryptoVault {
  private readonly masterKey: Buffer;
  private readonly sessionSecret: Buffer;
  public readonly keySource: 'environment_secret' | 'runtime_ephemeral';

  constructor() {
    const envVaultKey = (process.env.VAULT_ENCRYPTION_KEY || '').trim();
    if (envVaultKey.length >= 16) {
      this.masterKey = crypto.scryptSync(envVaultKey, MASTER_SALT, 32);
      this.keySource = 'environment_secret';
    } else {
      this.masterKey = crypto.randomBytes(32);
      this.keySource = 'runtime_ephemeral';
    }

    const envSessionSecret = (process.env.SESSION_SIGNING_SECRET || '').trim();
    if (envSessionSecret.length >= 16) {
      this.sessionSecret = crypto.createHash('sha256').update(envSessionSecret).digest();
    } else {
      this.sessionSecret = crypto.randomBytes(32);
    }
  }

  public deriveDataKey(version: number): Buffer {
    const safeVersion = Math.max(1, Math.floor(version));
    const derived = crypto.hkdfSync(
      'sha256',
      this.masterKey,
      Buffer.from(`scholavault-salt-v${safeVersion}`, 'utf8'),
      Buffer.from(`scholavault-aes256gcm-dek-v${safeVersion}`, 'utf8'),
      32
    );
    return Buffer.from(derived);
  }

  public getKeyFingerprint(version: number): string {
    const dek = this.deriveDataKey(version);
    const digest = crypto.createHash('sha256').update(dek).digest('hex');
    return `SHA256:${digest.slice(0, 8)}:${digest.slice(8, 16)}:${digest.slice(16, 24)}`.toUpperCase();
  }

  public encryptJson<T>(data: T, keyVersion: number): EncryptedEnvelope {
    const dek = this.deriveDataKey(keyVersion);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    const aad = Buffer.from(`scholavault:v${keyVersion}`, 'utf8');
    cipher.setAAD(aad);

    const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      alg: 'AES-256-GCM',
      keyVersion,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
    };
  }

  public decryptJson<T>(envelope: EncryptedEnvelope): T {
    if (!envelope || envelope.alg !== 'AES-256-GCM') {
      throw new Error('Unsupported or malformed encrypted envelope');
    }
    const dek = this.deriveDataKey(envelope.keyVersion);
    const iv = Buffer.from(envelope.iv, 'base64');
    const authTag = Buffer.from(envelope.authTag, 'base64');
    const ciphertext = Buffer.from(envelope.ciphertext, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
    decipher.setAAD(Buffer.from(`scholavault:v${envelope.keyVersion}`, 'utf8'));
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  }

  public hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
  }

  public verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      return false;
    }
    const [, salt, originalHex] = parts;
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const originalBuf = Buffer.from(originalHex, 'hex');
    if (derivedBuf.length !== originalBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(derivedBuf, originalBuf);
  }

  public verifyEnvPasscode(candidate: string): boolean {
    const configured = (process.env.SUPER_ADMIN_PASSCODE || '').trim();
    if (!configured) return false;
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(configured).digest();
    return crypto.timingSafeEqual(a, b);
  }

  public hasEnvPasscode(): boolean {
    return (process.env.SUPER_ADMIN_PASSCODE || '').trim().length > 0;
  }

  public signToken(payload: { sid: string; uid: string; exp: number }): string {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  public verifyToken(token: string): { sid: string; uid: string; exp: number } | null {
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const encoded = token.slice(0, dotIdx);
    const providedSig = token.slice(dotIdx + 1);

    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encoded)
      .digest('base64url');

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
        sid?: unknown;
        uid?: unknown;
        exp?: unknown;
      };
      if (
        typeof parsed.sid !== 'string' ||
        typeof parsed.uid !== 'string' ||
        typeof parsed.exp !== 'number'
      ) {
        return null;
      }
      if (Date.now() > parsed.exp) {
        return null;
      }
      return { sid: parsed.sid, uid: parsed.uid, exp: parsed.exp };
    } catch {
      return null;
    }
  }

  public computeSha256(content: string | Buffer): string {
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  public formatCipherPreview(envelope: EncryptedEnvelope): string {
    const raw = envelope.ciphertext;
    if (raw.length <= 24) return `aes256gcm:v${envelope.keyVersion}:${raw}`;
    return `aes256gcm:v${envelope.keyVersion}:${raw.slice(0, 12)}...${raw.slice(-8)}`;
  }
}
