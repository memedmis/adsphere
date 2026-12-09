import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class EventIngestGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const secret = this.configService.get<string>('EVENTS_INGEST_SECRET');
    if (!secret || secret.startsWith('YOUR_')) {
      throw new UnauthorizedException(
        'EVENTS_INGEST_SECRET .env dosyasında ayarlanmamış. GTM/form webhook için secret tanımlayın.',
      );
    }
    const header = request.headers['x-adsphere-event-key'];
    const provided = Array.isArray(header) ? header[0] : header;
    if (!provided || provided !== secret) {
      throw new UnauthorizedException('Geçersiz event ingest anahtarı');
    }
    return true;
  }
}
