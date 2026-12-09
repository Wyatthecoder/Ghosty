import { createAdminApi } from "../server-admin-api.js";

export function localAdminApi(options) {
  const adminApi = createAdminApi(options);

  return {
    name: "local-admin-api",
    configureServer(server) {
      server.middlewares.use(adminApi);
    },
    configurePreviewServer(server) {
      server.middlewares.use(adminApi);
    },
  };
}
