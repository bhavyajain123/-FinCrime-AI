import {createServer} from "node:http";

import app from "./app.js";
import {connectDatabase} from "./config/database.js";
import {env} from "./config/env.js";
import {initializeSocketServer} from "./sockets/socket.server.js";
import {logger} from "./utils/logger.js";
import {connectRedis} from "./config/redis.js";

const httpServer = createServer(app);

async function startRealtimeServices() {
  try {
    await connectRedis();
    await initializeSocketServer(httpServer);
  } catch (error) {
    logger.error("Realtime services failed to start", {error});
  }
}

async function startServer() {
  try {
    await connectDatabase();

    httpServer.listen(env.PORT, () => {
      logger.info("FinCrime-AI backend started", {
        port: env.PORT,
        environment: env.NODE_ENV,
      });
    });

    // Redis only powers live updates and queues. Connect in the background so
    // that login and the rest of the API work while Redis is unavailable.
    void startRealtimeServices();
  } catch (error) {
    logger.error("Server startup failed", {
      error,
    });

    process.exit(1);
  }
}

startServer();