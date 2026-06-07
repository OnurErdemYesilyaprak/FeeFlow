const API_URL = import.meta.env.VITE_API_URL || "/api";
const API_ORIGIN = API_URL.startsWith("http") ? API_URL.replace(/\/api\/?$/, "") : "";

export function getToken() {
  return localStorage.getItem("feeflow_token");
}

export function setToken(token) {
  localStorage.setItem("feeflow_token", token);
}

export function clearToken() {
  localStorage.removeItem("feeflow_token");
}

export async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Istek tamamlanamadi.");
  }

  return data;
}

export function getAuthUrl(path) {
  return `${API_ORIGIN}/api${path}`;
}
