
import type {Request, RequestHandler} from "express";

import {
  createCustomer as createCustomerService,
  getCustomers as getCustomersService,
  getCustomerById as getCustomerByIdService,
  updateCustomer as updateCustomerService,
  deactivateCustomer as deactivateCustomerService,
} from "./customer.service.js";

import {createAuditLog} from "../audit/audit.service.js";

const saveAuditLog = async (
  req: Request,
  action: "created" | "updated" | "status_changed",
  customerId: string,
  description: string,
  fields: string[] = []
) => {
  try {
    await createAuditLog(
      {
        action,
        entityType: "customer",
        entityId: customerId,
        description,
        changes: fields.map((field) => ({ field })),
      },
      req.user!.id,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")?.slice(0, 500),
      }
    );
  } catch (error) {
    console.error("Customer audit logging failed:", error);
  }
};


export const createCustomer: RequestHandler = async (req, res) => {
  const customer = await createCustomerService(
    req.body,
    req.user!.id
  );

  await saveAuditLog(
    req,
    "created",
    customer._id.toString(),
    "New customer created"
  );

  res.status(201).json({
    success: true,
    message: "Customer created successfully",
    data: customer,
  });
};


export const getCustomers: RequestHandler = async (req, res) => {
  const result = await getCustomersService({
    search: req.query.search,
    riskLevel: req.query.riskLevel,
    kycStatus: req.query.kycStatus,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    message: "Customers fetched successfully",
    data: result,
  });
};


export const getCustomerById: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid customer ID",
    });
    return;
  }

  const customer = await getCustomerByIdService(id);

  res.status(200).json({
    success: true,
    message: "Customer fetched successfully",
    data: customer,
  });
};

export const updateCustomer: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid customer ID",
    });
    return;
  }

  const customer = await updateCustomerService(id, req.body);

  await saveAuditLog(
    req,
    "updated",
    id,
    "Customer details updated",
    Object.keys(req.body)
  );

  res.status(200).json({
    success: true,
    message: "Customer updated successfully",
    data: customer,
  });
};


export const deactivateCustomer: RequestHandler = async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    res.status(400).json({
      success: false,
      message: "Invalid customer ID",
    });
    return;
  }

  const customer = await deactivateCustomerService(id);

  await saveAuditLog(
    req,
    "status_changed",
    id,
    "Customer deactivated",
    ["isActive"]
  );

  res.status(200).json({
    success: true,
    message: "Customer deactivated successfully",
    data: customer,
  });
};
