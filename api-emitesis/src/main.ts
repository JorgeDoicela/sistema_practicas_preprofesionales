import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { SanitizationPipe } from './common/security/sanitization.pipe';
import helmet from 'helmet';

import { json, urlencoded } from 'express';
import * as express from 'express';
import { join } from 'path';
import * as fs from 'fs';

async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create(AppModule, {
    logger: isProduction ? ['error', 'warn'] : ['error', 'warn', 'log'],
  });

  // Habilitar lectura de cabeceras de proxy inverso (Nginx)
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: isProduction ? undefined : false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));

  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));

  // Proteger /uploads/ con verificación JWT (Authorization Bearer o cookie 'token')
  const jwtService = app.get(JwtService);
  app.use('/uploads', (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    let token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;

    if (!token && req.headers.cookie) {
      const cookieEntry = req.headers.cookie
        .split(';')
        .map((c) => c.trim())
        .find((c) => c.startsWith('token='));
      if (cookieEntry) {
        token = decodeURIComponent(cookieEntry.slice('token='.length));
      }
    }

    if (!token) {
      return res.status(401).json({ statusCode: 401, message: 'No autorizado' });
    }

    try {
      jwtService.verify(token);
      return next();
    } catch {
      return res.status(401).json({ statusCode: 401, message: 'Token inválido o expirado' });
    }
  });

  // Servir estáticos de subcarpetas específicas de uploads para evitar descarga pública de copias de seguridad
  const uploadsPath = join(process.cwd(), 'uploads');
  const staticDirs = ['documents', 'agreements', 'templates', 'photos', 'attendance', 'absences', 'certificates'];
  for (const dir of staticDirs) {
    const fullDir = join(uploadsPath, dir);
    if (!fs.existsSync(fullDir)) {
      fs.mkdirSync(fullDir, { recursive: true });
    }
    app.use(`/uploads/${dir}`, express.static(fullDir));
  }

  app.use((req: any, res: any, next: any) => {
    if (!isProduction) {
      console.log(`[Request] ${req.method} ${req.url} - Origin: ${req.headers.origin}`);
    }
    next();
  });

  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('EmiTesis API')
      .setDescription('Documentación interactiva del Sistema de Gestión de Prácticas Preprofesionales ISTPET')
      .setVersion('1.0')
      .addTag('Auth', 'Endpoints de autenticación y acceso')
      .addTag('System logs', 'Registro de actividad del sistema (solo administrador)')
      .addTag('Users', 'Gestión de usuarios del sistema')
      .addTag('Agreements', 'Gestión de convenios institucionales')
      .addTag('Internships', 'Gestión de solicitudes y procesos de prácticas')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const corsOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (corsOrigins.length > 0) {
    app.enableCors({
      origin: corsOrigins,
      credentials: true,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'x-2fa-code'],
    });
  } else {
    app.enableCors({
      origin: isProduction ? false : true,
      credentials: true,
    });
  }

  app.setGlobalPrefix('api');
  
  app.useGlobalPipes(
    new SanitizationPipe(),
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());
  app.enableShutdownHooks();

  const port = process.env.PORT ?? process.env.API_PORT ?? 5000;
  await app.listen(port, '0.0.0.0');
  console.log(`Backend running on: http://localhost:${port}`);
  console.log(`Frontend running on: ${process.env.WEBAUTHN_ORIGIN ?? 'http://localhost:3005'}`);
}

bootstrap().catch((err: Error) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});