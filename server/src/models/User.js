import mongoose from "mongoose";
import { ROLES } from "../utils/roles.js";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "member" },
    preferences: {
      genreAffinity: { type: [String], default: [] },
    },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    email: this.email,
    displayName: this.displayName,
    role: this.role,
    preferences: this.preferences,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model("User", userSchema);