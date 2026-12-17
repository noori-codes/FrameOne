"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { Prisma } from "@/lib/generated/prisma/client";
import {
  EMAIL_MAX,
  isValidEmail,
  NAME_MAX,
  PASSWORD_MAX,
  PASSWORD_MIN,
  sanitizeCallbackUrl,
} from "@/lib/auth-validation";
import {
  issuePasswordResetOtp,
  issueSignupOtp,
  normalizeEmail,
  verifyPasswordResetOtp,
  verifySignupOtp,
} from "@/lib/email-otp";
import { prisma } from "@/lib/prisma";

export type AuthFormState = {
  error?: string;
  message?: string;
  success?: boolean;
  /** Set after signup — UI can route to verify. */
  verifyEmail?: string;
};

function isPrismaDatabaseError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientUnknownRequestError
  ) {
    return true;
  }

  return (
    error instanceof AuthError &&
    isPrismaDatabaseError(error.cause?.err ?? error.cause)
  );
}

function databaseErrorState(
  error: unknown,
  operation: string,
  message = "Account services are temporarily unavailable. Please try again shortly.",
): AuthFormState {
  if (!isPrismaDatabaseError(error)) throw error;
  console.error(`${operation} failed:`, error);
  return { error: message };
}

export async function signup(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }
  if (name.length > NAME_MAX) {
    return { error: `Name must be at most ${NAME_MAX} characters.` };
  }
  if (email.length > EMAIL_MAX || !isValidEmail(email)) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < PASSWORD_MIN) {
    return { error: `Password must be at least ${PASSWORD_MIN} characters.` };
  }
  if (password.length > PASSWORD_MAX) {
    return { error: `Password must be at most ${PASSWORD_MAX} characters.` };
  }

  let existing: { id: string; emailVerified: Date | null } | null;
  try {
    existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });
  } catch (error) {
    return databaseErrorState(error, "Sign-up account lookup");
  }

  if (existing?.emailVerified) {
    return { error: "An account with that email already exists." };
  }

  const hashed = await bcrypt.hash(password, 10);

  try {
    if (existing && !existing.emailVerified) {
      // Allow retrying signup for an unverified row
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: name || null,
          password: hashed,
        },
      });
    } else {
      await prisma.user.create({
        data: {
          name: name || null,
          email,
          password: hashed,
          emailVerified: null,
        },
      });
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "An account with that email already exists." };
    }
    return databaseErrorState(error, "Sign-up account save");
  }

  try {
    await issueSignupOtp(email);
  } catch (err) {
    if (isPrismaDatabaseError(err)) {
      const state = databaseErrorState(
        err,
        "Sign-up verification setup",
        "Your account was saved, but verification is temporarily unavailable.",
      );
      return { ...state, verifyEmail: email };
    }
    console.error("Failed to send verification email:", err);
    return {
      error:
        "Your account was saved, but we couldn’t send the verification email. Try again or request a new code.",
      verifyEmail: email,
    };
  }

  redirect(`/verify-email?email=${encodeURIComponent(email)}`);
}

export async function verifyEmail(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const code = String(formData.get("code") ?? "");
  const password = String(formData.get("password") ?? "");
  const callbackUrl = sanitizeCallbackUrl(formData.get("callbackUrl"));

  if (!email || !code) {
    return { error: "Email and verification code are required." };
  }

  let checked: Awaited<ReturnType<typeof verifySignupOtp>>;
  try {
    checked = await verifySignupOtp(email, code);
  } catch (error) {
    return databaseErrorState(error, "Email verification");
  }
  if (!checked.ok) {
    return { error: checked.error };
  }

  let user: { id: string } | null;
  try {
    user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
  } catch (error) {
    return databaseErrorState(error, "Verified account lookup");
  }
  if (!user) {
    return { error: "No account found for that email. Sign up again." };
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
    });
  } catch (error) {
    return databaseErrorState(error, "Email verification save");
  }

  // Optional: auto sign-in if they also submitted password on verify form
  if (password) {
    try {
      await signIn("credentials", {
        email,
        password,
        redirectTo: callbackUrl,
      });
    } catch (error) {
      if (isPrismaDatabaseError(error)) {
        console.error("Verified account auto sign-in failed:", error);
        return {
          success: true,
          message:
            "Email verified, but sign-in is temporarily unavailable. Please sign in shortly.",
        };
      }
      if (error instanceof AuthError) {
        redirect(
            `/signin?verified=1&callbackUrl=${encodeURIComponent(callbackUrl)}`,
        );
      }
      throw error;
    }
  }

  redirect(
    `/signin?verified=1&callbackUrl=${encodeURIComponent(callbackUrl)}`,
  );
}

export async function resendVerificationCode(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email) return { error: "Email is required." };

  let user: { emailVerified: Date | null } | null;
  try {
    user = await prisma.user.findUnique({
      where: { email },
      select: { emailVerified: true },
    });
  } catch (error) {
    return databaseErrorState(error, "Verification account lookup");
  }
  if (!user) {
    return { error: "No account found for that email." };
  }
  if (user.emailVerified) {
    return { error: "That email is already verified. Sign in." };
  }

  try {
    await issueSignupOtp(email);
  } catch (err) {
    console.error("Failed to resend verification email:", err);
    return { error: "Couldn’t send the code. Try again in a moment." };
  }

  return { success: true, verifyEmail: email };
}

export async function login(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }
  if (email.length > EMAIL_MAX || !isValidEmail(email)) {
    return { error: "Enter a valid email address." };
  }
  if (password.length > PASSWORD_MAX) {
    return { error: "Invalid email or password." };
  }

  const redirectTo = sanitizeCallbackUrl(formData.get("callbackUrl"));
  let user: { emailVerified: Date | null } | null;
  try {
    user = await prisma.user.findUnique({
      where: { email },
      select: { emailVerified: true },
    });
  } catch (error) {
    return databaseErrorState(error, "Sign-in account lookup");
  }

  if (user && !user.emailVerified) {
    try {
      await issueSignupOtp(email);
    } catch {
      // Still send them to verify even if resend fails
    }
    redirect(
      `/verify-email?email=${encodeURIComponent(email)}&callbackUrl=${encodeURIComponent(redirectTo)}`,
    );
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo,
    });
  } catch (error) {
    if (isPrismaDatabaseError(error)) {
      return databaseErrorState(error, "Credential sign-in");
    }
    if (error instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    throw error;
  }

  return { success: true };
}

/**
 * Start password reset — always redirect to the code page when the email
 * looks valid so we don’t leak whether an account exists.
 */
export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));

  if (!email || email.length > EMAIL_MAX || !isValidEmail(email)) {
    return { error: "Enter a valid email address." };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { emailVerified: true },
  });

  if (user && !user.emailVerified) {
    try {
      await issueSignupOtp(email);
    } catch {
      // Still send them to verify
    }
    redirect(`/verify-email?email=${encodeURIComponent(email)}`);
  }

  if (user?.emailVerified) {
    try {
      await issuePasswordResetOtp(email);
    } catch (err) {
      console.error("Failed to send password reset email:", err);
      const detail = err instanceof Error ? err.message : "";
      return {
        error: detail
          ? `Couldn’t send the reset code. ${detail}`
          : "Couldn’t send the reset code. Try again in a moment.",
      };
    }
  }

  redirect(`/reset-password?email=${encodeURIComponent(email)}`);
}

export async function resendPasswordResetCode(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email || !isValidEmail(email)) {
    return { error: "Email is required." };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { emailVerified: true },
  });

  if (!user?.emailVerified) {
    // Same generic success — don’t confirm account existence
    return { success: true, verifyEmail: email };
  }

  try {
    await issuePasswordResetOtp(email);
  } catch (err) {
    console.error("Failed to resend password reset email:", err);
    return { error: "Couldn’t send the code. Try again in a moment." };
  }

  return { success: true, verifyEmail: email };
}

export async function resetPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const code = String(formData.get("code") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!email || !code || !password) {
    return { error: "Email, code, and new password are required." };
  }
  if (password.length < PASSWORD_MIN) {
    return { error: `Password must be at least ${PASSWORD_MIN} characters.` };
  }
  if (password.length > PASSWORD_MAX) {
    return { error: `Password must be at most ${PASSWORD_MAX} characters.` };
  }
  if (password !== confirm) {
    return { error: "Passwords don’t match." };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });

  if (!user?.emailVerified) {
    return { error: "No verified account found for that email." };
  }

  const checked = await verifyPasswordResetOtp(email, code);
  if (!checked.ok) {
    return { error: checked.error };
  }

  const hashed = await bcrypt.hash(password, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed },
  });

  redirect("/signin?reset=1");
}
