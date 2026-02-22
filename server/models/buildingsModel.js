const pool = require('../config/db.js')

const getBuildingsService = async (parkingPolygon) => {
    
    const query = `
        SELECT
            id,
            building_height,
            ST_AsGeoJSON(geom) AS geometry
        FROM buildings
        WHERE ST_Intersects(
            geom::geography,
            ST_Buffer(
            ST_GeomFromGeoJSON($1)::geography,
            10
            )
        )
        LIMIT 500;
    `;

    const { rows } = await pool.query(query, [
        JSON.stringify(parkingPolygon),
    ]);

    return rows;
} 

module.exports = { getBuildingsService }