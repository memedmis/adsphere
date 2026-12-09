import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/realtime' })
export class RealtimeGateway {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  emitToOrganization(organizationId: string, event: string, payload: unknown) {
    this.server.to(`org:${organizationId}`).emit(event, payload);
    this.logger.debug(`Emitted ${event} to org:${organizationId}`);
  }

  emitGlobal(event: string, payload: unknown) {
    this.server.emit(event, payload);
  }

  handleConnection(client: { join: (room: string) => void; handshake: { query: Record<string, string> } }) {
    const orgId = client.handshake.query.organizationId;
    if (orgId) client.join(`org:${orgId}`);
  }
}
