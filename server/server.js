const express = require("express");
const dotenv = require('dotenv');

dotenv.config();

const buildingRoutes = require('./routes/buildingRoutes');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.get("/health", async (req, res) => {
  const pool = require('./config/db.js')
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (err) {
    res.status(500).json({ status: "db_error" });
  }
});

app.use('/api/buildings', buildingRoutes);

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
