import "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    role: "ADMIN" | "CASHIER" | "CUSTOMER";
    mustChangePassword?: boolean;
  }
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      role: "ADMIN" | "CASHIER" | "CUSTOMER";
      mustChangePassword?: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "ADMIN" | "CASHIER" | "CUSTOMER";
    mustChangePassword?: boolean;
  }
}
