import { Injectable, Logger } from '@nestjs/common';
import { DatabaseProbe } from '../data/database.probe.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly database: DatabaseProbe) {}

  /** Whether the API can do its work: nothing here works without the database. */
  async isHealthy(): Promise<boolean> {
    const healthy = await this.database.isReachable();
    if (!healthy) this.logger.error('The database does not answer');
    return healthy;
  }
}
