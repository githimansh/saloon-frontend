import axios from "axios";
import { useState, useEffect } from "react";
import { allPages } from "./pages";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  timeout: 60000,
});
api.interceptors.request.use((c) => {
  if (sessionStorage.token)
    c.headers.Authorization = "Bearer " + sessionStorage.token;
  return c;
});
export function leave() {
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("role");
  location.replace("/");
}
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    if (e.response?.status === 401 && sessionStorage.token) leave();
    let data = e.response?.data;
    if (data instanceof Blob)
      try {
        data = JSON.parse(await data.text());
      } catch {
        data = null;
      }
    throw Error(
      data?.message || "Request failed. Check your connection and try again.",
    );
  },
);
export function useCatalog(url, revision = 0) {
  return useData(url, revision, true);
}
export function useData(url, revision = 0, paged = false) {
  const [state, set] = useState({});
  useEffect(() => {
    let current = true;
    const controller = new window.AbortController();
    async function load() {
      const get = async (params) => {
        const response = await api.get(url, {
          signal: controller.signal,
          params,
        });
        if (response.data == null || response.data === "")
          throw Error("Empty server response. Please retry.");
        return response.data;
      };
      try {
        const data = paged
          ? await allPages((page, size) => get({ page, size }))
          : await get();
        if (current) set({ url, revision, data });
      } catch (e) {
        if (current) set({ url, revision, error: e.message });
      }
    }
    if (url) load();
    return () => {
      current = false;
      controller.abort();
    };
  }, [url, revision, paged]);
  return state.url === url && state.revision === revision ? state : {};
}
