import { redis } from "../config/redis.js";
import { logger } from "../utils/logger.js";

export const SOCKET_EVENT_CHANNEL = "fincrime:socket-events";

export const publishSocketEvent = async (
  event: string,
  rooms: string[],
  payload: unknown
) => {
  try {
    await redis.publish(
      SOCKET_EVENT_CHANNEL,
      JSON.stringify({
        event,
        rooms,
        payload,
      })
    );
  } catch (error) {
    logger.error("Socket event publishing failed", {
      event,
      error,
    });
  }
};