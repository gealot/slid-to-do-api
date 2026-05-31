// =============================================================================
// S3Service: 파일 업로드/다운로드 추상화
// Floci 로컬 ↔ AWS S3 프로덕션 동일 인터페이스
// =============================================================================

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Inject, Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

import {
  CONFIG_SERVICE_TOKEN,
  type InjectedConfigService,
} from '@/common/nest-config-inject-token';
import type { AwsConfig } from '@/config/aws.config';
import { S3_CLIENT } from './aws.token';

@Injectable()
export class S3Service {
  private readonly uploadsBucket: string;
  private readonly staticBucket: string;

  constructor(
    @InjectPinoLogger(S3Service.name)
    private readonly logger: PinoLogger,
    @Inject(S3_CLIENT) private readonly s3: S3Client,
    @Inject(CONFIG_SERVICE_TOKEN)
    configService: InjectedConfigService,
  ) {
    const awsConfig = configService.getOrThrow<AwsConfig>('aws');
    this.uploadsBucket = awsConfig.s3.uploadsBucket;
    this.staticBucket = awsConfig.s3.staticBucket;
  }

  // 파일 업로드
  async upload(params: {
    key: string;
    body: Buffer | Uint8Array;
    contentType: string;
    bucket?: string;
  }): Promise<string> {
    const bucket = params.bucket ?? this.uploadsBucket;
    await this.s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      }),
    );
    this.logger.debug({ bucket, key: params.key }, 'S3 upload completed');
    return `s3://${bucket}/${params.key}`;
  }

  // Pre-signed URL 생성 (클라이언트 직접 업로드)
  async getPresignedUploadUrl(params: {
    key: string;
    contentType: string;
    expiresIn?: number; // 초 단위, 기본 3600
    bucket?: string;
  }): Promise<string> {
    const bucket = params.bucket ?? this.uploadsBucket;
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      ContentType: params.contentType,
    });
    return getSignedUrl(this.s3, command, {
      expiresIn: params.expiresIn ?? 3600,
    });
  }

  // Pre-signed URL 생성 (다운로드)
  async getPresignedDownloadUrl(params: {
    key: string;
    expiresIn?: number;
    bucket?: string;
  }): Promise<string> {
    const bucket = params.bucket ?? this.uploadsBucket;
    const command = new GetObjectCommand({ Bucket: bucket, Key: params.key });
    return getSignedUrl(this.s3, command, {
      expiresIn: params.expiresIn ?? 3600,
    });
  }

  // 파일 삭제
  async delete(key: string, bucket?: string): Promise<void> {
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: bucket ?? this.uploadsBucket,
        Key: key,
      }),
    );
  }
}
