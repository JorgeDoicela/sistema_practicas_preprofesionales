import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { resolve } from 'path';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AgreementsModule } from './agreements/agreements.module';
import { InternshipsModule } from './internships/internships.module';
import { DocumentsModule } from './documents/documents.module';
import { AttendanceModule } from './attendance/attendance.module';
import { CertificationModule } from './certification/certification.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { WebauthnModule } from './webauthn/webauthn.module';
import { AiModule } from './ai/ai.module';
import { DocumentTemplatesModule } from './document-templates/document-templates.module';
import { SettingsModule } from './settings/settings.module';
import { ReportsModule } from './reports/reports.module';
import { PrivacyModule } from './privacy/privacy.module';
import { SystemLogsModule } from './system-logs/system-logs.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { HealthModule } from './health/health.module';
import { EvaluationsModule } from './evaluations/evaluations.module';
import { ExportModule } from './export/export.module';
import { AutomationModule } from './automation/automation.module';
import { CoreModule } from './core/core.module';
import { ChatModule } from './chat/chat.module';
import { CareersModule } from './careers/careers.module';
import { AbsencesModule } from './absences/absences.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(process.cwd(), '..', '.env'), resolve(process.cwd(), '.env')],
    }),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1h' },
      }),
      inject: [ConfigService],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{
      name: 'global',
      ttl: 60000,
      limit: 100,
    }]),
    PrismaModule,
    AuthModule,
    UsersModule,
    AgreementsModule,
    InternshipsModule,
    DocumentsModule,
    AttendanceModule,
    CertificationModule,
    NotificationsModule,
    StorageModule,
    WebauthnModule,
    AiModule,
    SystemLogsModule,
    DocumentTemplatesModule,
    SettingsModule,
    ReportsModule,
    PrivacyModule,
    MaintenanceModule,
    AnnouncementsModule,
    AnalyticsModule,
    EvaluationsModule,
    MonitoringModule,
    HealthModule,
    ExportModule,
    CoreModule,
    AutomationModule,
    ChatModule,
    CareersModule,
    AbsencesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

