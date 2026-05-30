"use client";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

function getToken(): string | null {
  if (typeof window !== "undefined") return localStorage.getItem("token");
  return null;
}

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  if (options?.headers) {
    Object.assign(headers, options.headers as Record<string, string>);
    delete options.headers;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",  // 发送 httpOnly Cookie
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─── Types ───
export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data?: T;
}

export interface UserInfo {
  id: number;
  username: string;
  phone: string;
  points: number;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  src: string;
  tag: string;
  title: string;
  isVideo?: boolean;
  usageCount?: number;
  fullPrompt?: string;
  refImages?: { src: string; label: string }[];
  bottomTags?: string[];
  modelTag?: string;
  aspectRatio?: string;
}

export interface TaskResult {
  taskId: string;
  remainingPoints: number;
  pointsCost: number;
}

export interface TaskStatus {
  id: string;
  user_id: number;
  tool: string;
  params: string;
  status: string;
  result_url: string | null;
  result_files: string | null;
  points_cost: number;
  created_at: string;
}

export interface PointsLogEntry {
  id: number;
  user_id: number;
  action: string;
  points_change: number;
  created_at: string;
}

export interface RechargePackage {
  id: number;
  points: number;
  price: number;
  gift_points: number;
}

export interface Notification {
  id: number;
  title: string;
  content: string;
  created_at: string;
}

// ─── Auth ───
export async function login(username: string, password: string): Promise<ApiResponse<{ token: string; user: { id: number; username: string; points: number } }>> {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function loginByCode(phone: string, code: string): Promise<ApiResponse<{ token: string; user: { id: number; username: string; points: number } }>> {
  return request("/api/auth/login-by-code", {
    method: "POST",
    body: JSON.stringify({ phone, code }),
  });
}

export async function sendCode(email: string): Promise<ApiResponse> {
  return request(`/api/auth/send-code?phone=${encodeURIComponent(email)}`, { method: "POST" });
}

export async function logoutApi(): Promise<ApiResponse> {
  return request("/api/auth/logout", { method: "POST" });
}

export async function resetPassword(email: string, code: string, newPassword: string): Promise<ApiResponse> {
  return request("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, code, new_password: newPassword }),
  });
}

// ─── User ───
export async function getUserInfo(): Promise<ApiResponse<UserInfo>> {
  return request("/api/user/info");
}

export async function getUserPoints(): Promise<ApiResponse<{ points: number }>> {
  return request("/api/user/points");
}

export async function getPointsLog(page = 1, pageSize = 20): Promise<ApiResponse<{ list: PointsLogEntry[] }>> {
  return request(`/api/user/points-log?page=${page}&pageSize=${pageSize}`);
}

export async function changePassword(code: string, newPassword: string): Promise<ApiResponse> {
  return request("/api/user/change-password", {
    method: "POST",
    body: JSON.stringify({ code, new_password: newPassword }),
  });
}

// ─── Recharge ───
export async function getRechargePackages(): Promise<ApiResponse<RechargePackage[]>> {
  return request("/api/recharge/packages");
}

export async function createRechargeOrder(packageId: number): Promise<ApiResponse<{ totalPoints: number; addedPoints: number }>> {
  return request("/api/recharge/order", {
    method: "POST",
    body: JSON.stringify({ packageId }),
  });
}

// ─── Settings ───
export async function getReminderText(): Promise<string> {
  try {
    const r = await fetch(`${API_BASE}/api/settings/reminder`, { credentials: "include" });
    const d = await r.json();
    return d?.data?.text || "温馨提醒：平台数据只保存一周，请各位用户及时保存，以免丢失";
  } catch { return "温馨提醒：平台数据只保存一周，请各位用户及时保存，以免丢失"; }
}

// ─── Notifications ───
export async function getNotifications(): Promise<ApiResponse<Notification[]>> {
  return request("/api/notifications");
}

// ─── Gallery ───
export async function getGalleryList(params?: { tag?: string; search?: string; page?: number; pageSize?: number }): Promise<ApiResponse<{ list: GalleryItem[]; total: number }>> {
  const qs = new URLSearchParams();
  if (params?.tag) qs.set("tag", params.tag);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  const query = qs.toString();
  return request(`/api/gallery/list${query ? "?" + query : ""}`);
}

export async function getGalleryDetail(itemId: string): Promise<ApiResponse<GalleryItem>> {
  return request(`/api/gallery/detail/${itemId}`);
}

export async function getBanners(): Promise<ApiResponse<{ images: GalleryItem[]; videos: GalleryItem[] }>> {
  return request("/api/banners");
}

// ─── History ───
export async function getHistoryList(params?: { tool?: string; page?: number; pageSize?: number }): Promise<ApiResponse<{ list: TaskStatus[] }>> {
  const qs = new URLSearchParams();
  if (params?.tool) qs.set("tool", params.tool);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  const query = qs.toString();
  return request(`/api/history/list${query ? "?" + query : ""}`);
}

export async function deleteHistory(taskId: string): Promise<ApiResponse> {
  return request(`/api/history/${taskId}`, { method: "DELETE" });
}

// ─── Tool Generate ───
export async function generateTask(tool: string, params: Record<string, unknown>): Promise<ApiResponse<TaskResult>> {
  return request(`/api/${tool}/generate`, {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function getTaskStatus(tool: string, taskId: string): Promise<ApiResponse<TaskStatus>> {
  return request(`/api/${tool}/status/${taskId}`);
}

// ─── File Upload ───
export interface UploadResult {
  id: string;
  filename: string;
  url: string;
  size: number;
}

export interface AssetItem {
  id: string;
  user_id: number;
  filename: string;
  filepath: string;
  filetype: string;
  filesize: number;
  source: string;
  folder: string | null;
  created_at: string;
}

export async function uploadFile(file: File): Promise<ApiResponse<UploadResult>> {
  const form = new FormData();
  form.append("file", file);
  const token = getToken();
  const res = await fetch(`${API_BASE}/api/upload`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
    credentials: "include",
  });
  return res.json();
}

export async function getAssets(source = "", page = 1): Promise<ApiResponse<{ list: AssetItem[]; total: number; page: number; pageSize: number }>> {
  return request(`/api/assets?source=${source}&page=${page}`);
}
