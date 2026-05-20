// =============================================================================
// AWS / Floci 설정 팩토리
// =============================================================================
import { registerAs } from '@nestjs/config';

export interface AwsConfig {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpointUrl: string | undefined; // Floci: http://floci:4566, 프로덕션: undefined
  s3: {
    uploadsBucket: string;
    staticBucket: string;
    forcePathStyle: boolean; // Floci 필수
  };
  sqs: {
    emailQueueUrl: string | undefined;
    notificationsQueueUrl: string | undefined;
  };
}

export const awsConfig = registerAs(
  'aws',
  (): AwsConfig => ({
    region: process.env.AWS_REGION ?? 'ap-northeast-2',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? 'test',
    endpointUrl: process.env.AWS_ENDPOINT_URL,
    s3: {
      uploadsBucket: process.env.AWS_S3_UPLOADS_BUCKET ?? 'silksteel-uploads',
      staticBucket: process.env.AWS_S3_STATIC_BUCKET ?? 'silksteel-static',
      // endpointUrl이 있으면(=Floci/LocalStack) forcePathStyle 강제
      forcePathStyle: !!process.env.AWS_ENDPOINT_URL,
    },
    sqs: {
      emailQueueUrl: process.env.AWS_SQS_EMAIL_QUEUE_URL,
      notificationsQueueUrl: process.env.AWS_SQS_NOTIFICATIONS_QUEUE_URL,
    },
  }),
);
