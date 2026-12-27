// Copy this file to config.js and fill it in. Without config.js the app runs in local demo mode.
//
// The Firebase web config below is not a secret (it identifies your project). Access is controlled by
// firestore.rules (only your two Google accounts) and by the API key's HTTP-referrer restriction.
// See SETUP.md.
export default {
  mode: 'local',                 // 'local' = this device only; 'sheet' = shared through a Google Sheet; 'firebase' also works
  sheetUrl: '',                  // the Apps Script web app URL ending in /exec (SETUP.md section 2)
  timezone: 'Asia/Kolkata',
  householdId: 'home',           // any short id; both of you use the same one
  players: [
    // email = the Google account used to sign in; optional = 'sociology' or 'history' (changeable in the app, Stats tab)
    { id: 'akhil', name: 'Akhil', email: '', optional: 'sociology' },
    { id: 'abhini', name: 'Abhini', email: '', optional: 'history' },
  ],
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: '',
  },
};
