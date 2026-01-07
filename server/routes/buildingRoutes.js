const express = require('express');
const { getBuildings } = require('../controllers/buildingController');
const router = express.Router();

router.post('/', getBuildings);

module.exports = router;