const express = require("express");
const cors = require("cors");
const formationRoutes = require("./routes/formationRoutes");
const quizRoutes = require("./routes/quizRoutes");
const { notFound, handleError } = require("./middleware/requestErrors");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Training backend is running",
  });
});

app.use("/api/trainings", formationRoutes);
app.use("/api/quizzes", quizRoutes);

app.use(notFound);
app.use(handleError);

module.exports = app;
