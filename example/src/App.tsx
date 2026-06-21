import { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, FlatList,
  PermissionsAndroid, Platform, Alert, ActivityIndicator,
  TouchableOpacity, Switch,
} from 'react-native';
import WifiScannerg11 from '../../src/index';
import type { WifiNetwork, WifiState } from '../../src/NativeWifiScannerg11';

function SignalBars({ rssi }: { rssi: number }) {
  const bars = rssi >= -50 ? 4 : rssi >= -60 ? 3 : rssi >= -70 ? 2 : 1;
  const color = bars >= 3 ? '#4CAF50' : bars === 2 ? '#FF9800' : '#F44336';
  return (
    <View style={styles.signalBars}>
      {[1, 2, 3, 4].map(i => (
        <View
          key={i}
          style={[
            styles.bar,
            { height: 4 + i * 4, backgroundColor: i <= bars ? color : '#ddd' },
          ]}
        />
      ))}
    </View>
  );
}

function SecurityBadge({ security }: { security: string }) {
  const isOpen = security === 'Open' || security === 'Unknown';
  return (
    <View style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeSecure]}>
      <Text style={styles.badgeText}>{isOpen ? '🔓' : '🔒'} {security}</Text>
    </View>
  );
}

export default function App() {
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [loading, setLoading] = useState(false);
  const [wifiEnabled, setWifiEnabled] = useState<boolean | null>(null);
  const [wifiState, setWifiState] = useState<WifiState | null>(null);
  const [connected, setConnected] = useState<WifiNetwork | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [listenerActive, setListenerActive] = useState(false);

  const checkWifi = async () => {
    try {
      const enabled = await WifiScannerg11.isWifiEnabled();
      setWifiEnabled(enabled);
    } catch { setWifiEnabled(null); }
  };

  const checkConnected = async () => {
    try {
      const net = await WifiScannerg11.getConnectedNetwork();
      setConnected(net);
    } catch { setConnected(null); }
  };

  // Feature 11: Poll WiFi state when listener is active
  useEffect(() => {
    checkWifi(); checkConnected();
  }, []);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (listenerActive) {
      // Start the native listener
      WifiScannerg11.startWifiStateListener().then(() => {
        // Poll getWifiState every 2 seconds to get detailed state
        interval = setInterval(async () => {
          try {
            const state = await WifiScannerg11.getWifiState();
            setWifiState(state);
            setWifiEnabled(state.enabled);
          } catch {}
        }, 2000);
      }).catch(() => setListenerActive(false));
    } else {
      WifiScannerg11.stopWifiStateListener().catch(() => {});
    }
    return () => {
      if (interval) clearInterval(interval);
      if (listenerActive) {
        WifiScannerg11.stopWifiStateListener().catch(() => {});
      }
    };
  }, [listenerActive]);

  const requestWifiPermission = async () => {
    if (Platform.OS !== 'android') return true;

    // Android 13+ (API 33): use NEARBY_WIFI_DEVICES for full WiFi scan
    const apiLevel = Platform.constants?.Version ?? 0;
    if (apiLevel >= 33) {
      const nearbyGranted = await PermissionsAndroid.request(
        'android.permission.NEARBY_WIFI_DEVICES' as any,
        {
          title: 'Permission Wi-Fi',
          message: "L'application a besoin d'accéder aux réseaux Wi-Fi à proximité pour les afficher.",
          buttonNeutral: 'Plus tard',
          buttonNegative: 'Annuler',
          buttonPositive: 'OK',
        },
      );
      if (nearbyGranted !== PermissionsAndroid.RESULTS.GRANTED) return false;
    }

    // Always request ACCESS_FINE_LOCATION (needed for RSSI + older Android versions)
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Permission de localisation',
        message: 'Le scan Wi-Fi nécessite la localisation.',
        buttonNeutral: 'Plus tard',
        buttonNegative: 'Annuler',
        buttonPositive: 'OK',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  };

  const handleScan = async () => {
    setLoading(true);
    const ok = await requestWifiPermission();
    if (!ok) {
      Alert.alert('Erreur', 'Permission refusée.');
      setLoading(false);
      return;
    }
    try {
      const results = await WifiScannerg11.startScan();
      setNetworks(results);
      setScanCount(c => c + 1);
      await checkConnected();
      await checkWifi();
    } catch (error: any) {
      Alert.alert('Erreur', error.message || 'Scan échoué.');
    } finally {
      setLoading(false);
    }
  };

  // Feature 12: Get cached results without new scan
  const handleGetCached = async () => {
    try {
      const results = await WifiScannerg11.getScanResults();
      setNetworks(results);
      Alert.alert('Résultats', `${results.length} réseau(x) en cache.`);
    } catch (error: any) {
      Alert.alert('Erreur', error.message || 'Aucun résultat en cache.');
    }
  };

  const renderNetwork = ({ item }: { item: WifiNetwork }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <SignalBars rssi={item.rssi} />
        <View style={styles.cardInfo}>
          <Text style={styles.ssid}>{item.SSID || '[Réseau masqué]'}</Text>
          <Text style={styles.sub}>{item.signalStrength} · {item.rssi} dBm</Text>
        </View>
        <SecurityBadge security={item.security} />
      </View>
      <View style={styles.cardDetails}>
        <DetailRow label="BSSID" value={item.BSSID} />
        <DetailRow label="Fréquence" value={item.frequencyLabel} />
        <DetailRow label="Canal" value={String(item.channel)} />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scanner Wi-Fi G11</Text>

      {/* WiFi Status */}
      <View style={styles.statusRow}>
        <Text style={styles.statusIcon}>{wifiEnabled ? '📶' : '📵'}</Text>
        <Text style={styles.statusText}>
          Wi-Fi: {wifiState ? wifiState.label : wifiEnabled === null ? '...' : wifiEnabled ? 'Activé' : 'Désactivé'}
        </Text>
      </View>

      {/* Feature 11: WiFi State Listener Toggle */}
      <View style={styles.listenerRow}>
        <Text style={styles.listenerLabel}>📡 Moniteur Wi-Fi</Text>
        <Switch
          value={listenerActive}
          onValueChange={setListenerActive}
          trackColor={{ false: '#ccc', true: '#81d4fa' }}
          thumbColor={listenerActive ? '#1976d2' : '#f4f3f4'}
        />
      </View>

      {/* Connected Network */}
      {connected && (
        <View style={styles.connectedCard}>
          <Text style={styles.connectedLabel}>Connecté à</Text>
          <Text style={styles.connectedSSID}>{connected.SSID}</Text>
          <Text style={styles.connectedDetail}>
            {connected.signalStrength} · {connected.frequencyLabel} · {connected.security}
          </Text>
        </View>
      )}

      {/* Scan Buttons */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.scanBtn, loading && styles.scanBtnDisabled]}
          onPress={handleScan}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.scanBtnText}>🔍 Lancer le Scan</Text>
          )}
        </TouchableOpacity>

        {/* Feature 12: Get cached results */}
        <TouchableOpacity style={styles.cacheBtn} onPress={handleGetCached}>
          <Text style={styles.cacheBtnText}>📋 Cache</Text>
        </TouchableOpacity>
      </View>

      {/* Results Header */}
      {networks.length > 0 && (
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsTitle}>{networks.length} réseau(x) détecté(s)</Text>
          <Text style={styles.resultsCount}>Scan #{scanCount}</Text>
        </View>
      )}

      {/* Network List (already sorted by signal strength) */}
      <FlatList
        data={networks}
        keyExtractor={(item, i) => item.BSSID || `hidden-${i}`}
        renderItem={renderNetwork}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>Appuyez sur le bouton pour scanner</Text>
          ) : undefined
        }
      />
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 50, paddingHorizontal: 16, backgroundColor: '#f0f2f5' },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 12, color: '#1a1a2e' },

  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  statusIcon: { fontSize: 18, marginRight: 6 },
  statusText: { fontSize: 15, color: '#555' },

  connectedCard: {
    backgroundColor: '#e8f5e9', padding: 14, borderRadius: 12, marginBottom: 14,
    borderWidth: 1, borderColor: '#c8e6c9',
  },
  connectedLabel: { fontSize: 11, color: '#2e7d32', fontWeight: '600', textTransform: 'uppercase' },
  connectedSSID: { fontSize: 18, fontWeight: '700', color: '#1b5e20' },
  connectedDetail: { fontSize: 13, color: '#388e3c', marginTop: 2 },

  scanBtn: {
    backgroundColor: '#3f51b5', paddingVertical: 14, borderRadius: 12,
    alignItems: 'center', elevation: 3, flex: 1,
  },
  scanBtnDisabled: { backgroundColor: '#9fa8da' },
  scanBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  buttonRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  cacheBtn: {
    backgroundColor: '#43a047', paddingVertical: 14, borderRadius: 12,
    alignItems: 'center', elevation: 3, paddingHorizontal: 16,
  },
  cacheBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  listenerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#e3f2fd', padding: 12, borderRadius: 10, marginBottom: 12,
  },
  listenerLabel: { fontSize: 14, fontWeight: '600', color: '#1565c0' },

  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, paddingHorizontal: 4 },
  resultsTitle: { fontSize: 15, fontWeight: '600', color: '#333' },
  resultsCount: { fontSize: 13, color: '#888' },

  list: { paddingBottom: 30 },
  empty: { textAlign: 'center', color: '#999', marginTop: 40, fontSize: 15 },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardInfo: { flex: 1, marginLeft: 10 },
  ssid: { fontSize: 16, fontWeight: '700', color: '#1a1a2e' },
  sub: { fontSize: 13, color: '#666', marginTop: 2 },

  signalBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 5, borderRadius: 2 },

  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeOpen: { backgroundColor: '#fff3e0' },
  badgeSecure: { backgroundColor: '#e3f2fd' },
  badgeText: { fontSize: 12, fontWeight: '600' },

  cardDetails: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#eee', paddingTop: 8 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  detailLabel: { fontSize: 13, color: '#888' },
  detailValue: { fontSize: 13, color: '#333', fontWeight: '500' },
});
