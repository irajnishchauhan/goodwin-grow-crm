import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Missing reset token." },
        { status: 400 }
      );
    }

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token },
    });

    if (!resetRecord) {
      return NextResponse.json(
        { success: false, error: "Invalid or already used password reset link." },
        { status: 404 }
      );
    }

    if (resetRecord.expiresAt < new Date()) {
      await prisma.passwordResetToken.delete({ where: { token } }).catch(() => {});
      return NextResponse.json(
        { success: false, error: "This password reset link has expired. Please request a new one." },
        { status: 410 }
      );
    }

    return NextResponse.json({
      success: true,
      email: resetRecord.email,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to verify reset token." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json(
        { success: false, error: "Token and new password are required." },
        { status: 400 }
      );
    }

    const trimmedPassword = typeof password === "string" ? password.trim() : "";
    if (trimmedPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token },
    });

    if (!resetRecord) {
      return NextResponse.json(
        { success: false, error: "Invalid or already used password reset link." },
        { status: 404 }
      );
    }

    if (resetRecord.expiresAt < new Date()) {
      await prisma.passwordResetToken.delete({ where: { token } }).catch(() => {});
      return NextResponse.json(
        { success: false, error: "This password reset link has expired. Please request a new one." },
        { status: 410 }
      );
    }

    // Hash password and update user (case-insensitive safe)
    const targetUser =
      (await prisma.user.findUnique({ where: { email: resetRecord.email }, select: { id: true } })) ||
      (await prisma.user.findFirst({
        where: { email: { equals: resetRecord.email, mode: "insensitive" } },
        select: { id: true },
      }));

    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: "Account not found for this reset token." },
        { status: 404 }
      );
    }

    const passwordHash = await hashPassword(trimmedPassword);
    await prisma.user.update({
      where: { id: targetUser.id },
      data: { passwordHash, isActive: true },
    });

    // Also activate any INVITED memberships for this user
    await prisma.tenantMembership.updateMany({
      where: { userId: targetUser.id, status: "INVITED" },
      data: { status: "ACTIVE" },
    });

    // Delete used reset token
    await prisma.passwordResetToken.delete({
      where: { token },
    }).catch(() => {});

    // Invalidate active sessions to enforce fresh login with new credentials
    await prisma.session.deleteMany({
      where: { userId: targetUser.id },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "Your password has been successfully updated. You can now log in.",
    });
  } catch (err: any) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update password." },
      { status: 500 }
    );
  }
}

