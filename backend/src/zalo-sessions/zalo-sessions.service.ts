import {createCipheriv, createDecipheriv, createHash, randomBytes} from 'node:crypto';
import {Injectable, InternalServerErrorException} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {RestoreErrorDto} from './dto/restore-error.dto';
import {SaveZaloSessionDto} from './dto/save-zalo-session.dto';
import {ZaloSession} from './zalo-session.schema';

const ENCRYPTION_VERSION = 'v1';

@Injectable()
export class ZaloSessionsService {
  constructor(
    @InjectModel(ZaloSession.name)
    private readonly zaloSessionModel: Model<ZaloSession>,
    private readonly configService: ConfigService,
  ) {}

  async getStatus(userId: string) {
    const session = await this.zaloSessionModel
      .findOne({userId: new Types.ObjectId(userId)})
      .select('zaloAccountId zaloAccountName zaloAccountAvatar credentialUpdatedAt lastRestoredAt lastRestoreError')
      .lean()
      .exec();

    return {
      hasCredentials: Boolean(session),
      zaloAccountId: session?.zaloAccountId || '',
      zaloAccountName: session?.zaloAccountName || '',
      zaloAccountAvatar: session?.zaloAccountAvatar || '',
      credentialUpdatedAt: session?.credentialUpdatedAt,
      lastRestoredAt: session?.lastRestoredAt,
      lastRestoreError: session?.lastRestoreError || '',
    };
  }

  async getCredentials(userId: string) {
    const session = await this.zaloSessionModel
      .findOne({userId: new Types.ObjectId(userId)})
      .lean()
      .exec();
    if (!session) return {hasCredentials: false};

    return {
      hasCredentials: true,
      credentials: this.decrypt(session.encryptedCredentials),
      zaloAccountId: session.zaloAccountId || '',
      zaloAccountName: session.zaloAccountName || '',
      zaloAccountAvatar: session.zaloAccountAvatar || '',
      credentialUpdatedAt: session.credentialUpdatedAt,
    };
  }

  async save(userId: string, dto: SaveZaloSessionDto) {
    const now = new Date();
    const credentials = {
      cookie: dto.credentials.cookie,
      imei: dto.credentials.imei,
      language: dto.credentials.language || 'vi',
      userAgent: dto.credentials.userAgent,
    };

    await this.zaloSessionModel
      .findOneAndUpdate(
        {userId: new Types.ObjectId(userId)},
        {
          $set: {
            credentialUpdatedAt: now,
            encryptedCredentials: this.encrypt(credentials),
            lastRestoreError: '',
            zaloAccountAvatar: dto.zaloAccountAvatar || '',
            zaloAccountId: dto.zaloAccountId || 'default',
            zaloAccountName: dto.zaloAccountName || '',
          },
          $setOnInsert: {
            userId: new Types.ObjectId(userId),
          },
        },
        {new: true, upsert: true},
      )
      .lean()
      .exec();

    return this.getStatus(userId);
  }

  async markRestored(userId: string) {
    await this.zaloSessionModel
      .updateOne(
        {userId: new Types.ObjectId(userId)},
        {$set: {lastRestoredAt: new Date(), lastRestoreError: ''}},
      )
      .exec();
    return this.getStatus(userId);
  }

  async markRestoreError(userId: string, dto: RestoreErrorDto) {
    await this.zaloSessionModel
      .updateOne(
        {userId: new Types.ObjectId(userId)},
        {$set: {lastRestoreError: String(dto.error || '').slice(0, 500)}},
      )
      .exec();
    return this.getStatus(userId);
  }

  async remove(userId: string) {
    const result = await this.zaloSessionModel
      .deleteOne({userId: new Types.ObjectId(userId)})
      .exec();
    return {deletedCount: result.deletedCount || 0};
  }

  private getEncryptionKey() {
    const secret =
      this.configService.get<string>('ZALO_CREDENTIALS_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      this.configService.get<string>('ADMIN_SECRET');
    if (!secret) {
      throw new InternalServerErrorException('Missing ZALO_CREDENTIALS_SECRET or JWT_SECRET.');
    }
    return createHash('sha256').update(secret).digest();
  }

  private encrypt(value: unknown) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.getEncryptionKey(), iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(value), 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return [
      ENCRYPTION_VERSION,
      iv.toString('base64'),
      tag.toString('base64'),
      encrypted.toString('base64'),
    ].join(':');
  }

  private decrypt(payload: string) {
    const [version, iv, tag, encrypted] = payload.split(':');
    if (version !== ENCRYPTION_VERSION || !iv || !tag || !encrypted) {
      throw new InternalServerErrorException('Invalid encrypted Zalo credentials.');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.getEncryptionKey(),
      Buffer.from(iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encrypted, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8'));
  }
}
