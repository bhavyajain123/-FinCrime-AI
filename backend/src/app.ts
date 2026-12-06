import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import {env} from "./config/env.js";

import authRoutes from "./modules/auth/auth.routes.js";
import customerRoutes from "./modules/customers/customer.routes.js";
import accountRoutes from "./modules/accounts/account.routes.js";
import transactionRoutes from "./modules/transactions/transaction.routes.js";
import fraudRoutes from "./modules/fraud/fraud.routes.js";
import caseRoutes from "./modules/cases/case.routes.js";
import analyticsRoutes from "./modules/analytics/analytics.routes.js";
import {notFoundHandler,errorHandler} from "./middleware/error.middleware.js";
import userRoutes from "./modules/users/user.routes.js";
import alertRoutes from "./modules/alerts/alert.routes.js";
import amlRoutes from "./modules/aml/aml.routes.js";
import auditRoutes from "./modules/audit/audit.routes.js";
import graphRoutes from "./modules/graph/graph.routes.js";
import reportRoutes from "./modules/reports/report.routes.js";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import sarRoutes from "./modules/sar/sar.routes.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL.split(",").map((url) => url.trim()),
    credentials: true
  })
);

app.use(express.json());
app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/accounts", accountRoutes);
app.use("/api/v1/transactions", transactionRoutes);
app.use("/api/v1/fraud", fraudRoutes);
app.use("/api/v1/cases", caseRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/alerts", alertRoutes);
app.use("/api/v1/aml", amlRoutes);
app.use("/api/v1/audit", auditRoutes);
app.use("/api/v1/graph", graphRoutes);
app.use("/api/v1/reports", reportRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/sar", sarRoutes);


app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "FinCrime-AI backend is running",
    timestamp: new Date().toISOString()
  });
});
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
