import { publishSocketEvent } from "./socket.publisher.js";

export const emitNotificationCreated = (
  recipientId: string,
  notification: object
) => {
  void publishSocketEvent(
    "notification:new",
    [`user:${recipientId}`],
    notification
  );
};