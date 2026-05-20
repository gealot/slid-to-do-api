// =============================================================================
// HealthController: 서비스 상태 확인
// GET /api/v1/health       → 기본 상태
// GET /api/v1/health/ready → DB + AWS 포함 상세 상태 (readiness probe)
// =============================================================================
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { HealthLivenessDto, HealthReadinessDto } from '@/common/swagger/health-response.schema';
import { nowIso } from '@/common/utils';
import { DrizzleService } from '@/database/drizzle.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly drizzle: DrizzleService) {}

  // Kubernetes liveness probe
  @Get()
  @ZodResponse({ status: HttpStatus.OK, description: 'Liveness', type: HealthLivenessDto })
  @ApiOperation({ summary: 'Liveness probe' })
  liveness() {
    return { status: 'ok' as const, timestamp: nowIso() };
  }

  // Kubernetes readiness probe (의존성 포함)
  @Get('ready')
  @ZodResponse({ status: HttpStatus.OK, description: 'Readiness', type: HealthReadinessDto })
  @ApiOperation({ summary: 'Readiness probe (DB 포함)' })
  async readiness() {
    const dbAlive = await this.drizzle.ping();
    return {
      status: dbAlive ? ('ok' as const) : ('degraded' as const),
      checks: { database: dbAlive ? ('up' as const) : ('down' as const) },
      timestamp: nowIso(),
    };
  }
}
