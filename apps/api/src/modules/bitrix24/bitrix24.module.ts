import { Module, forwardRef } from '@nestjs/common';
import { Bitrix24Controller } from './bitrix24.controller';
import { Bitrix24Service } from './bitrix24.service';
import { CommonModule } from '../common/common.module';
import { IdentityModule } from '../identity/identity.module';

@Module({
  imports: [CommonModule, forwardRef(() => IdentityModule)],
  controllers: [Bitrix24Controller],
  providers: [Bitrix24Service],
  exports: [Bitrix24Service],
})
export class Bitrix24Module {}
