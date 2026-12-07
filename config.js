/* =====================================================================
 * SDN e-PIN PORTAL — FRONT-END SETTINGS
 * This is the ONLY file that is different between the two portal sites:
 *   sdn-membership   -> PORTAL: 'M'
 *   sdn-empowerment  -> PORTAL: 'W'
 * Everything here is public: never put a PIN, password or sheet ID here.
 * ===================================================================== */
window.APP_CONFIG = {
  // 'M' = e-Membership portal, 'W' = Women Empowerment portal
  PORTAL: 'M',

  // The server link (ends with /exec) of the "SDN ePIN Portals API" script.
  // Both portals use the SAME link.
  API_URL: 'https://script.google.com/macros/s/AKfycbzN4_gWwwHgP5ZyWPxgWJoafo8tXgI3MWrnpGlCaw3U5KZWTHzbxgz1EARAx4UxpQ/exec',

  // SDN colours: green, white, red
  THEME: {
    primary: '#0a6b34',
    primaryDark: '#053d1f',
    accent: '#d92b25',
    background: '#f3f8f3'
  },

  // ID card colours (header band, red stripe, light background)
  CARD_COLORS: {
    main: '#075c2c',
    stripe: '#c81f1f',
    gold: '#c81f1f',
    soft: '#f3f8f3',
    title: '#ffffff',
    footText: '#cfe1d5'
  },

  // Company credit: footer only
  COMPANY_NAME: 'AHLIY IMAM Software Solutions',
  COMPANY_LOGO: 'assets/ais-logo.png',
  COMPANY_PHONE: '',

  // Request timeout in seconds (slow networks need more)
  TIMEOUT_SECONDS: 90
};
