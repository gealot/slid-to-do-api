// =============================================================================
// 인증(JWT) 설정 팩토리
// =============================================================================
import { registerAs } from '@nestjs/config';

export interface AuthConfig {
  /** access token 서명용 Ed25519 개인키 (PEM). JWT_ACCESS_PRIVATE_KEY base64 디코딩 결과. */
  accessTokenPrivateKeyPem: string;
  /** access token 검증용 Ed25519 공개키 (PEM). JWT_ACCESS_PUBLIC_KEY base64 디코딩 결과. */
  accessTokenPublicKeyPem: string;
  /** access token 만료 (jose `setExpirationTime` 형식, 예: '15m') */
  accessTokenTtl: string;
  /** refresh token 만료 (초). sessions.expires_at 계산에 사용 */
  refreshTokenTtlSec: number;
}

export const authConfig = registerAs('auth', (): AuthConfig => {
  // env validation이 선행 실행되므로 값이 항상 존재한다.
  // base64 → PEM 변환: 환경변수 파일에서 개행 없는 단일 행으로 안전하게 저장.
  const privateKeyB64 = process.env.JWT_ACCESS_PRIVATE_KEY ?? '';
  const publicKeyB64 = process.env.JWT_ACCESS_PUBLIC_KEY ?? '';

  return {
    accessTokenPrivateKeyPem: Buffer.from(privateKeyB64, 'base64').toString(),
    accessTokenPublicKeyPem: Buffer.from(publicKeyB64, 'base64').toString(),
    accessTokenTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTokenTtlSec: Number(process.env.JWT_REFRESH_TTL_SEC) || 1_209_600,
  };
});
