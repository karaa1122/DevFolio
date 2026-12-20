import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { JsonLogger } from './common/logger/json.logger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new JsonLogger(),
    // Webhook signatures cover the exact bytes that were sent.
    rawBody: true,
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port') ?? 3001;
  const env = configService.get<string>('app.env') ?? 'development';
  const frontendUrl = configService.get<string>('frontend.url') ?? 'http://localhost:3000';
  const isProd = env === 'production';

  // Crash immediately if required secrets are missing in production.
  // Dev fallbacks are intentionally weak; if they reach production the app
  // is completely insecure.
  if (isProd) {
    const required = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'DATABASE_URL', 'IP_HASH_SALT', 'ENCRYPTION_KEY'];
    const missing = required.filter((k) => !process.env[k]);
    if (missing.length) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
    // EncryptionService silently stores plaintext when the key is malformed.
    if (!/^[0-9a-f]{64}$/i.test(process.env.ENCRYPTION_KEY!)) {
      throw new Error('ENCRYPTION_KEY must be exactly 64 hex characters');
    }
  }

  // Exactly one proxy (Nginx) sits in front and sets X-Forwarded-For. Without
  // this every visitor shares the proxy's IP, and so one rate-limit bucket.
  app.set('trust proxy', 1);

  // Security
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'none'"],
          frameSrc: ["'none'"],
          upgradeInsecureRequests: isProd ? [] : null,
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Express defaults to 100 KB, which a long portfolio or resume can exceed.
  app.useBodyParser('json', { limit: '1mb' });

  // Cookie parsing (required for httpOnly token cookies)
  app.use(cookieParser());

  // Graceful shutdown — lets in-flight requests complete before the process exits.
  app.enableShutdownHooks();

  // CORS — localhost origins are only permitted outside production.
  app.enableCors({
    origin: isProd ? [frontendUrl] : [frontendUrl, /localhost:\d+/],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  });

  // Global prefix & versioning
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // Global pipes, filters, interceptors
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  // Swagger (non-production only)
  if (env !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('DevFolio API')
      .setDescription('Portfolio builder platform API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(port);
  console.log(`DevFolio API running on http://localhost:${port}/api/v1`);
  if (env !== 'production') {
    console.log(`Swagger docs: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
