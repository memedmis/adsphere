import 'tsconfig-paths/register';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import * as cookieParser from 'cookie-parser';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { MonitorTelegramBotService } from './modules/monitor/services/monitor-telegram-bot.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useWebSocketAdapter(new IoAdapter(app));
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  const port = configService.get<number>('API_PORT', 4000);
  const appUrl = configService.get<string>('APP_URL', 'http://localhost:3000');

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cookieParser());

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // In development mode, allow any local network origin (localhost, 192.168.x.x, 10.x.x.x, 172.x.x.x)
      if (configService.get<string>('NODE_ENV') !== 'production' || !origin) {
        callback(null, true);
        return;
      }
      if (origin === appUrl) {
        callback(null, true);
        return;
      }
      callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-AdSphere-Event-Key'],
  });

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalInterceptors(new TransformInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('AdSphere API')
    .setDescription('Enterprise advertising analytics platform REST API')
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
      'access-token',
    )
    .addServer('/api/v1')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port, '0.0.0.0');

  await app.get(MonitorTelegramBotService).start();

  console.log(`🚀 AdSphere API running on http://0.0.0.0:${port}/api/v1 (Local Network Accessible)`);
  console.log(`📚 Swagger docs at http://0.0.0.0:${port}/api/docs`);

  // Graceful shutdown: stop accepting new connections, let in-flight requests
  // (and the outbox dispatcher's current batch) finish, then close DB/Redis handles
  // via Nest's onModuleDestroy lifecycle (enabled by enableShutdownHooks() above).
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received — shutting down gracefully...`);
    try {
      await app.close();
      console.log('Shutdown complete.');
      process.exit(0);
    } catch (error) {
      console.error('Error during shutdown:', error);
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap();
