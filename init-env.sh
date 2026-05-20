#!/bin/bash

# 파일 경로 정의
EXAMPLE_FILE=".env.example"
LOCAL_FILE=".env.local"

# .env.example 존재 확인
if [ ! -f "$EXAMPLE_FILE" ]; then
    echo "❌ 에러: $EXAMPLE_FILE 파일을 찾을 수 없습니다."
    exit 1
fi

echo "🚀 silksteel 프로젝트를 위한 .env.local 설정을 시작합니다..."

# 1. 기본 복사
cp "$EXAMPLE_FILE" "$LOCAL_FILE"

# 2. 무작위 값 생성
# AWS Access Key: AKIA + 16자리 대문자/숫자
NEW_AWS_ID="AKIA$(LC_ALL=C tr -dc 'A-Z0-9' < /dev/urandom | head -c 16)"
# AWS Secret: 40자리 Base64 스타일
NEW_AWS_SECRET=$(openssl rand -base64 30 | head -c 40 | tr -d '\n')
# DB Password: 32자리 무작위 문자열 (일부 특수문자 제외하여 URL 인코딩 이슈 방지)
NEW_DB_PASS=$(LC_ALL=C tr -dc 'a-zA-Z0-9_.-' < /dev/urandom | head -c 32)

# JWT Ed25519 키 쌍 생성 (node.js 필요)
if ! command -v node &> /dev/null; then
    echo "❌ 에러: node 명령어를 찾을 수 없습니다. Node.js 24+ 설치 후 재실행하세요."
    exit 1
fi

JWT_KEY_OUTPUT=$(node -e "
const { generateKeyPairSync } = require('node:crypto');
const { privateKey, publicKey } = generateKeyPairSync('ed25519', {
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding:  { type: 'spki',  format: 'pem' },
});
console.log(Buffer.from(privateKey).toString('base64'));
console.log(Buffer.from(publicKey).toString('base64'));
")
NEW_JWT_PRIVATE_KEY=$(echo "$JWT_KEY_OUTPUT" | head -1)
NEW_JWT_PUBLIC_KEY=$(echo "$JWT_KEY_OUTPUT" | tail -1)

# 3. .env.local 파일 치환 (macOS sed 호환)
# AWS 설정 치환
sed -i '' "s|AWS_ACCESS_KEY_ID=test|AWS_ACCESS_KEY_ID=$NEW_AWS_ID|" "$LOCAL_FILE"
sed -i '' "s|AWS_SECRET_ACCESS_KEY=test|AWS_SECRET_ACCESS_KEY=$NEW_AWS_SECRET|" "$LOCAL_FILE"

# Database URL 내 암호 부분 치환 (silksteel_secret -> 무작위 암호)
sed -i '' "s|silksteel_secret|$NEW_DB_PASS|g" "$LOCAL_FILE"

# JWT 키 치환 — 기존 값(예시 키 포함) 전체를 새 값으로 교체
sed -i '' "s|JWT_ACCESS_PRIVATE_KEY=.*|JWT_ACCESS_PRIVATE_KEY=$NEW_JWT_PRIVATE_KEY|" "$LOCAL_FILE"
sed -i '' "s|JWT_ACCESS_PUBLIC_KEY=.*|JWT_ACCESS_PUBLIC_KEY=$NEW_JWT_PUBLIC_KEY|" "$LOCAL_FILE"

echo "✅ .env.local 생성이 완료되었습니다!"
echo "----------------------------------------------------"
echo "Generated AWS_ACCESS_KEY_ID: $NEW_AWS_ID"
echo "Generated AWS_SECRET_ACCESS_KEY: ******** (직접 확인 필요)"
echo "Generated DB Password (DATABASE_URL + POSTGRES_PASSWORD): $NEW_DB_PASS"
echo "  POSTGRES_USER=silksteel"
echo "  POSTGRES_DB=silksteel_dev"
echo "  POSTGRES_PORT=5432"
echo "Generated JWT_ACCESS_PUBLIC_KEY: $NEW_JWT_PUBLIC_KEY"
echo "Generated JWT_ACCESS_PRIVATE_KEY: ******** (직접 확인 필요)"
echo "----------------------------------------------------"
echo "💡 실제 AWS 프로덕션 환경 사용 시에는 AWS_ENDPOINT_URL 줄을 삭제하세요."
echo "💡 Docker Compose 사용 시 .env.local → .env 심링크 또는 복사가 필요합니다:"
echo "   ln -sf .env.local .env"
