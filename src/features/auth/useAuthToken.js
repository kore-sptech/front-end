import { useSyncExternalStore } from "react";
import { getToken } from "../../utils/auth";

function subscribe(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener("kore:session-changed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("kore:session-changed", callback);
  };
}

export function useAuthToken() {
  return useSyncExternalStore(subscribe, getToken, () => null);
}
