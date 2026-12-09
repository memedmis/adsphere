import { Module, forwardRef } from '@nestjs/common';
import { OrganizationAccessService } from './organization-access.service';
import { OrganizationsModule } from '../organizations/organizations.module';

@Module({
  imports: [forwardRef(() => OrganizationsModule)],
  providers: [OrganizationAccessService],
  exports: [OrganizationAccessService],
})
export class CommonModule {}
