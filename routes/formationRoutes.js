const express = require("express");
const formationController = require("../controller/FormationController");
const uploadCoursePdf = require("../middleware/pdfUpload");
const createChatRateLimit = require("../middleware/chatRateLimit");

const router = express.Router();

router.get("/", formationController.listFormations);
router.post("/:id/chat", createChatRateLimit(), formationController.chatWithFormation);
router.get("/:id/pdf", formationController.downloadCoursePdf);
router.post(
  "/:id/pdf",
  formationController.validatePdfFormation,
  uploadCoursePdf,
  formationController.attachCoursePdf
);
router.get("/:id", formationController.getFormationById);

// Temporary local testing route; JWT authorization comes next.
router.post("/", formationController.createFormation);
router.put("/:id", formationController.updateFormation);
router.delete("/:id", formationController.deleteFormation);

module.exports = router;
