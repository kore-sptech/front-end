import { API_URL, NOTIFICATION_API_URL } from "../config/env";
import axios from "axios";
import { getToken, logout } from "./auth";
import { toast } from "sonner";

function createApi(baseURL) {
  const client = axios.create({ baseURL });

  client.interceptors.request.use((config) => {
    const token = getToken();
    if (token) {
      config.headers = config.headers || {};
      if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error.response?.status;
      const url = error.config?.url || "";
      const requisicaoDeLogin = url.includes("/auth/login");

      if (status === 401 && !requisicaoDeLogin) {
        logout();
        toast.error("Sua sessão expirou. Faça login novamente.");
        window.location.href = "/login";
      }

      return Promise.reject(error);
    },
  );

  return client;
}

export const api = createApi(API_URL);
export const notificationApi = createApi(NOTIFICATION_API_URL);
