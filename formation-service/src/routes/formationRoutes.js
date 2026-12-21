const express = require("express");
const formationController = require("../controller/FormationController");
const uploadCoursePdf = require("../middleware/pdfUpload");
const createChatRateLimit = require("../middleware/chatRateLimit");
const { authMiddleware, authorize } = require("../middleware/auth");

const router = express.Router();

// All formation routes require authentication
// GET — any authenticated user can browse formations
router.get("/", authMiddleware, formationController.listFormations);
router.get("/:id", authMiddleware, formationController.getFormationById);
router.get("/:id/pdf", authMiddleware, formationController.downloadCoursePdf);

// Chat — any authenticated user (rate-limited per Gemini config)
router.post("/:id/chat", authMiddleware, createChatRateLimit(), formationController.chatWithFormation);

// PDF upload — formateur only
router.post(
  "/:id/pdf",
  authMiddleware,
  authorize("formateur", "superadmin"),
  formationController.validatePdfFormation,
  uploadCoursePdf,
  formationController.attachCoursePdf
);

// Create / update / delete — formateur only
router.post("/", authMiddleware, authorize("formateur", "superadmin"), formationController.createFormation);
router.put("/:id", authMiddleware, authorize("formateur", "superadmin"), formationController.updateFormation);
router.delete("/:id", authMiddleware, authorize("formateur", "superadmin"), formationController.deleteFormation);

module.exports = router;
