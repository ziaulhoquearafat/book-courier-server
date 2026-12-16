// Entry point. Vercel imports this file (see vercel.json); locally
// `npm start` / `npm run dev` runs it directly and it starts a server.
require("dotenv").config();

const app = require("./src/app");

module.exports = app;

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Server is running on port ${port}`));
}
