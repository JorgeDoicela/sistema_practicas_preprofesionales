# Especificación de WebSockets y Tiempo Real (Socket.io)

El backend (`api-emitesis`) expone dos gateways Socket.io independientes en los namespaces `/chat` y `/notifications`, proxificados en producción por Nginx en la ruta `/socket.io/`. Ambos utilizan transportes `['websocket', 'polling']` y comparten la política CORS definida en [ws-cors.util.ts](../../api-emitesis/src/common/security/ws-cors.util.ts) (`CORS_ORIGINS` cuando está definido; en su defecto `false` en producción y `true` en desarrollo).

---

## 1. Gateway de Chat (`/chat`)

Implementado en [chat.gateway.ts](../../api-emitesis/src/chat/chat.gateway.ts).

### 1.1 Autenticación, Presencia y Conexión

- **Handshake:** Extrae el JWT desde `client.handshake.query.token` o `client.handshake.auth.token`. Si el token está ausente o falla `jwtService.verify(token)`, el socket es desconectado inmediatamente.
- **Salas automáticas al conectar:**
  1. Une el socket a su sala personal `user:{userId}`.
  2. Registra el `socket.id` en el mapa en memoria `onlineUsers: Map<userId, Set<socketId>>` (soportando múltiples pestañas simultáneas).
  3. Emite broadcast global `userStatusChange` (`{ userId, online: true }`).
  4. Re-une automáticamente al socket a todas las `ChatRoom` existentes del usuario.
- **Desconexión:** Remueve el `socket.id` del `Set` del usuario; únicamente cuando no quedan pestañas activas (`sockets.size === 0`) elimina la entrada y emite `userStatusChange` (`{ userId, online: false }`).

### 1.2 Eventos Cliente -> Servidor (`@SubscribeMessage`)

| Evento | Payload de Entrada | Validaciones en Servidor | Respuesta / Efectos Emitidos |
| :--- | :--- | :--- | :--- |
| `getOnlineUsers` | — | Ninguna adicional | Retorna `{ onlineUserIds: string[] }`. |
| `joinRoom` | `{ targetUserId: string }` | Verifica existencia del destinatario y consulta `chatService.canRolesCommunicate(userRole, target.role)`. Si está denegado lanza `WsException`. | Obtiene o crea la sala 1:1 (`getOrCreateDirectRoom`), une al emisor y a todos los sockets activos del destinatario en `user:{targetId}`, y retorna `{ roomId, history }`. |
| `sendMessage` | `{ roomId: string, content: string }` | Rechaza contenido vacío, valida membresía en `ChatRoomMember` y vuelve a verificar que el permiso de rol siga activo (previene envío tras revocación). | Persiste en `ChatMessage`, registra auditoría LOPDP en `SystemLog` (`WS /chat#sendMessage`), emite `stopTyping` y `newMessage` a la sala `roomId`, y retorna el mensaje creado. |
| `markRead` | `{ roomId: string }` | Usuario autenticado | Actualiza `readAt` en mensajes recibidos de la sala y emite `messagesRead` (`{ roomId, byUserId }`) a los demás miembros. Retorna `{ ok: true }`. |
| `typing` | `{ roomId: string }` | Usuario autenticado | Emite `typing` (`{ userId, roomId }`) a los demás miembros de `roomId`. |
| `stopTyping` | `{ roomId: string }` | Usuario autenticado | Emite `stopTyping` (`{ userId, roomId }`) a los demás miembros de `roomId`. |

### 1.3 Eventos Servidor -> Cliente

| Evento | Destino | Payload |
| :--- | :--- | :--- |
| `userStatusChange` | Todos en `/chat` | `{ userId: string, online: boolean }` |
| `newMessage` | Sala `roomId` | Objeto `ChatMessage` persistido |
| `messagesRead` | Otros sockets en `roomId` | `{ roomId: string, byUserId: string }` |
| `typing` | Otros sockets en `roomId` | `{ userId: string, roomId: string }` |
| `stopTyping` | Otros sockets en `roomId` (en `stopTyping`); toda la sala `roomId` (tras `sendMessage`) | `{ userId: string, roomId: string }` |

### 1.4 Flujo de Mensajería 1:1

```mermaid
sequenceDiagram
    participant U1 as Cliente Emisor
    participant GW as ChatGateway (/chat)
    participant CS as ChatService / Prisma
    participant U2 as Cliente Receptor

    U1->>GW: Conexion (auth.token JWT)
    GW->>GW: Verifica JWT, une a user:U1 y salas existentes
    U1->>GW: emit("joinRoom", { targetUserId: U2 })
    GW->>CS: canRolesCommunicate(role1, role2)
    GW->>CS: getOrCreateDirectRoom(U1, U2)
    GW->>GW: Une U1 y sockets de user:U2 a roomId
    GW-->>U1: { roomId, history }
    U1->>GW: emit("sendMessage", { roomId, content })
    GW->>CS: Valida membresia y permiso vigente -> INSERT ChatMessage
    GW->>CS: SystemLog (RF-LOPDP Art. 37)
    GW-->>U1: emit("newMessage", message)
    GW-->>U2: emit("newMessage", message)
```

---

## 2. Gateway de Notificaciones (`/notifications`)

Implementado en [notifications.gateway.ts](../../api-emitesis/src/notifications/notifications.gateway.ts).

### 2.1 Autenticación y Salas

- **Handshake:** Acepta el JWT desde `client.handshake.auth.token` o desde la cabecera `Authorization: Bearer <token>`. Desconecta el socket ante ausencia o invalidez del token.
- **Sala personal:** Une al cliente a la sala cuyo nombre es directamente su `userId` (`payload.sub ?? payload.id`).

### 2.2 Métodos de Emisión desde Servicios Backend

| Método | Destino | Evento Emitido | Uso Principal |
| :--- | :--- | :--- | :--- |
| `sendNotificationToUser(userId, data)` | Sala `userId` | `newNotification` | Invocado por `NotificationsService.createInApp` tras persistir una `InAppNotification` (revisiones de documentos, evaluaciones, alertas CRON). |
| `sendBroadcast(event, data)` | Todos en `/notifications` | `<event>` dinámico | Difusión de eventos globales a clientes conectados. |

---

## 3. Consideraciones de Escalabilidad

> [!WARNING]
> El mapa `onlineUsers` en `ChatGateway` y las salas Socket.io residen en memoria del proceso único de Node.js. Esta topología es consistente con el despliegue actual de un único contenedor `emitesis-api-prod`. Si en el futuro se escalara horizontalmente a múltiples réplicas de `api`, será necesario incorporar un adaptador distribuido (como `@socket.io/redis-adapter`) y externalizar el estado de presencia.

---

## 4. Navegación Relacionada

- [API de Comunicación, IA y Sistema](./05-api-comunicacion-ia-y-sistema.md)
- [Servicios, Estado y Tiempo Real (Frontend)](../05-frontend-web/02-servicios-estado-y-tiempo-real.md)
- [Despliegue con Docker, Nginx y CI/CD](../06-devops-operaciones-y-calidad/03-despliegue-docker-nginx-y-cicd.md)
