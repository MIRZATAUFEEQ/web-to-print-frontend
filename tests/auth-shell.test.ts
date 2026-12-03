import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiClientError, apiRequest } from "../src/lib/api-client";
import { resolvePostLoginRoute } from "../src/lib/auth-cookies";
import { decideProtectedRouteAccess } from "../src/lib/auth-middleware";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Password must be 128 characters or fewer."),
});

const optionalTrimmedString = (minLength: number, maxLength: number) =>
  z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.string().min(minLength).max(maxLength).optional());

const signupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(120, "Full name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  phone: optionalTrimmedString(3, 40),
  organization_name: optionalTrimmedString(1, 160),
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("resolvePostLoginRoute", () => {
  it("routes customers to /dashboard and admins to /admin by default", () => {
    expect(resolvePostLoginRoute("customer")).toBe("/dashboard");
    expect(resolvePostLoginRoute("customer", null)).toBe("/dashboard");
    expect(resolvePostLoginRoute("customer", "   ")).toBe("/dashboard");
    expect(resolvePostLoginRoute("admin")).toBe("/admin");
    expect(resolvePostLoginRoute("admin", null)).toBe("/admin");
  });

  it("preserves safe internal paths and query parameters", () => {
    expect(resolvePostLoginRoute("customer", "/dashboard?tab=proofs")).toBe(
      "/dashboard?tab=proofs"
    );
    expect(resolvePostLoginRoute("admin", "/admin/orders?status=proof")).toBe(
      "/admin/orders?status=proof"
    );
  });

  it("blocks external and protocol-relative open redirects", () => {
    expect(resolvePostLoginRoute("customer", "https://evil.com")).toBe("/dashboard");
    expect(resolvePostLoginRoute("admin", "http://evil.com/admin")).toBe("/admin");
    expect(resolvePostLoginRoute("customer", "//evil.com/phish")).toBe("/dashboard");
    expect(resolvePostLoginRoute("admin", "/\\evil.com")).toBe("/admin");
    expect(resolvePostLoginRoute("customer", "javascript:alert(1)")).toBe("/dashboard");
  });

  it("blocks non-admin customers from redirecting into /admin routes", () => {
    expect(resolvePostLoginRoute("customer", "/admin")).toBe("/dashboard");
    expect(resolvePostLoginRoute("customer", "/admin/users")).toBe("/dashboard");
    expect(resolvePostLoginRoute("admin", "/admin")).toBe("/admin");
  });

  it("avoids redirecting back into auth pages", () => {
    expect(resolvePostLoginRoute("customer", "/login")).toBe("/dashboard");
    expect(resolvePostLoginRoute("admin", "/signup")).toBe("/admin");
    expect(resolvePostLoginRoute("customer", "/forbidden")).toBe("/dashboard");
  });
});

describe("decideProtectedRouteAccess", () => {
  it("allows public routes without authentication", () => {
    expect(decideProtectedRouteAccess("/", "", null)).toEqual({ action: "allow" });
    expect(decideProtectedRouteAccess("/login", "", null)).toEqual({ action: "allow" });
  });

  it("redirects unauthenticated protected requests to /login with encoded next", () => {
    expect(decideProtectedRouteAccess("/dashboard", "?view=orders", null)).toEqual({
      action: "redirect_login",
      location: "/login?next=%2Fdashboard%3Fview%3Dorders",
    });
  });

  it("rewrites non-admin requests to /admin as 403 /forbidden and allows admins", () => {
    expect(decideProtectedRouteAccess("/admin", "", "customer")).toEqual({
      action: "rewrite_forbidden",
      status: 403,
      destination: "/forbidden",
    });
    expect(decideProtectedRouteAccess("/admin/pipeline", "", "admin")).toEqual({
      action: "allow",
    });
  });
});

describe("apiRequest and ApiClientError normalization", () => {
  it("sends JSON body and Bearer Authorization header on success", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, user: { id: "u-1" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const result = await apiRequest<{ ok: boolean; user: { id: string } }>("/api/v1/me", {
      method: "POST",
      accessToken: "jwt-token-123",
      body: { full_name: "Alex" },
    });

    expect(result).toEqual({ ok: true, user: { id: "u-1" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, init] = fetchMock.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer jwt-token-123");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("normalizes structured backend API errors into ApiClientError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid login credentials",
            details: { field: "password" },
          },
        }),
        {
          status: 401,
          headers: { "content-type": "application/json" },
        }
      )
    );

    await expect(
      apiRequest("/api/v1/auth/login", {
        method: "POST",
        body: { email: "alex@example.com", password: "wrong" },
      })
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Invalid login credentials",
      details: { field: "password" },
    });
  });

  it("normalizes non-JSON HTTP errors and network rejections", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Bad Gateway", {
        status: 502,
        headers: { "content-type": "text/plain" },
      })
    );

    await expect(apiRequest("/api/v1/health")).rejects.toMatchObject({
      name: "ApiClientError",
      status: 502,
      code: "HTTP_ERROR",
    });

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("ECONNREFUSED"));

    try {
      await apiRequest("/api/v1/health");
      expect.unreachable("Expected apiRequest to throw ApiClientError");
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(ApiClientError);
      const apiErr = error as ApiClientError;
      expect(apiErr.status).toBe(0);
      expect(apiErr.code).toBe("NETWORK_ERROR");
      expect(apiErr.message).toBe("ECONNREFUSED");
    }
  });
});

describe("Zod login and signup validation schemas", () => {
  it("validates and normalizes login credentials", () => {
    const valid = loginSchema.safeParse({
      email: "  Alex@DigitalHeroes.co.uk ",
      password: "Password123!",
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("alex@digitalheroes.co.uk");
      expect(valid.data.password).toBe("Password123!");
    }

    const invalid = loginSchema.safeParse({
      email: "not-an-email",
      password: "",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates signup payload with optional phone and organization_name", () => {
    const minimalValid = signupSchema.safeParse({
      full_name: "  Alex Mercer ",
      email: "ALEX@STUDIO.COM",
      password: "securePassword1",
      phone: "   ",
      organization_name: "",
    });

    expect(minimalValid.success).toBe(true);
    if (minimalValid.success) {
      expect(minimalValid.data).toEqual({
        full_name: "Alex Mercer",
        email: "alex@studio.com",
        password: "securePassword1",
        phone: undefined,
        organization_name: undefined,
      });
    }

    const shortPassword = signupSchema.safeParse({
      full_name: "Alex Mercer",
      email: "alex@studio.com",
      password: "short",
      phone: "12",
      organization_name: "North Ridge",
    });

    expect(shortPassword.success).toBe(false);
    if (!shortPassword.success) {
      const fields = shortPassword.error.issues.map((issue) => issue.path[0]);
      expect(fields).toContain("password");
      expect(fields).toContain("phone");
    }
  });
});
