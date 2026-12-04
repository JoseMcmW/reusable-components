import { Controller, Get } from '@nestjs/common';
import { z } from 'zod';
import { zodResponse } from '../../../common/openapi/zod-openapi.js';

const healthSchema = z.object({ status: z.literal('ok') });

@Controller('health')
export class HealthController {
  @Get()
  @zodResponse(healthSchema)
  check(): z.infer<typeof healthSchema> {
    return { status: 'ok' };
  }
}
