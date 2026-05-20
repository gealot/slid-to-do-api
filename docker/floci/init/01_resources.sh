#!/usr/bin/env bash
set -euo pipefail

EP="http://localhost:4566"
REGION="${AWS_DEFAULT_REGION:-ap-northeast-2}"

echo "Floci 리소스 초기화..."

# S3
for BUCKET in silksteel-uploads silksteel-static; do
  curl -sf -X PUT "${EP}/${BUCKET}" \
    -H "Content-Type: application/xml" \
    -d "<CreateBucketConfiguration xmlns=\"http://s3.amazonaws.com/doc/2006-03-01/\"><LocationConstraint>${REGION}</LocationConstraint></CreateBucketConfiguration>" \
    > /dev/null 2>&1 || true
  echo "S3: ${BUCKET}"
done

# SQS Standard
curl -sf -X POST "${EP}/" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "Action=CreateQueue&QueueName=silksteel-email-queue&Attribute.1.Name=VisibilityTimeout&Attribute.1.Value=30&Version=2012-11-05" \
  > /dev/null 2>&1 || true
echo "SQS: silksteel-email-queue"

# SQS FIFO
curl -sf -X POST "${EP}/" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "Action=CreateQueue&QueueName=silksteel-notifications.fifo&Attribute.1.Name=FifoQueue&Attribute.1.Value=true&Attribute.2.Name=ContentBasedDeduplication&Attribute.2.Value=true&Version=2012-11-05" \
  > /dev/null 2>&1 || true
echo "SQS: silksteel-notifications.fifo"

# SNS
curl -sf -X POST "${EP}/" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "Action=CreateTopic&Name=silksteel-events&Version=2010-03-31" \
  > /dev/null 2>&1 || true
echo "SNS: silksteel-events"

echo "Floci 초기화 완료"
