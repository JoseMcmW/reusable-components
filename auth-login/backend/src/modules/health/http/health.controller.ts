import { Controller, Get } from '@nestjs/common';
import { z } from 'zod';
import { Public } from '../../../common/decorators/public.js';
import { zodResponse } from '../../../common/openapi/zod-openapi.js';

const healthSchema = z.object({ status: z.literal('ok') });

@Public()
@Controller('health')
export class HealthController {
  @Get()
  @zodResponse(healthSchema)
  check(): z.infer<typeof healthSchema> {
    return { status: 'ok' };
  }
}
