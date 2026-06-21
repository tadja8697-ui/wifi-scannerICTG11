import WifiScannerg11 from './NativeWifiScannerg11';

export default WifiScannerg11;

export type { WifiNetwork, WifiState } from './NativeWifiScannerg11';
export { getSignalStrengthLabel, getSignalBars } from './NativeWifiScannerg11';

export function startScan() {
  return WifiScannerg11.startScan();
}

export function getConnectedNetwork() {
  return WifiScannerg11.getConnectedNetwork();
}

export function isWifiEnabled() {
  return WifiScannerg11.isWifiEnabled();
}

export function startWifiStateListener() {
  return WifiScannerg11.startWifiStateListener();
}

export function stopWifiStateListener() {
  return WifiScannerg11.stopWifiStateListener();
}

export function getWifiState() {
  return WifiScannerg11.getWifiState();
}

export function getScanResults() {
  return WifiScannerg11.getScanResults();
}
