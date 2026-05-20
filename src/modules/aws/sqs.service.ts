// =============================================================================
// SqsService: 메시지 큐 발행/수신 추상화
// =============================================================================

import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SendMessageCommand,
  type SQSClient,
} from '@aws-sdk/client-sqs';
import { Inject, Injectable, Logger } from '@nestjs/common';

import { SQS_CLIENT } from './aws.token';

@Injectable()
export class SqsService {
  private readonly logger = new Logger(SqsService.name);

  constructor(@Inject(SQS_CLIENT) private readonly sqs: SQSClient) {}

  // 메시지 발행
  async sendMessage<T extends object>(params: {
    queueUrl: string;
    body: T;
    messageGroupId?: string; // FIFO 큐 전용
    deduplicationId?: string; // FIFO 큐 전용
  }): Promise<string | undefined> {
    const result = await this.sqs.send(
      new SendMessageCommand({
        QueueUrl: params.queueUrl,
        MessageBody: JSON.stringify(params.body),
        ...(params.messageGroupId ? { MessageGroupId: params.messageGroupId } : {}),
        ...(params.deduplicationId ? { MessageDeduplicationId: params.deduplicationId } : {}),
      }),
    );
    this.logger.debug(`SQS 메시지 발행: ${result.MessageId}`);
    return result.MessageId;
  }

  // 메시지 수신 (폴링)
  async receiveMessages(params: {
    queueUrl: string;
    maxMessages?: number;
    waitTimeSeconds?: number;
  }) {
    const result = await this.sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: params.queueUrl,
        MaxNumberOfMessages: params.maxMessages ?? 10,
        WaitTimeSeconds: params.waitTimeSeconds ?? 20, // Long polling
      }),
    );
    return result.Messages ?? [];
  }

  // 메시지 삭제 (처리 완료 후 호출)
  async deleteMessage(queueUrl: string, receiptHandle: string): Promise<void> {
    await this.sqs.send(
      new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: receiptHandle }),
    );
  }
}
