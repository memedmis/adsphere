import { Module, forwardRef } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { OrganizationRepository } from './repositories/organization.repository';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [forwardRef(() => CommonModule)],
  controllers: [OrganizationsController],
  providers: [OrganizationsService, OrganizationRepository],
  exports: [OrganizationRepository],
})
export class OrganizationsModule {}
