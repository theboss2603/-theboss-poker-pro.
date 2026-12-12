import React, { useState } from 'react';
import {
  SafeAreaView, ScrollView, Text,
  TouchableOpacity, View, StyleSheet
} from 'react-native';

export default function App() {
  const [position, setPosition] = useState('UTG');
  const [mode, setMode] = useState('PREFLOP');

  const ranges = {
    UTG: '77+, AJs+, KQs, AQo+',
    MP: '55+, ATs+, KJs+, QJs, AJo+, KQo',
    CO: '22+, A2s+, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+, QJo',
    BTN: '22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, 87s, A8o+, KTo+, QTo+, JTo',
    SB: 'Zavisi od stacku a akcie superov',
    BB: 'Zavisi od raisu a pot odds'
  };

  const button = (label, active, action) => (
    <TouchableOpacity
      key={label}
      onPress={action}
      style={[s.button, active && s.active]}>
      <Text style={[s.gold, active && s.dark]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.body}>
        <Text style={s.logo}>♠</Text>
        <Text style={s.title}>theBOSS</Text>
        <Text style={s.subtitle}>POKER PRO</Text>

        <View style={s.row}>
          {['PREFLOP', 'ALL-IN', 'EQUITY'].map(
            m => button(m, mode === m,
              () => setMode(m))
          )}
        </View>

        {mode === 'PREFLOP' ? (
          <View style={s.panel}>
            <Text style={s.heading}>Vyber poziciu</Text>
            <View style={s.row}>
              {Object.keys(ranges).map(
                p => button(p, position === p,
                  () => setPosition(p))
              )}
            </View>
            <Text style={s.heading}>
              Odporucane kombinacie
            </Text>
            <Text style={s.result}>
              {ranges[position]}
            </Text>
            <Text style={s.note}>
              Orientacne opening ranges.
              Zohladni stack a akciu superov.
            </Text>
          </View>
        ) : (
          <View style={s.panel}>
            <Text style={s.heading}>{mode}</Text>
            <Text style={s.note}>
              Kalkulacka bude doplnena.
            </Text>
          </View>
        )}

        <Text style={s.footer}>
          ♠ ♥ ♣ ♦
        </Text>
        <Text style={s.note}>
          theBOSS Poker PRO | Version 1.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#080808' },
  body: { padding: 22, paddingTop: 40 },
  logo: {
    color: '#D4AF37', fontSize: 85,
    textAlign: 'center'
  },
  title: {
    color: '#D4AF37', fontSize: 42,
    fontWeight: 'bold', textAlign: 'center'
  },
  subtitle: {
    color: '#FFFFFF', fontSize: 19,
    letterSpacing: 7, textAlign: 'center',
    marginBottom: 30
  },
  row: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center', gap: 8
  },
  button: {
    borderWidth: 1, borderColor: '#D4AF37',
    borderRadius: 9, padding: 13
  },
  active: { backgroundColor: '#D4AF37' },
  gold: { color: '#D4AF37', fontWeight: 'bold' },
  dark: { color: '#080808' },
  panel: {
    backgroundColor: '#151515',
    borderColor: '#D4AF37', borderWidth: 1,
    borderRadius: 16, padding: 18,
    marginTop: 25
  },
  heading: {
    color: '#D4AF37', fontSize: 19,
    fontWeight: 'bold', marginVertical: 18
  },
  result: {
    color: '#FFFFFF', fontSize: 23,
    lineHeight: 34
  },
  note: {
    color: '#AAAAAA', fontSize: 13,
    textAlign: 'center', marginTop: 20
  },
  footer: {
    color: '#D4AF37', fontSize: 32,
    textAlign: 'center', marginTop: 35
  }
});
