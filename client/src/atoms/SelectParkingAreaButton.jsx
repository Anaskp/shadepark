import { MapPin } from 'lucide-react'
import React from 'react'

const SelectParkingAreaButton = ({ handleSetParking }) => {
  return (
    <button className='font-inter font-medium text-base flex gap-2 px-7 py-4 rounded-full bg-[#4F46E5] text-white absolute bottom-10 right-4' onClick={handleSetParking}><MapPin /> Select Parking Area</button>
  )
}

export default SelectParkingAreaButton