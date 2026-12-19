export type Credentials = {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  code: string;
};
export type AuthMode = "login" | "register" | "forgot" | "reset";
export const normalizeEmail = (s: string) => s.trim().toLowerCase();
export const normalizePhone = (s: string) => s.trim().replace(/[ ()-]/g, "");
export const fieldsByMode = {
  login: ["email", "password"],
  register: ["name", "email", "phone", "password", "confirmPassword"],
  forgot: ["email"],
  reset: ["code", "password", "confirmPassword"],
} as const;
export function validateField(
  key: keyof Credentials,
  data: Partial<Credentials>,
  mode: AuthMode,
  domain?: string,
) {
  const raw = data[key],
    v = typeof raw === "string" ? raw : "";
  if (!v.trim()) return "fieldRequired";
  switch (key) {
    case "name":
      if (
        v.length > 100 ||
        !/^\p{L}[\p{L}\p{M} .’'-]*$/u.test(v.trim()) ||
        (v.match(/\p{L}/gu)?.length ?? 0) < 2
      )
        return "invalidName";
      break;
    case "email": {
      const email = normalizeEmail(v),
        [local, host] = email.split("@");
      if (
        email.length > 150 ||
        !/^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) ||
        local.length > 64 ||
        /[()<>,:;\\"\[\]]/.test(local) ||
        local.startsWith(".") ||
        local.endsWith(".") ||
        local.includes("..") ||
        host
          .split(".")
          .some((s) => s.startsWith("-") || s.endsWith("-") || s.length > 63)
      )
        return "invalidEmail";
      if (mode === "register" && domain && host === domain)
        return "reservedEmail";
      break;
    }
    case "phone":
      if (v.length > 40 || !/^\+[1-9]\d{7,14}$/.test(normalizePhone(v)))
        return "invalidPhone";
      break;
    case "password":
      if (v.length > 200 || (mode !== "login" && Array.from(v).length < 8))
        return "passwordLength";
      break;
    case "confirmPassword":
      if (v !== data.password) return "passwordMismatch";
      break;
    case "code":
      if (!/^[\w-]{43}$/.test(v.trim())) return "resetInvalid";
      break;
  }
}
export function passwordStrength(v: string) {
  const variety = [
    /[a-z]/,
    /[A-Z]/,
    /\d/,
    /[^\p{L}\d]/u,
    /[^\x00-\x7F]/,
  ].filter((r) => r.test(v)).length;
  return !v
    ? 0
    : Array.from(v).length < 8
      ? 1
      : v.length >= 12 && variety >= 3
        ? 3
        : 2;
}
