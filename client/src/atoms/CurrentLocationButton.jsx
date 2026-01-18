import React from 'react'
import CurrentLocationSpinner from './CurrentLocationSpinner'
import { MapPin } from 'lucide-react'

const CurrentLocationButton = ({ handleGetCurrentLocation, isLocating }) => {
  return (
    <button onClick={handleGetCurrentLocation} disabled={isLocating} className="absolute bottom-30 right-4 bg-white hover:bg-gray-50 disabled:bg-gray-100 text-gray-700 disabled:text-gray-400 rounded-full p-3 shadow-lg border border-gray-200 transition-all duration-200 hover:shadow-xl disabled:cursor-not-allowed z-10" title="Get current location" aria-label="Get current location" >
        {isLocating ? <CurrentLocationSpinner /> : <MapPin />}
    </button>
  )
}

export default CurrentLocationButton