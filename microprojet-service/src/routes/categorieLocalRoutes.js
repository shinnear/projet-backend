
const express = require("express");
const router = express.Router();

const categorieController = require("../controllers/CategorieController");
// Ajouter une cat├®gorie
router.post("/", categorieController.addCategorie);

// Afficher toutes les cat├®gories
router.get("/", categorieController.showAllCategories);

// Afficher une cat├®gorie par ID
router.get("/:id", categorieController.showCategorie);

// Modifier une cat├®gorie
router.put("/:id", categorieController.updateCategorie);

// Supprimer une cat├®gorie
router.delete("/:id", categorieController.deleteCategorie);

module.exports = router;