/* Chinmaye Hotels — booking engine configuration.
   GENERATED FILE — do not put secrets here.
   Run `node scripts/build-booking-config.mjs` after editing .env
   (see .env.example) to regenerate.

   CURRENT STATE: Inn is wired to the LIVE STAAH SwiftBook engine
   (www.swiftbook.io — the old booking.chinmaye.in mask stopped
   resolving; new link supplied Dec 2026). Grand reverts to WhatsApp
   enquiries until its own engine exists. */
window.CHINMAYE_CONFIG = {
  "inn": {
    "name": "Hotel Chinmaye Inn",
    "staahEnabled": true,
    "staahUrl": "https://www.swiftbook.io/inst/#/home?propertyId=521MlGI4D1b3PShzU5qcksfhSVPQozjQ5Mjk=&JDRN=Y&RoomID=142868,142869,142870,142871,142872&gsId=521MlGI4D1b3PShzU5qcksfhSVPQozjQ5Mjk="
  },
  "grand": {
    "name": "The Chinmaye Grand",
    "staahEnabled": false,
    "staahUrl": ""
  },
  "deoghar": {
    "name": "Chinmaye Deoghar",
    "staahEnabled": false,
    "staahUrl": ""
  }
};
