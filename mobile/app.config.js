const fs = require('fs');
const base = require('./app.json');

const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ||
  (fs.existsSync('./google-services.json')
    ? './google-services.json'
    : undefined);

module.exports = {
  expo: {
    ...base.expo,
    android: {
      ...base.expo.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  },
};
