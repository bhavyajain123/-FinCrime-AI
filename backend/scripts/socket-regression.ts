
import {io, type Socket} from "socket.io-client";
import {connectRedis, closeRedis} from "../src/config/redis.js";
import {publishSocketEvent} from "../src/sockets/socket.publisher.js";

const token = process.env.SOCKET_TEST_TOKEN;
const serverUrl = "http://localhost:5000";

if (!token) {
  throw new Error("SOCKET_TEST_TOKEN environment variable is missing");
}

const waitForEvent = <T>(
  socket: Socket,
  event: string,
  timeoutMs = 8000
): Promise<T> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);

    const handler = (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    };

    socket.once(event, handler);
  });

async function testSockets() {
  let socket: Socket | undefined;
  let invalidSocket: Socket | undefined;

  try {
    await connectRedis();

    socket = io(serverUrl, {
      auth: { token },
      autoConnect: false,
      reconnection: false,
      transports: ["websocket"],
    });

    const readyPromise = new Promise<{
      userId: string;
      role: string;
    }>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Socket connection timed out")),
        8000
      );

      socket!.once("connection:ready", (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });

      socket!.once("connect_error", (error) => {
        clearTimeout(timer);
        reject(error);
      });

      socket!.connect();
    });

    const ready = await readyPromise;

    if (ready.role !== "admin") {
      throw new Error("Expected an Admin socket connection");
    }

    console.log("VALID JWT CONNECTION: PASS");
    console.log("CONNECTION READY EVENT: PASS");

    
    const notificationPromise = waitForEvent<{
      testId: string;
      title: string;
    }>(socket, "notification:new");

    await publishSocketEvent(
      "notification:new",
      [`user:${ready.userId}`],
      {
        testId: "socket-regression",
        title: "Socket regression test",
      }
    );

    const notification = await notificationPromise;

    if (notification.testId !== "socket-regression") {
      throw new Error("Notification payload did not match");
    }

    console.log("PERSONAL ROOM EVENT: PASS");


    const alertPromise = waitForEvent<{
      testId: string;
      alertId: string;
    }>(socket, "alert:created");

    await publishSocketEvent(
      "alert:created",
      ["role:admin", "role:analyst"],
      {
        testId: "socket-regression",
        alertId: "SOCKET-TEST-ONLY",
      }
    );

    const alert = await alertPromise;

    if (alert.testId !== "socket-regression") {
      throw new Error("Alert event payload did not match");
    }

    console.log("ROLE ROOM EVENT: PASS");

  
    invalidSocket = io(serverUrl, {
      auth: { token: "invalid.socket.test.token" },
      autoConnect: false,
      reconnection: false,
      transports: ["websocket"],
    });

    const invalidRejected = await new Promise<boolean>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Invalid JWT test timed out")),
        8000
      );

      invalidSocket!.once("connect_error", () => {
        clearTimeout(timer);
        resolve(true);
      });

      invalidSocket!.once("connect", () => {
        clearTimeout(timer);
        reject(new Error("Invalid JWT was unexpectedly accepted"));
      });

      invalidSocket!.connect();
    });

    if (!invalidRejected) {
      throw new Error("Invalid JWT was not rejected");
    }

    console.log("INVALID JWT REJECTION: PASS");
    console.log("SOCKET REGRESSION: 5/5 PASS");
  } finally {
    socket?.disconnect();
    invalidSocket?.disconnect();

    await closeRedis();
  }
}

testSockets().catch((error) => {
  console.error("SOCKET REGRESSION FAILED:", error);
  process.exitCode = 1;
});
