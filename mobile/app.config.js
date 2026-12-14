const fs = require('fs');

module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT === 'admin' ? 'admin' : 'customer';
  const isAdmin = variant === 'admin';
  const packageName = isAdmin ? 'com.flashremit.adminapp' : 'com.flashremit.mobile';
  const firebaseFile = isAdmin ? './google-services.admin.json' : './google-services.customer.json';
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ||
    (fs.existsSync(firebaseFile) ? firebaseFile : undefined);

  return {
    ...config,
    name: isAdmin ? 'Flash Remit Admin' : 'Flash Remit',
    android: {
      ...config.android,
      package: packageName,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    extra: {
      ...config.extra,
      appVariant: variant,
    },
  };
};
