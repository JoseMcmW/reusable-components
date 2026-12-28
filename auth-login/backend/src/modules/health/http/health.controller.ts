import { Controller, Get, Header, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { Public } from '../../../common/decorators/public.js';
import { zodResponse } from '../../../common/openapi/zod-openapi.js';
import { HealthService } from '../application/health.service.js';

const healthySchema = z.object({ status: z.literal('ok') });
const unhealthySchema = z.object({ status: z.literal('unavailable') });
type Health = z.infer<typeof healthySchema> | z.infer<typeof unhealthySchema>;

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @zodResponse(healthySchema)
  @zodResponse(unhealthySchema, { status: 503, description: 'The database does not answer' })
  async check(@Res({ passthrough: true }) response: Response): Promise<Health> {
    if (await this.health.isHealthy()) return { status: 'ok' };
    response.status(503);
    return { status: 'unavailable' };
  }
}
