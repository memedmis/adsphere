import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';

const MIN_ENCRYPTION_KEY_LENGTH = 32;
/** Sample keys that once shipped in example env files; they are public, so never accept them. */
const KNOWN_SAMPLE_KEYS = new Set(['0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef']);

/** Throws a clear startup error when ENCRYPTION_KEY is missing, too short or a published sample. */
export function assertUsableEncryptionKey(key: string | undefined): string {
  const value = key?.trim() ?? '';
  if (value.length < MIN_ENCRYPTION_KEY_LENGTH) {
    throw new Error(
      `ENCRYPTION_KEY must be at least ${MIN_ENCRYPTION_KEY_LENGTH} characters. Generate one with: openssl rand -hex 32`,
    );
  }
  if (KNOWN_SAMPLE_KEYS.has(value.toLowerCase())) {
    throw new Error('ENCRYPTION_KEY is a published sample value. Generate your own with: openssl rand -hex 32');
  }
  return value;
}

@Injectable()
export class EncryptionService implements OnModuleInit {
  private key!: Buffer;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const encryptionKey = assertUsableEncryptionKey(this.configService.get<string>('ENCRYPTION_KEY'));
    this.key = scryptSync(encryptionKey, 'adsphere-salt', 32);
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(ciphertext: string): string {
    const [ivHex, authTagHex, encryptedHex] = ciphertext.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }
}
