import axios from "axios";

const api = axios.create({
  baseURL: "/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ams_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("ams_user") || "null");
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  localStorage.setItem("ams_token", token);
  localStorage.setItem("ams_user", JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem("ams_token");
  localStorage.removeItem("ams_user");
}

export default api;
