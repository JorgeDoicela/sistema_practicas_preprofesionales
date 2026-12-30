import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { SystemLogsModule } from '../system-logs/system-logs.module';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatTask } from './chat.task';

@Module({
  imports: [
    PrismaModule,
    ConfigModule,
    SystemLogsModule,
  ],
  providers: [ChatService, ChatGateway, ChatTask],
  controllers: [ChatController],
  exports: [ChatService],
})
export class ChatModule {}
