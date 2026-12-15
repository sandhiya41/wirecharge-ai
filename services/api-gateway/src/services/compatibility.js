/**
 * WireCharge AI - Compatibility Checking Engine
 * =============================================
 * Verifies EV <-> Charging Infrastructure compatibility across:
 *   1. Dynamic wireless charging compatible
 *   2. Static wireless charging compatible
 *   3. Conventional charging only
 *   4. Compatibility information unavailable
 */

const COMPATIBILITY_LABELS = {
  dynamic_and_static: 'Dynamic wireless charging compatible',
  static_only: 'Static wireless charging compatible',
  conventional_only: 'Conventional charging only',
  unknown: 'Compatibility information unavailable',
};

const VEHICLE_CATEGORY_PROFILES = {
  'Electric Car': {
    typicalMaxPowerKw: 150,
    defaultWeightKg: 1850,
    supportedModes: ['dynamic_wireless', 'static_wireless', 'conventional'],
  },
  'Electric Bike': {
    typicalMaxPowerKw: 6.6,
    defaultWeightKg: 135,
    supportedModes: ['static_wireless', 'conventional'],
  },
  'Electric Scooter': {
    typicalMaxPowerKw: 2.2,
    defaultWeightKg: 26,
    supportedModes: ['static_wireless', 'conventional'],
  },
  'Electric Bus': {
    typicalMaxPowerKw: 250,
    defaultWeightKg: 14200,
    supportedModes: ['dynamic_wireless', 'static_wireless', 'conventional'],
  },
  'Electric Van': {
    typicalMaxPowerKw: 110,
    defaultWeightKg: 2850,
    supportedModes: ['dynamic_wireless', 'static_wireless', 'conventional'],
  },
  'Commercial EV': {
    typicalMaxPowerKw: 350,
    defaultWeightKg: 9800,
    supportedModes: ['dynamic_wireless', 'static_wireless', 'conventional'],
  },
};

function getCompatibilityLabel(code) {
  return COMPATIBILITY_LABELS[code] || COMPATIBILITY_LABELS.unknown;
}

function checkVehicleCompatibility(vehicle) {
  const compatCode = vehicle.wireless_compatibility || 'unknown';
  const label = getCompatibilityLabel(compatCode);
  const standards = Array.isArray(vehicle.supported_standards)
    ? vehicle.supported_standards
    : JSON.parse(vehicle.supported_standards || '[]');

  const supportsDynamic = compatCode === 'dynamic_and_static';
  const supportsStatic = compatCode === 'dynamic_and_static' || compatCode === 'static_only';
  const supportsConventional = true; // Universal fallback when physical coupler/adapter is verified

  let advisory = '';
  if (compatCode === 'dynamic_and_static') {
    advisory = 'Equipped with dual-mode inductive receiver coil (SAE J2954 / IPT-Dynamic) + wired fast-charge port.';
  } else if (compatCode === 'static_only') {
    advisory = 'Supports stationary resonant wireless pad charging and standard wired charging; not equipped for dynamic highway coil pickup.';
  } else if (compatCode === 'conventional_only') {
    advisory = 'No wireless inductive receiver detected. Restricted to conventional wired charging stations.';
  } else {
    advisory = 'Wireless hardware telemetry unverified. Platform restricts sessions to verified conventional stations until hardware inspection.';
  }

  return {
    vehicleId: vehicle.id,
    vehicleName: vehicle.vehicle_name,
    category: vehicle.category,
    wirelessCompatibilityCode: compatCode,
    compatibilityStatus: label,
    supportsDynamicWireless: supportsDynamic,
    supportsStaticWireless: supportsStatic,
    supportsConventional,
    supportedStandards: standards,
    maxChargingPowerKw: Number(vehicle.max_charging_power_kw),
    advisory,
  };
}

function checkVehicleStationCompatibility(vehicle, station) {
  const vehicleCompat = checkVehicleCompatibility(vehicle);
  const stationCategories = Array.isArray(station.supported_categories)
    ? station.supported_categories
    : JSON.parse(station.supported_categories || '[]');
  const stationStandards = Array.isArray(station.supported_standards)
    ? station.supported_standards
    : JSON.parse(station.supported_standards || '[]');

  const categorySupported = stationCategories.includes(vehicle.category);
  let modeSupported = false;
  let reason = '';

  if (!categorySupported) {
    return {
      compatible: false,
      compatibilityStatus: vehicleCompat.compatibilityStatus,
      effectiveMaxPowerKw: 0,
      reason: `Station "${station.name}" does not support vehicle category "${vehicle.category}".`,
    };
  }

  if (station.charging_mode === 'dynamic_wireless') {
    modeSupported = vehicleCompat.supportsDynamicWireless;
    reason = modeSupported
      ? 'Vehicle receiver coil is certified for Dynamic Wireless Road charging.'
      : `Incompatible: Vehicle is classified as "${vehicleCompat.compatibilityStatus}" and cannot use Dynamic Wireless Roads.`;
  } else if (station.charging_mode === 'static_wireless') {
    modeSupported = vehicleCompat.supportsStaticWireless;
    reason = modeSupported
      ? 'Vehicle inductive pad matches Static Wireless Pad specifications.'
      : `Incompatible: Vehicle is classified as "${vehicleCompat.compatibilityStatus}" and lacks a wireless charging pad receiver.`;
  } else {
    modeSupported = true;
    reason = 'Compatible with Conventional EV charging infrastructure.';
  }

  const vehicleStds = vehicleCompat.supportedStandards;
  const standardMatch =
    stationStandards.length === 0 ||
    vehicleStds.length === 0 ||
    vehicleStds.some((s) => stationStandards.includes(s));

  const effectiveMaxPowerKw = Number(
    Math.min(Number(vehicle.max_charging_power_kw), Number(station.max_power_kw)).toFixed(2)
  );

  return {
    compatible: categorySupported && modeSupported,
    standardVerified: standardMatch,
    compatibilityStatus: vehicleCompat.compatibilityStatus,
    effectiveMaxPowerKw: modeSupported ? effectiveMaxPowerKw : 0,
    stationMode: station.charging_mode,
    reason: !standardMatch && modeSupported
      ? `${reason} (Adapter recommended for ${stationStandards.join('/')})`
      : reason,
  };
}

module.exports = {
  COMPATIBILITY_LABELS,
  VEHICLE_CATEGORY_PROFILES,
  getCompatibilityLabel,
  checkVehicleCompatibility,
  checkVehicleStationCompatibility,
};
