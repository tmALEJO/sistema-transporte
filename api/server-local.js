// api/server-local.js
import app from "./server.js";
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server local corriendo en http://localhost:${PORT}`));
