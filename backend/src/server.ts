import {createServer} from "node:http";

import app from "./app.js";
import {connectDatabase} from "./config/database.js";
import {env} from "./config/env.js";
import {initializeSocketServer} from "./sockets/socket.server.js";
import {logger} from "./utils/logger.js";
import {connectRedis} from "./config/redis.js";

const httpServer = createServer(app);

async function startServer() {
  try {
    await connectDatabase();

await connectRedis();


    await initializeSocketServer(httpServer);

    httpServer.listen(env.PORT, () => {
      logger.info("FinCrime-AI backend started", {
        port: env.PORT,
        environment: env.NODE_ENV,
      });
    });
  } catch (error) {
    logger.error("Server startup failed", {
      error,
    });

    process.exit(1);
  }
}

startServer();