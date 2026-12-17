const fs = require('fs');

module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT === 'admin' ? 'admin' : 'customer';
  const isAdmin = variant === 'admin';
  const packageName = isAdmin ? 'ae.flashremit.admin' : 'ae.flashremit.customer';
  const firebaseFile = isAdmin ? './google-services.admin.json' : './google-services.customer.json';

  if (!fs.existsSync(firebaseFile)) {
    throw new Error(`Missing Firebase configuration for ${variant}: ${firebaseFile}`);
  }

  const firebaseConfig = JSON.parse(fs.readFileSync(firebaseFile, 'utf8'));
  const hasMatchingClient = firebaseConfig.client?.some(
    client => client.client_info?.android_client_info?.package_name === packageName
  );

  if (!hasMatchingClient) {
    throw new Error(`Firebase configuration ${firebaseFile} has no client for ${packageName}`);
  }

  console.log(`[Flash Remit] ${variant} app uses ${firebaseFile} for ${packageName}`);

  return {
    ...config,
    name: isAdmin ? 'Flash Remit Admin' : 'Flash Remit',
    icon: './assets/flash-remit-icon.png',
    splash: {
      image: './assets/flash-remit-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#051630',
    },
    android: {
      ...config.android,
      package: packageName,
      googleServicesFile: firebaseFile,
    },
    extra: {
      ...config.extra,
      appVariant: variant,
    },
  };
};
