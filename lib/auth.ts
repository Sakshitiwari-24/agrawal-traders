import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

const isSecureCookie =
  process.env.SECURE_COOKIES === "true" ||
  (process.env.NEXTAUTH_URL ?? "").startsWith("https://");

export const authOptions: NextAuthOptions = {
  useSecureCookies: isSecureCookie,
  cookies: {
    sessionToken: {
      name: isSecureCookie
        ? "__Secure-next-auth.session-token"
        : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isSecureCookie,
      },
    },
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8, // 8 hours
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password ?? "";
        if (!email || !password) return null;

        const rl = checkRateLimit(`login:${email}`, 10, 15 * 60_000);
        if (!rl.allowed) {
          logger.warn("auth.rate_limited", `Login rate limited for ${email}`);
          throw new Error(
            `Too many login attempts. Please wait ${rl.retryAfterSeconds}s and try again.`
          );
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        if (user.lockedUntil && user.lockedUntil > new Date()) {
          const mins = Math.max(
            1,
            Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000)
          );
          logger.warn("auth.locked", `Blocked login attempt for locked user ${email}`);
          throw new Error(
            `Account temporarily locked after failed attempts. Try again in ${mins} minute(s).`
          );
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
          const nextAttempts = user.failedLoginAttempts + 1;
          const shouldLock = nextAttempts >= 5;
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: shouldLock ? 0 : nextAttempts,
              lockedUntil: shouldLock
                ? new Date(Date.now() + 15 * 60_000)
                : null,
            },
          });
          logger.warn("auth.failed_password", `Failed password for ${email}`, {
            attempts: nextAttempts,
            locked: shouldLock,
          });
          if (shouldLock) {
            throw new Error(
              "Too many invalid password attempts. Account locked for 15 minutes."
            );
          }
          return null;
        }

        if (user.failedLoginAttempts > 0 || user.lockedUntil) {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: 0, lockedUntil: null },
          });
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role as "ADMIN" | "CASHIER" | "CUSTOMER",
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.mustChangePassword = Boolean(user.mustChangePassword);
      }
      if (trigger === "update" && session?.mustChangePassword !== undefined) {
        token.mustChangePassword = Boolean(session.mustChangePassword);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "ADMIN" | "CASHIER" | "CUSTOMER";
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
      }
      return session;
    },
  },
};
