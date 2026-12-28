import { Injectable, Logger } from '@nestjs/common';
import { errorLabel } from '../../../common/errors/error-label.js';
import { DatabaseProbe } from '../data/database.probe.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly database: DatabaseProbe) {}

  /** Whether the API can do its work: nothing here works without the database. */
  async isHealthy(): Promise<boolean> {
    try {
      await this.database.check();
      return true;
    } catch (error) {
      this.logger.error(`The database does not answer: ${errorLabel(error)}`);
      return false;
    }
  }
}
