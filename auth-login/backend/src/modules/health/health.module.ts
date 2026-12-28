import { Module } from '@nestjs/common';
import { HealthService } from './application/health.service.js';
import { DatabaseProbe } from './data/database.probe.js';
import { HealthController } from './http/health.controller.js';

@Module({ controllers: [HealthController], providers: [DatabaseProbe, HealthService] })
export class HealthModule {}
