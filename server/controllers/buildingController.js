const { getBuildingsService } = require("../models/buildingsModel");

const responseHandler = ( res, status, message, data = null ) => {
    res.status(status).json({
        status,
        message,
        data
    });
}

const getBuildings = async (req, res) => {

    try {
        const { parkingPolygon } = req.body;

        if ( ! parkingPolygon ) {
            return responseHandler(res, 400, 'parkingPolygon (GeoJSON) is required');
        }

        const buildings = await getBuildingsService(parkingPolygon);

        return responseHandler(res, 200, 'Buildings fetched successfully', {
            count: buildings.length,
            buildings: buildings.map((building) => ({
                id: building.id,
                height: building.building_height,
                geometry: JSON.parse(building.geometry),
            })),
        });
    } catch (err) {
        return responseHandler(res, 500, `Error fetching buildings: ${err}`);
    }
    
}

module.exports = { getBuildings }