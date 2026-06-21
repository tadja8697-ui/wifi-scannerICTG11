import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface WifiNetwork {
  SSID: string;
  BSSID: string;
  rssi: number;
  frequency: number;
  frequencyLabel: string;
  channel: number;
  capabilities: string;
  security: string;
  signalStrength: string;
}

export interface WifiState {
  state: number;
  enabled: boolean;
  label: string;
}

export interface Spec extends TurboModule {
  startScan(): Promise<WifiNetwork[]>;
  getConnectedNetwork(): Promise<WifiNetwork | null>;
  isWifiEnabled(): Promise<boolean>;
  startWifiStateListener(): Promise<boolean>;
  stopWifiStateListener(): Promise<boolean>;
  getWifiState(): Promise<WifiState>;
  getScanResults(): Promise<WifiNetwork[]>;
}

export default TurboModuleRegistry.getEnforcing<Spec>(
  'WifiScannerg11'
) as Spec;

export function getSignalStrengthLabel(rssi: number): string {
  if (rssi >= -50) return 'Excellent';
  if (rssi >= -60) return 'Good';
  if (rssi >= -70) return 'Fair';
  return 'Weak';
}

export function getSignalBars(rssi: number): number {
  if (rssi >= -50) return 4;
  if (rssi >= -60) return 3;
  if (rssi >= -70) return 2;
  return 1;
}
