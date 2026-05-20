/**
 * `import type { ConfigService }` 로 바뀐 뒤 `@Inject(ConfigService)` 가 TS1361을 유발하기 쉬움.
 * 토큰은 `import * as NestConfig` 에서만 꺼낸 값으로 고정.
 */
import * as NestConfig from '@nestjs/config';

/** `@Inject(...)` 에 넘기는 런타임 클래스(토큰) */
export const CONFIG_SERVICE_TOKEN = NestConfig.ConfigService;

/** 생성자/프로퍼티에 붙일 인스턴스 타입 */
export type InjectedConfigService = InstanceType<typeof NestConfig.ConfigService>;
