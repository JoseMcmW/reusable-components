import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Roles } from '../../../common/decorators/roles.js';
import { apiErrors } from '../../../common/openapi/api-docs.js';
import { zodResponse } from '../../../common/openapi/zod-openapi.js';

const pingSchema = z.object({ ok: z.literal(true) });

/** Example of an area reserved to a role. */
@ApiTags('admin')
@ApiCookieAuth()
@Roles('admin')
@Controller('admin')
export class AdminController {
  @Get('ping')
  @zodResponse(pingSchema)
  @apiErrors('UNAUTHENTICATED', 'FORBIDDEN')
  ping(): z.infer<typeof pingSchema> {
    return { ok: true };
  }
}
