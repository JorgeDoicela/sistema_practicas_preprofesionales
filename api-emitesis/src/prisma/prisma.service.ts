import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const DB_CONNECT_RETRIES = 5;
const DB_CONNECT_DELAY_MS = 3000;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    for (let attempt = 1; attempt <= DB_CONNECT_RETRIES; attempt++) {
      try {
        await this.$connect();
        return;
      } catch (err) {
        const isLast = attempt === DB_CONNECT_RETRIES;
        const message = err instanceof Error ? err.message : String(err);
        if (isLast) {
          throw err;
        }
        this.logger.warn(
          `No se pudo conectar a PostgreSQL (intento ${attempt}/${DB_CONNECT_RETRIES}): ${message}. Reintentando en ${DB_CONNECT_DELAY_MS / 1000}s...`,
        );
        await new Promise((resolve) => setTimeout(resolve, DB_CONNECT_DELAY_MS));
      }
    }
  }
}
