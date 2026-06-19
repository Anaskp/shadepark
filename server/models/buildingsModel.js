const pool = require('../config/db.js')

const getBuildingsService = async (parkingPolygon) => {
    
    const query = `
        WITH search AS (
            SELECT ST_Buffer(
                ST_GeomFromGeoJSON($1)::geography,
                10
            )::geometry AS area
        )
        SELECT
            b.id,
            b.building_height,
            ST_AsGeoJSON(b.geom) AS geometry
        FROM buildings b
        CROSS JOIN search s
        WHERE b.geom && s.area
          AND ST_Intersects(b.geom, s.area)
        LIMIT 500;
    `;

    const { rows } = await pool.query(query, [
        JSON.stringify(parkingPolygon),
    ]);

    return rows;
} 

module.exports = { getBuildingsService }