import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import jwt from "jsonwebtoken";
import { Redis } from "ioredis";

import { env } from "../config/env.js";
import { allowedOrigins } from "../config/cors.js";
import { redis } from "../config/redis.js";
import User from "../modules/users/User.model.js";
import { logger } from "../utils/logger.js";
import { SOCKET_EVENT_CHANNEL } from "./socket.publisher.js";

let io: Server | null = null;

let adapterPublisher: Redis | null = null;
let adapterSubscriber: Redis | null = null;
let eventSubscriber: Redis | null = null;

export const initializeSocketServer = async (
  httpServer: HttpServer
) => {
  if (io) return io;

  adapterPublisher = redis.duplicate();
  adapterSubscriber = redis.duplicate();
  eventSubscriber = redis.duplicate();

  try {
    await Promise.all([
      adapterPublisher.ping(),
      adapterSubscriber.ping(),
      eventSubscriber.ping(),
    ]);

    const socketServer = new Server(httpServer, {
      cors: {
        origin: allowedOrigins,
        credentials: true,
      },
    });

    socketServer.adapter(
      createAdapter(adapterPublisher, adapterSubscriber)
    );

    socketServer.use(async (socket, next) => {
      try {
        const authToken = socket.handshake.auth?.token;
        const authorization = socket.handshake.headers.authorization;

        const token =
          typeof authToken === "string"
            ? authToken
            : typeof authorization === "string" &&
                authorization.startsWith("Bearer ")
              ? authorization.slice(7)
              : null;

        if (!token) {
          return next(new Error("Authentication token required"));
        }

        const decoded = jwt.verify(token, env.JWT_SECRET);

        if (
          typeof decoded === "string" ||
          typeof decoded.userId !== "string" ||
          typeof decoded.role !== "string"
        ) {
          return next(new Error("Invalid authentication token"));
        }

        const user = await User.findById(decoded.userId)
          .select("_id role isActive");

        if (
          !user ||
          !user.isActive ||
          user.role !== decoded.role
        ) {
          return next(new Error("User is inactive or unauthorized"));
        }

        socket.data.user = {
          id: user._id.toString(),
          role: user.role,
        };

        next();
      } catch {
        next(new Error("Invalid or expired authentication token"));
      }
    });

    socketServer.on("connection", (socket) => {
      const user = socket.data.user as {
        id: string;
        role: string;
      };

      socket.join(`user:${user.id}`);
      socket.join(`role:${user.role}`);

      socket.emit("connection:ready", {
        userId: user.id,
        role: user.role,
      });

      logger.info("Socket connected", {
        userId: user.id,
        role: user.role,
        socketId: socket.id,
      });

      socket.on("disconnect", (reason) => {
        logger.info("Socket disconnected", {
          userId: user.id,
          reason,
        });
      });
    });

    eventSubscriber.on("message", (channel, message) => {
      if (channel !== SOCKET_EVENT_CHANNEL) return;

      try {
        const eventData = JSON.parse(message) as {
          event: string;
          rooms: string[];
          payload: unknown;
        };

        if (
          typeof eventData.event !== "string" ||
          !Array.isArray(eventData.rooms) ||
          !eventData.rooms.every((room) => typeof room === "string")
        ) {
          logger.warn("Invalid socket event received from Redis");
          return;
        }

        socketServer
          .to(eventData.rooms)
          .emit(eventData.event, eventData.payload);
      } catch (error) {
        logger.error("Socket event processing failed", { error });
      }
    });

    await eventSubscriber.subscribe(SOCKET_EVENT_CHANNEL);

    io = socketServer;

    logger.info("Socket.IO server initialized with Redis adapter");

    return socketServer;
  } catch (error) {
    await Promise.allSettled([
      adapterPublisher.quit(),
      adapterSubscriber.quit(),
      eventSubscriber.quit(),
    ]);

    adapterPublisher = null;
    adapterSubscriber = null;
    eventSubscriber = null;

    throw error;
  }
};

export const getSocketServer = () => io;

export const closeSocketServer = async () => {
  const currentServer = io;
  io = null;

  if (currentServer) {
    await new Promise<void>((resolve) => {
      currentServer.close(() => resolve());
    });
  }

  await Promise.allSettled([
    adapterPublisher?.quit(),
    adapterSubscriber?.quit(),
    eventSubscriber?.quit(),
  ]);

  adapterPublisher = null;
  adapterSubscriber = null;
  eventSubscriber = null;

  logger.info("Socket.IO server closed");
};