const express = require("express");
const cors = require("cors");
const formationRoutes = require("./routes/formationRoutes");
const quizRoutes = require("./routes/quizRoutes");
const { notFound, handleError } = require("./middleware/requestErrors");

const app = express();

app.use(cors());
app.use(express.json());

// Consul health check — reflects real MongoDB connection state
app.get("/health", (req, res) => {
  const ok = require("mongoose").connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ status: ok ? "UP" : "DOWN", service: "formation-service" });
});

// Routes
// Gateway strips /api before forwarding, so this service registers at /trainings and /quizzes.
// Direct calls (local dev) use full paths: /api/trainings, /api/quizzes
app.use("/api/trainings", formationRoutes);
app.use("/api/quizzes",   quizRoutes);

// Also accept paths without /api prefix (after gateway strips it)
app.use("/trainings", formationRoutes);
app.use("/quizzes",   quizRoutes);

app.use(notFound);
app.use(handleError);

module.exports = app;
