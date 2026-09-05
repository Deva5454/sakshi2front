import axios from "axios";
import Cookies from "js-cookie";

// Runs once on app startup. Backend JWTs now expire after 7 days (previously
// they never expired). Without this, an expired token would surface as
// scattered raw "401" errors across the app with no clear path back to
// login. This centralizes that: any 401 from our API clears the stale
// session and sends the user back to /login.
let interceptorInstalled = false;

export function installAuthInterceptor() {
  if (interceptorInstalled) return;
  interceptorInstalled = true;

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401) {
        const isLoginRequest = error.config?.url?.includes("/staff/login");
        if (!isLoginRequest && typeof window !== "undefined") {
          localStorage.removeItem("auth_token");
          localStorage.removeItem("user");
          Cookies.remove("auth_token");
          if (window.location.pathname !== "/login") {
            window.location.href = "/login";
          }
        }
      }
      return Promise.reject(error);
    }
  );
}
