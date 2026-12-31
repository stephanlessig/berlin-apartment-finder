// Public settings. Everything here can be read by anyone, so no secrets belong in this file.
export const config = {
  supabaseUrl: 'https://jrnkmbkiewbkfcpneirx.supabase.co',
  supabaseKey: 'sb_publishable_BVSyCKVVQbh7chZ1Qiacgg_UKgx0rAC', // the publishable key, made to be public. Without it the site shows sample flats.
  googleMapsKey: 'AIzaSyC7d587riPVnFwpcxyGrQ6Oyzo-NZX_iDU', // works only on the site's own addresses and only for the Maps JavaScript API. Without it the map is OpenStreetMap.
  contactForm: false, // true once the migration 20261231000003_contact.sql has been applied
};
