// Copy this file to config.js and fill it in. Without config.js the app runs in local demo mode.
//
// The Firebase web config below is not a secret (it identifies your project). Access is controlled by
// firestore.rules (only the Google accounts listed there) and by the API key's HTTP-referrer restriction.
// See SETUP.md.
export default {
  mode: 'local',                 // 'local' = this device only; 'sheet' = saved to a Google Sheet; 'firebase' also works
  sheetUrl: '',                  // the Apps Script web app URL ending in /exec (SETUP.md section 2)
  timezone: 'Asia/Kolkata',
  householdId: 'home',           // any short id
  // email = the Google account used to sign in (Firebase only); optional = 'sociology' or 'history' (changeable in the app, Stats tab)
  player: { id: 'akhil', name: 'Akhil', email: '', optional: 'sociology' },
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: '',
  },
};
