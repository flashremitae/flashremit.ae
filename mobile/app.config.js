const fs = require('fs');
const base = require('./app.json');
const localGoogleServices = './google-services.json';
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localGoogleServices) ? localGoogleServices : undefined);

module.exports = {
  ...base,
  expo: {
    ...base.expo,
    android: {
      ...base.expo.android,
      ...(googleServicesFile ? { googleServicesFile } : {})
    }
  }
};
