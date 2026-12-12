import bcrypt from "bcryptjs";
import User from "../models/user.js";

export const ensureDefaultAdmin = async () => {
  const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL || "admin234@gmail.com").trim().toLowerCase();
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || "admin234@";

  const existingAdmin = await User.findOne({ uniEmail: adminEmail }).select("+password");

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await User.create({
      fullName: "System Administrator",
      uniEmail: adminEmail,
      password: hashedPassword,
      role: "admin",
    });
    console.log(`Default admin account ready (${adminEmail})`);
    return;
  }

  if (existingAdmin.role !== "admin") {
    existingAdmin.role = "admin";
    await existingAdmin.save();
    console.log(`Promoted default admin account (${adminEmail})`);
  }
};
