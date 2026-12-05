import { Global, Module } from '@nestjs/common';
import { BackgroundTasks } from './background/background-tasks.js';
import { CookiesService } from './cookies/cookies.service.js';
import { CsrfService } from './csrf/csrf.service.js';

@Global()
@Module({
  providers: [CookiesService, CsrfService, BackgroundTasks],
  exports: [CookiesService, CsrfService, BackgroundTasks],
})
export class SecurityModule {}
