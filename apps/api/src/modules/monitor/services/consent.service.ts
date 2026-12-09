import { Injectable } from '@nestjs/common';
import type { PageAnalysis } from './tag-validation.service';

@Injectable()
export class ConsentService {
  evaluate(analysis: PageAnalysis): { passed: boolean; issueCode?: string } {
    if (!analysis.consentModeDetected) {
      return { passed: false, issueCode: 'CONSENT_MODE_OFF' };
    }
    return { passed: true };
  }
}
