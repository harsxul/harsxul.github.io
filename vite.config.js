import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // honour a PORT handed to us by the harness instead of auto-incrementing,
  // otherwise the preview pane and the server disagree about the port
  server: { port: Number(process.env.PORT) || 5173 },
});
