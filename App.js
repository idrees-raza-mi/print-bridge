import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Linking from 'expo-linking';
import TcpSocket from 'react-native-tcp-socket';

const PRINTER_IP   = '192.168.0.104';
const PRINTER_PORT = 9100;

export default function App() {
  const [status, setStatus]   = useState('Ready');
  const [lastJob, setLastJob] = useState(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      handlePrintRequest(url);
    });
    Linking.getInitialURL().then(url => {
      if (url) handlePrintRequest(url);
    });
    return () => sub.remove();
  }, []);

  const handlePrintRequest = (url) => {
    try {
      const parsed = Linking.parse(url);
      const { name, email, credit, currency, date } = parsed.queryParams;
      if (!name || !credit) {
        setStatus('Error: Missing print data');
        setIsError(true);
        return;
      }
      const job = { name, email, credit, currency, date };
      setLastJob(job);
      setIsError(false);
      printReceipt(job);
    } catch (err) {
      setStatus('Error: ' + err.message);
      setIsError(true);
    }
  };

  const printReceipt = ({ name, email, credit, currency, date }) => {
    setStatus('Connecting to printer...');

    const ESC  = '\x1B';
    const GS   = '\x1D';
    const LF   = '\x0A';
    const INIT = ESC + '@';
    const BOLD_ON      = ESC + 'E' + '\x01';
    const BOLD_OFF     = ESC + 'E' + '\x00';
    const ALIGN_CENTER = ESC + 'a' + '\x01';
    const ALIGN_LEFT   = ESC + 'a' + '\x00';
    const FONT_LARGE   = GS  + '!' + '\x11';
    const FONT_NORMAL  = GS  + '!' + '\x00';
    const CUT = GS + 'V' + '\x41' + '\x00';
    const DIVIDER = '--------------------------------';

    const receipt =
      INIT +
      ALIGN_CENTER +
      BOLD_ON + 'STORE CREDIT RECEIPT' + BOLD_OFF + LF +
      DIVIDER + LF +
      ALIGN_LEFT +
      'Date    : ' + (date || new Date().toLocaleString()) + LF +
      DIVIDER + LF +
      'Customer: ' + name  + LF +
      'Email   : ' + (email || '') + LF +
      DIVIDER + LF +
      ALIGN_CENTER +
      BOLD_ON + FONT_LARGE +
      '$' + credit + ' ' + (currency || 'USD') + LF +
      FONT_NORMAL + BOLD_OFF +
      'Store Credit Balance' + LF +
      DIVIDER + LF +
      'Thank you for shopping with us!' + LF +
      LF + LF + LF +
      CUT;

    const client = TcpSocket.createConnection(
      { host: PRINTER_IP, port: PRINTER_PORT, tls: false },
      () => {
        setStatus('Sending receipt...');
        client.write(receipt, 'binary', () => {
          client.destroy();
          setStatus('Printed successfully');
          setIsError(false);
          setTimeout(() => {
            Linking.openURL('shopifypos://').catch(() => {});
          }, 1500);
        });
      }
    );

    client.on('error', (err) => {
      setStatus('Printer error: ' + err.message);
      setIsError(true);
      client.destroy();
    });

    client.on('timeout', () => {
      setStatus('Connection timed out - check printer IP and WiFi');
      setIsError(true);
      client.destroy();
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>PrintBridge</Text>
      <Text style={styles.subtitle}>by Devjour</Text>
      <View style={[styles.statusBox, isError ? styles.statusError : styles.statusOk]}>
        <Text style={styles.statusText}>{status}</Text>
      </View>
      {lastJob && (
        <View style={styles.jobCard}>
          <Text style={styles.jobTitle}>Last Print Job</Text>
          <Text style={styles.jobRow}>Customer : {lastJob.name}</Text>
          <Text style={styles.jobRow}>Email    : {lastJob.email}</Text>
          <Text style={styles.jobRow}>Credit   : ${lastJob.credit} {lastJob.currency}</Text>
          <Text style={styles.jobRow}>Date     : {lastJob.date}</Text>
        </View>
      )}
      <TouchableOpacity
        style={styles.testBtn}
        onPress={() => handlePrintRequest(
          'printreceipt://print?name=Test%20Customer&email=test%40test.com&credit=50.00&currency=USD&date=Test%20Print'
        )}
      >
        <Text style={styles.testBtnText}>Test Print</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>Printer: {PRINTER_IP}:{PRINTER_PORT}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f0f0', padding: 24 },
  title: { fontSize: 32, fontWeight: '800', color: '#1a1a1a' },
  subtitle: { fontSize: 13, color: '#999', marginBottom: 24 },
  statusBox: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10, marginBottom: 20, width: '100%', alignItems: 'center' },
  statusOk: { backgroundColor: '#d4edda' },
  statusError: { backgroundColor: '#f8d7da' },
  statusText: { fontSize: 15, fontWeight: '600', color: '#333' },
  jobCard: { backgroundColor: '#fff', padding: 18, borderRadius: 12, width: '100%', marginBottom: 20, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, elevation: 3 },
  jobTitle: { fontWeight: '700', fontSize: 15, marginBottom: 10, color: '#222' },
  jobRow: { fontSize: 13, color: '#555', marginBottom: 4 },
  testBtn: { backgroundColor: '#333', paddingVertical: 12, paddingHorizontal: 32, borderRadius: 8, marginBottom: 16 },
  testBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  hint: { fontSize: 11, color: '#aaa' },
});
