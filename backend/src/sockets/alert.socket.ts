import { publishSocketEvent } from "./socket.publisher.js";

interface AlertEvent {
  alertId: string;
  alertNumber?: string;
  title?: string;
  severity?: string;
  category?: string;
  status?: string;
  assignedTo?: string;
  updatedBy?: string;
}

export const emitAlertCreated = (payload: AlertEvent) => {
  void publishSocketEvent(
    "alert:created",
    ["role:admin", "role:analyst"],
    payload
  );
};

export const emitAlertAssigned = (payload: AlertEvent) => {
  const rooms = [
    "role:admin",
    "role:analyst",
    ...(payload.assignedTo ? [`user:${payload.assignedTo}`] : []),
  ];

  void publishSocketEvent("alert:assigned", rooms, payload);
};

export const emitAlertStatusUpdated = (payload: AlertEvent) => {
  const rooms = [
    "role:admin",
    "role:analyst",
    ...(payload.assignedTo ? [`user:${payload.assignedTo}`] : []),
  ];

  void publishSocketEvent("alert:status-updated", rooms, payload);
};