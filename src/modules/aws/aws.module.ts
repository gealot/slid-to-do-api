// =============================================================================
// AwsModule: AWS SDK v3 클라이언트 전역 프로바이더
// AWS_ENDPOINT_URL 환경변수로 Floci 자동 라우팅 (코드 변경 없음)
// =============================================================================

import { S3Client } from '@aws-sdk/client-s3';
import { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { SNSClient } from '@aws-sdk/client-sns';
import { SQSClient } from '@aws-sdk/client-sqs';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AwsConfig } from '@/config/aws.config';
import { S3_CLIENT, SECRETS_CLIENT, SNS_CLIENT, SQS_CLIENT } from './aws.token';
import { S3Service } from './s3.service';
import { SqsService } from './sqs.service';

function getAwsConfig(configService: ConfigService): AwsConfig {
  return configService.getOrThrow<AwsConfig>('aws');
}

// AWS SDK 클라이언트 공통 설정 팩토리
function makeClientConfig(awsConfig: AwsConfig) {
  return {
    region: awsConfig.region,
    credentials: {
      accessKeyId: awsConfig.accessKeyId,
      secretAccessKey: awsConfig.secretAccessKey,
    },
    // AWS_ENDPOINT_URL이 설정된 경우에만 endpoint 주입 (Floci/LocalStack)
    ...(awsConfig.endpointUrl ? { endpoint: awsConfig.endpointUrl } : {}),
  };
}

@Global()
@Module({
  providers: [
    // ── S3 ────────────────────────────────────────────────────────────────
    {
      provide: S3_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const awsConfig = getAwsConfig(configService);
        return new S3Client({
          ...makeClientConfig(awsConfig),
          forcePathStyle: awsConfig.s3.forcePathStyle, // Floci 필수
        });
      },
    },
    // ── SQS ───────────────────────────────────────────────────────────────
    {
      provide: SQS_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const awsConfig = getAwsConfig(configService);
        return new SQSClient(makeClientConfig(awsConfig));
      },
    },
    // ── SNS ───────────────────────────────────────────────────────────────
    {
      provide: SNS_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const awsConfig = getAwsConfig(configService);
        return new SNSClient(makeClientConfig(awsConfig));
      },
    },
    // ── Secrets Manager ───────────────────────────────────────────────────
    {
      provide: SECRETS_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const awsConfig = getAwsConfig(configService);
        return new SecretsManagerClient(makeClientConfig(awsConfig));
      },
    },
    S3Service,
    SqsService,
  ],
  exports: [S3_CLIENT, SQS_CLIENT, SNS_CLIENT, SECRETS_CLIENT, S3Service, SqsService],
})
export class AwsModule {}
