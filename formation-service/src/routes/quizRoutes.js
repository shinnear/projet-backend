const express = require("express");
const quizController = require("../controller/QuizController");
const certificateController = require("../controller/CertificateController");
const { authMiddleware, authorize } = require("../middleware/auth");

const router = express.Router();

// All quiz routes require authentication

// GET — any authenticated user can browse / download certificate
router.get("/", authMiddleware, quizController.listQuizzes);
router.get("/attempts/:attemptId/certificate", authMiddleware, certificateController.downloadCertificate);
router.get("/:id", authMiddleware, quizController.getQuizById);

// Submit — any authenticated user (candidat / inscrit)
router.post("/:id/submit", authMiddleware, quizController.submitQuiz);

// Create / update / delete — formateur only
router.post("/", authMiddleware, authorize("formateur", "superadmin"), quizController.createQuiz);
router.put("/:id", authMiddleware, authorize("formateur", "superadmin"), quizController.updateQuiz);
router.delete("/:id", authMiddleware, authorize("formateur", "superadmin"), quizController.deleteQuiz);

module.exports = router;
