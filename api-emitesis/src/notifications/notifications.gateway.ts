import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getWsCorsOrigin } from '../common/security/ws-cors.util';

@WebSocketGateway({
  cors: {
    origin: getWsCorsOrigin(),
    credentials: true,
  },
  namespace: 'notifications',
  transports: ['websocket', 'polling'],
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger('NotificationsGateway');

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    const authHeader = client.handshake.headers?.authorization;
    const bearerToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : undefined;
    const token = (client.handshake.auth?.token as string | undefined) || bearerToken;

    if (!token) {
      client.disconnect();
      return;
    }

    try {
      const payload = this.jwtService.verify<{ sub?: string; id?: string }>(token);
      const userId = payload.sub ?? payload.id;
      if (!userId) {
        client.disconnect();
        return;
      }
      client.join(userId);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  /**
   * Envía una notificación en tiempo real a un usuario específico.
   */
  sendNotificationToUser(userId: string, data: any) {
    this.server.to(userId).emit('newNotification', data);
  }

  /**
   * Envía un mensaje global a todos los conectados.
   */
  sendBroadcast(event: string, data: any) {
    this.server.emit(event, data);
  }
}
