

import { mongoose } from "./connection";
import bcrypt from "bcryptjs";

const { Schema, model, models } = mongoose;

const userSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName:  { type: String, required: true, trim: true },
    email:     {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address"],
    },
    studentId: {
      type: String,
      unique: true,
      sparse: true, // allows null/undefined (non-students)
      trim: true,
    },
    program:  { type: String, trim: true, default: null },
    password: { type: String, required: true, minlength: 8 },
    role:     { type: String, enum: ["student", "admin"], default: "student" },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date, default: null },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    return;
  }
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
  } catch (error) {
    throw error;
  }
});

// Compare password method
userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Never return password in JSON responses
userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const { password, ...rest } = ret;
    return rest;
  },
});

export const User = models.User || model("User", userSchema, "users");

export interface IUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentId?: string;
  program?: string;
  role: "student" | "admin";
  isActive: boolean;
  lastLogin: Date | null;
  createdAt: Date;
}
