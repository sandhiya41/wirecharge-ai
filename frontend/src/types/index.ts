export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  phone?: string;
  city?: string;
  avatarColor?: string;
  createdAt?: string;
}

export type VehicleCategory =
  | 'Electric Car'
  | 'Electric Bike'
  | 'Electric Scooter'
  | 'Electric Bus'
  | 'Electric Van'
  | 'Commercial EV';

export type WirelessCompatibility =
  | 'dynamic_and_static'
  | 'static_only'
  | 'conventional_only'
  | 'unknown';

export type ChargingMode = 'dynamic_wireless' | 'static_wireless' | 'conventional';

export interface Vehicle {
  id: string;
  userId: string;
  vehicleName: string;
  manufacturer: string;
  model: string;
  category: VehicleCategory;
  registrationId: string;
  batteryCapacityKwh: number;
  currentBatteryPct: number;
  maxChargingPowerKw: number;
  wirelessCompatibility: WirelessCompatibility;
  compatibilityLabel: string;
  compatibilityDetails: {
    supportsDynamicWireless: boolean;
    supportsStaticWireless: boolean;
    supportsConventional: boolean;
    advisory: string;
  };
  supportedStandards: string[];
  curbWeightKg: number;
  createdAt?: string;
}

export interface ChargingStation {
  id: string;
  stationCode: string;
  name: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  chargingMode: ChargingMode;
  maxPowerKw: number;
  tariffPerKwh: number;
  totalSlots: number;
  availableSlots: number;
  supportedCategories: VehicleCategory[];
  supportedStandards: string[];
  roadLengthKm: number;
  status: 'online' | 'busy' | 'maintenance';
  efficiencyRating: number;
}

export interface ChargingSession {
  id: string;
  user_id: string;
  vehicle_id: string;
  station_id: string;
  charging_mode: ChargingMode;
  status: 'active' | 'completed' | 'aborted';
  start_battery_pct: number;
  current_battery_pct: number;
  current_power_kw: number;
  vehicle_speed_kmh: number;
  efficiency_pct: number;
  energy_transferred_kwh: number;
  estimated_cost_usd: number;
  duration_seconds: number;
  road_segment_id: string;
  pad_status: string;
  is_simulated: number;
  started_at: string;
  ended_at?: string;
  vehicle_name: string;
  category: VehicleCategory;
  battery_capacity_kwh: number;
  station_name: string;
  station_city: string;
  tariff_per_kwh: number;
  road_length_km?: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  is_read: number;
  created_at: string;
}

export interface BillingTransaction {
  id: string;
  session_ref: string;
  vehicle_name: string;
  registration_id: string;
  station_name: string;
  station_city: string;
  charging_mode: ChargingMode;
  energy_transferred_kwh: number;
  duration_seconds: number;
  tariff_per_kwh: number;
  amount_usd: number;
  payment_status: string;
  created_at: string;
}
