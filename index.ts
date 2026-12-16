// Entry point. Vercel builds this file (see vercel.json); locally
// `npm run dev` runs it with tsx, and `npm run build && npm start` runs
// the compiled dist/index.js. Run directly, it starts a server.

// Must be the first import: config files read process.env when loaded
import "dotenv/config";
import app from "./src/app";

export default app;

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Server is running on port ${port}`));
}
