import { treaty } from "@elysiajs/eden";
import type { App } from "../../../backend/src/app";

const DEFAULT_BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

const normalizeBaseUrl = (url: string) => url.replace(/\/$/, "");

export const getDefaultBackendUrl = () => DEFAULT_BACKEND;

export const getStoredBackendUrl = () => {
  if (typeof window === "undefined") return DEFAULT_BACKEND;
  return window.localStorage.getItem("luchadore-backend") ?? DEFAULT_BACKEND;
};

export const setStoredBackendUrl = (url: string) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("luchadore-backend", url);
};

export const createApiClient = (baseUrl?: string) =>
  treaty<App>(normalizeBaseUrl(baseUrl ?? DEFAULT_BACKEND));
