import mongoose, {Schema, Document, Types} from "mongoose";

export type NotificationType =| "fraud"| "alert"| "aml"| "case"| "transaction"| "system";

export type NotificationEntityType =
  | "customer"
  | "account"
  | "transaction"
  | "fraud_assessment"
  | "alert"
  | "aml_review"
  | "case";

export interface INotification extends Document{
  recipient: Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  entityType?: NotificationEntityType;
  entityId?: Types.ObjectId;
  isRead: boolean;
  readAt?: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipient: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    type: {type: String,enum: ["fraud", "alert","aml","case","transaction","system",],required: true,},
    entityType: {type: String, enum: ["customer","account","transaction", "fraud_assessment","alert","aml_review","case",],},
    entityId: {type: Schema.Types.ObjectId,},
    isRead: {type: Boolean,default: false,},

    readAt: {type: Date,},
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({
  recipient: 1,
  isRead: 1,
  createdAt: -1,
});

const Notification = mongoose.model<INotification>(
  "Notification",
  notificationSchema
);

export default Notification;