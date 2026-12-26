import trainingData from './trainingData';import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView, ScrollView, Text,
  View, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, Animated,
  ImageBackground, Modal, Platform, AppState
} from 'react-native';
import { deck, calculateEquity, bestHand } from './poker';
import { useAudioPlayer } from 'expo-audio';
import { useIAP, getAvailablePurchases, finishTransaction } from 'expo-iap';
import mobileAds, { AdsConsent, BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
const SKU = { PREMIUM: 'thinkpoker_premium', PRO: 'thinkpoker_pro' };
const TEST_ADS = true; // Keep true until internal testing is complete.
const GOLD = '#D4AF37';

const ranges = {
  UTG: '77+, AJs+, KQs, AQo+',
  MP: '55+, ATs+, KJs+, QJs, AJo+, KQo',
  CO: '22+, A2s+, K9s+, Q9s+, J9s+, T9s, ATo+, KJo+, QJo',
  BTN: '22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, 87s, A8o+, KTo+, QTo+, JTo',
  SB: 'Depends on stack size and opponents actions',
  BB: 'Depends on raise size and pot odds'
};

const symbols = {
  s: '♠', h: '♥', d: '♦', c: '♣'
};

function cardName(c) {
  return c[0].replace('T', '10') + symbols[c[1]];
}

export default function App() {
  const [mode, setMode] = useState('EQUITY');
  // Production entitlement must come from verified Google Play purchases.
  const [plan, setPlan] = useState('FREE');
  const [demo, setDemo] = useState(false);
  const [upgrade, setUpgrade] = useState(null);
  const [storeMessage, setStoreMessage] = useState('');
  const [ownershipReady, setOwnershipReady] = useState(false);
  const [adsReady, setAdsReady] = useState(false);
  const [privacyRequired, setPrivacyRequired] = useState(false);
  const [buying, setBuying] = useState(false);
  const purchased = p => p.purchaseState === 'purchased' && !!p.purchaseToken && Object.values(SKU).includes(p.productId);
  const restore = async () => {
    try {
      const owned = (await getAvailablePurchases()).filter(purchased);
      for (const p of owned) {
        if (!p.isAcknowledgedAndroid) await finishTransaction({purchase: p, isConsumable: false});
      }
      setPlan(owned.some(p => p.productId === SKU.PRO) ? 'PRO' : owned.some(p => p.productId === SKU.PREMIUM) ? 'PREMIUM' : 'FREE');
      setOwnershipReady(true);
      setStoreMessage('Purchases checked.');
    } catch (e) { setStoreMessage('Unable to check purchases: ' + e.message); }
  };
  const {connected, products, fetchProducts, requestPurchase} = useIAP({
    onPurchaseSuccess: async p => {
      try {
        if (!purchased(p)) { setStoreMessage('Purchase pending or unavailable.'); return; }
        // Internal test only: production requires server-side token verification.
        await finishTransaction({purchase: p, isConsumable: false});
        await restore();
      } catch (e) { setStoreMessage(e.message); }
      finally { setBuying(false); }
    },
    onPurchaseError: e => { setBuying(false); setStoreMessage(e.message || 'Purchase cancelled.'); }
  });
  useEffect(() => {
    if (!connected || Platform.OS !== 'android') return;
    fetchProducts({skus: Object.values(SKU), type: 'in-app'}).catch(e => setStoreMessage(e.message));
    restore();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') restore(); });
    return () => sub.remove();
  }, [connected]);
  const buy = async p => {
    if (buying || !connected || !products.some(x => x.id === SKU[p])) { setStoreMessage('Product not available yet.'); return; }
    setBuying(true);
    try { await requestPurchase({request: {google: {skus: [SKU[p]]}}, type: 'in-app'}); }
    catch (e) { setBuying(false); setStoreMessage(e.message); }
  };
  const updateConsent = async (privacy = false) => {
    try {
      if (privacy) await AdsConsent.showPrivacyOptionsForm();
      else await AdsConsent.gatherConsent();
      const info = await AdsConsent.getConsentInfo();
      setPrivacyRequired(info.privacyOptionsRequirementStatus === 'REQUIRED');
      setAdsReady(false);
      if (info.canRequestAds) { await mobileAds().initialize(); setAdsReady(true); }
    } catch (e) { setAdsReady(false); }
  };
  useEffect(() => { if (ownershipReady && plan === 'FREE' && Platform.OS === 'android') updateConsent(); }, [ownershipReady, plan]);

  const canAccess = (required) => ({FREE: 0, PREMIUM: 1, PRO: 2}[demo ? 'PRO' : plan] >= {FREE: 0, PREMIUM: 1, PRO: 2}[required]);
  const guard = (required, action) => {
    if (!canAccess(required)) { setUpgrade(required); return; }
    action();
  };
  const [position, setPosition] = useState('UTG');
  const [opponents, setOpponents] = useState(1);
  const [stage, setStage] = useState(0);
  const [cards, setCards] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
const [blink, setBlink] = useState(true);
const player = useAudioPlayer(require('./intro.mp3'));
const [muted, setMuted] = useState(false);
const [level, setLevel] = useState('BEGINNER');
const [question, setQuestion] = useState(0);
const [answer, setAnswer] = useState(null);
const [score, setScore] = useState(0);
const [total, setTotal] = useState(0);
  const feedbackScale = useRef(new Animated.Value(0)).current;
const feedbackShine = useRef(new Animated.Value(0)).current;

useEffect(() => {
  if (answer === null || mode !== 'TRAINING') return;

  feedbackScale.setValue(0);
  feedbackShine.setValue(0);

  const animation = Animated.parallel([
    Animated.spring(feedbackScale, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true
    }),
    Animated.timing(feedbackShine, {
      toValue: 1,
      duration: 1800,
      useNativeDriver: true
    })
  ]);

  animation.start();
  return () => animation.stop();
}, [answer, mode]);
  const questionBank = {
  BEGINNER: [
    ['A♠ A♥', 1, 85],
    ['K♠ K♥', 1, 82],
    ['Q♠ Q♥', 1, 80],
    ['J♠ J♥', 1, 77],
    ['T♠ T♥', 1, 75],
    ['9♠ 9♥', 1, 72],
    ['8♠ 8♥', 1, 69],
    ['7♠ 7♥', 1, 66],
    ['6♠ 6♥', 1, 63],
    ['5♠ 5♥', 1, 60],
    ['A♠ K♠', 1, 67],
    ['A♠ Q♠', 1, 66],
    ['A♠ J♥', 1, 63],
    ['K♠ Q♠', 1, 63],
    ['7♠ 2♥', 1, 35]
  ],
  ADVANCED: [
    ['A♠ A♥', 2, 73],
    ['K♠ K♥', 2, 69],
    ['Q♠ Q♥', 2, 65],
    ['J♠ J♥', 2, 61],
    ['T♠ T♥', 2, 58],
    ['9♠ 9♥', 2, 54],
    ['8♠ 8♥', 2, 50],
    ['7♠ 7♥', 2, 46],
    ['6♠ 6♥', 2, 43],
    ['5♠ 5♥', 2, 40],
    ['A♠ K♠', 2, 51],
    ['A♠ Q♠', 2, 49],
    ['A♠ J♠', 2, 47],
    ['K♠ Q♠', 2, 46],
    ['7♠ 2♥', 2, 19]
  ],
  PRO: [
    ['A♠ A♥', 3, 64],
    ['A♠ A♥', 4, 56],
    ['K♠ K♥', 3, 58],
    ['K♠ K♥', 4, 49],
    ['Q♠ Q♥', 3, 53],
    ['Q♠ Q♥', 4, 44],
    ['J♠ J♥', 3, 49],
    ['J♠ J♥', 4, 40],
    ['T♠ T♥', 3, 45],
    ['T♠ T♥', 4, 36],
    ['9♠ 9♥', 3, 41],
    ['8♠ 8♥', 4, 29],
    ['7♠ 7♥', 3, 34],
    ['6♠ 6♥', 4, 24],
    ['A♠ K♠', 3, 41],
    ['A♠ K♠', 4, 35],
    ['A♠ Q♠', 3, 39],
    ['A♠ J♠', 4, 31],
    ['K♠ Q♠', 3, 37],
    ['7♠ 2♥', 4, 10]
  ]
};

const makeRound = (selectedLevel) => {
  const pool = [...trainingData[selectedLevel]];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, 10).map(([hand, opponents, correct, stage, board]) => {
    const candidates = [];

for (let v = 0; v <= 100; v++) {
  const distance = Math.abs(v - correct);
  if (distance >= 5 && distance <= 20) {
    candidates.push(v);
  }
}

const options = [correct];

while (options.length < 3) {
  const i = Math.floor(Math.random() * candidates.length);
  options.push(candidates.splice(i, 1)[0]);
}

for (let i = options.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [options[i], options[j]] = [options[j], options[i]];
}

return {
  hand,
  opponents,
  correct,
  stage,
  board,
  options
};
  });
};

const [trainingQuestions, setTrainingQuestions] =
  useState(() => makeRound('BEGINNER'));
  const checkAnswer = (value) => {
if (answer !== null || total >= 10) return;
  setAnswer(value);
  setTotal(t => t + 1);
  if (value === trainingQuestions[question].correct) {
    setScore(s => s + 1);
  }
};
useEffect(() => {
  if (mode !== 'TRAINING' ||
      answer === null || total >= 10) return;

  const timer = setTimeout(() => {
    setAnswer(null);
    setQuestion(q => q + 1);
  }, 3000);

  return () => clearTimeout(timer);
}, [answer, total, mode, level, trainingQuestions]);
const nextQuestion = () => {
  if (total >= 10) return;
  setAnswer(null);
  setQuestion(q => (q + 1) % trainingQuestions.length);
};
const toggleSound = () => {
  player.muted = !muted;
  setMuted(!muted);
};
useEffect(() => {
  player.play();
}, []);
useEffect(() => {
  const timer = setInterval(() => {
    setBlink(v => !v);
  }, 600);
  return () => clearInterval(timer);
}, []);
const shine = useRef(new Animated.Value(0)).current;

useEffect(() => {
  const animation = Animated.loop(
    Animated.sequence([
      Animated.timing(shine, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: false
      }),
      Animated.timing(shine, {
        toValue: 0,
        duration: 1500,
        useNativeDriver: false
      })
    ])
  );
  animation.start();
  return () => animation.stop();
}, [shine]);  const needed = 2 + stage;

  function reset() {
    setCards([]);
    setResult(null);
    setError('');
  }

  function selectCard(c) {
    if (busy) return;
    setResult(null);
    setError('');
    if (cards.includes(c)) {
      setCards(cards.filter(x => x !== c));
    } else if (cards.length < needed) {
      setCards([...cards, c]);
    }
  }

  function calculate() {
    if (busy || cards.length !== needed) return;
    if (mode === 'EQUITY' && stage !== 0 && !canAccess(stage === 5 ? 'PRO' : 'PREMIUM')) { setUpgrade(stage === 5 ? 'PRO' : 'PREMIUM'); return; }
    setBusy(true);
    setError('');
    setResult(null);

    setTimeout(() => {
      try {
        const r = calculateEquity(
          cards.slice(0, 2),
          cards.slice(2),
          opponents,
          3000
        );
        setResult(r);
      } catch (e) {
        setError(e.message);
      } finally {
        setBusy(false);
      }
    }, 100);
  }
  const btn = (label, active, action) => (
  <Animated.View key={label} style={[
    s.button,
    label === 'TRAINING' && !active && {
  borderColor: '#FFD700',
  backgroundColor: shine.interpolate({
    inputRange: [0, 1],
    outputRange: ['#302000', '#B8860B']
  }),
  transform: [{
    scale: shine.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.06]
    })
  }],
  elevation: 8
},
    mode === 'TRAINING' &&
total > 0 && total < 10 &&
['BEGINNER', 'ADVANCED', 'PRO'].includes(label.replace(' 🔒', '')) &&
label !== level && {opacity: 0.3},
    active && s.active,
    active && {
      backgroundColor: shine.interpolate({
        inputRange: [0, 1],
        outputRange: ['#D4AF37', '#FFF4B0']
      })
    }
  ]}>
    <TouchableOpacity
      disabled={busy || (
  mode === 'TRAINING' &&
  total > 0 && total < 10 &&
  ['BEGINNER', 'ADVANCED', 'PRO'].includes(label.replace(' 🔒', ''))
)}
      onPress={action}>
      <Text style={[
        s.gold, active && s.dark
      ]}>{label}</Text>
    </TouchableOpacity>
  </Animated.View>
);

  return (
    <SafeAreaView style={s.screen}>
  <ImageBackground
    source={require('./backround.png.png')}
    style={{flex: 1}}
    resizeMode="cover"
  >
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={s.body}>
      <TouchableOpacity
  onPress={toggleSound}
  style={{
    position: 'absolute',
    top: 50,
    right: 12,
    zIndex: 99,
    backgroundColor: '#101010',
    borderColor: '#D4AF37',
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 8
  }}>
  <Text style={{
    color: '#FFD700',
    fontSize: 18
  }}>
    {muted ? '🔇' : '🔊'}
  </Text>
</TouchableOpacity>
       <Animated.Text style={[s.title, {
  fontSize: 36,
  fontWeight: '900',
  letterSpacing: 1,
  marginTop: 40,
  color: shine.interpolate({
    inputRange: [0, 1],
    outputRange: ['#D4AF37', '#FFF4B0']
  }),
  textShadowColor: '#B8860B',
  textShadowRadius: 6,
  textShadowOffset: {width: 1, height: 3}
}]}>
  thinkPOKER
</Animated.Text>
    <Animated.Text style={{
  fontSize: 13,
  textAlign: 'center',
  fontWeight: 'bold',
  letterSpacing: 2,
  marginBottom: 8,
  color: shine.interpolate({
    inputRange: [0, 1],
    outputRange: ['#D4AF37', '#FFF4B0']
  })
}}>
  your poker angel
</Animated.Text>
<Text style={{
  fontSize: 14,
  textAlign: 'center',
  marginBottom: 15,
  fontWeight: '600'
}}>
  {'Know your odds, play with confidence'.split('').map((c, i, a) => (
    <Animated.Text key={i} style={{
      color: shine.interpolate({
        inputRange: [i / a.length - 0.15, i / a.length, i / a.length + 0.15],
        outputRange: ['#C8C8C8', '#FFFFFF', '#C8C8C8'],extrapolate: 'clamp'
      }),
      textShadowColor: '#FFFFFF',
      textShadowRadius: 5,
      textShadowOffset: {width: 0, height: 0}
    }}>{c}</Animated.Text>
  ))}
</Text>
 <Text style={s.heading}>{demo ? 'PRO DEMO · NO PURCHASE' : plan}</Text>
{demo && btn('EXIT DEMO', false, () => { setDemo(false); setMode('EQUITY'); setStage(0); reset(); setLevel('BEGINNER'); setTrainingQuestions(makeRound('BEGINNER')); setQuestion(0); setScore(0); setTotal(0); setAnswer(null); })}
<View style={s.row}>{btn('UPGRADE', false, () => setUpgrade('PREMIUM'))}</View>
<View style={s.row}>
                {['EQUITY', 'PREFLOP', 'TRAINING'].map(
          m => btn(m + (m === 'PREFLOP' && !canAccess('PREMIUM') ? ' 🔒' : ''), mode === m, () => {
            guard(m === 'PREFLOP' ? 'PREMIUM' : 'FREE', () => {
              setMode(m);
              setStage(0);
              reset();
            });
          })
        )}
        </View>

        {mode === 'TRAINING' ? (
  <View style={s.panel}>
    <Text style={s.heading}>TRAINING MODE</Text>
<View style={s.row}>
  {['BEGINNER', 'ADVANCED', 'PRO'].map(l =>
    btn(l + (l !== 'BEGINNER' && !canAccess('PREMIUM') ? ' 🔒' : ''), level === l, () => {
     if (total > 0 && total < 10) return;
      if (l !== 'BEGINNER' && !canAccess('PREMIUM')) { setUpgrade('PREMIUM'); return; }
      setLevel(l);
      setTrainingQuestions(makeRound(l));
      setQuestion(0);
      setScore(0);
      setTotal(0);
      setAnswer(null);
    })
  )}
</View>
<Text style={{
  color: '#AAAAAA',
  fontSize: 11,
  textAlign: 'center',
  lineHeight: 15,
  marginVertical: 4
}}>
  BEGINNER: 1 opponent{'\n'}
  ADVANCED: 2 opponents{'\n'}
  PRO: 2–4 opponents
</Text>
<Text style={s.note}>
  QUESTION {Math.min(total + (answer === null ? 1 : 0), 10)} / 10
</Text>
 <Text style={{
  textAlign: 'center',
  marginVertical: 5
}}>
  <Text style={{
    color: '#AAAAAA',
    fontSize: 11
  }}>SITUATION: </Text>

  <Text style={{
    color: blink ? '#FFF4B0' : '#FFD700',
    fontSize: 21,
    fontWeight: '900',
    textShadowColor: '#FFAA00',
    textShadowRadius: 12
  }}>
    {trainingQuestions[question].stage}
  </Text>

  <Text style={{
    color: '#D4AF37',
    fontSize: 14
  }}> VS </Text>

  <Text style={{
    color: blink ? '#FFFACD' : '#FFD700',
    fontSize: 32,
    fontWeight: '900',
    textShadowColor: '#FFAA00',
    textShadowRadius: 18
  }}>
    {trainingQuestions[question].opponents}
  </Text>
</Text>         
<Text style={{
  color: '#AAAAAA',
  fontSize: 12,
  fontWeight: 'bold',
  textAlign: 'center'
}}>YOUR CARDS</Text>
<Text style={{
  color: '#FFD700',
  fontSize: 34,
  textAlign: 'center',
  marginVertical: 3
}}>
  {trainingQuestions[question].hand}
</Text>
{trainingQuestions[question].board?.length > 0 && (
  <View>
    <Text style={{
  color: blink ? '#FFF4B0' : '#FFD700',
  fontSize: 19,
  fontWeight: '900',
  textAlign: 'center',
  textShadowColor: '#FFAA00',
  textShadowRadius: 12
}}>BOARD</Text>
    <Text style={{
      color: '#FFD700',
      fontSize: 25,
      fontWeight: 'bold',
      textAlign: 'center',
      marginVertical: 3
    }}>
      {Array.isArray(trainingQuestions[question].board)
        ? trainingQuestions[question].board.join(' ')
        : trainingQuestions[question].board}
    </Text>
  </View>
)}
<Text style={{
  color: blink ? '#FFF4B0' : '#FFD700',
  fontSize: 19,
  fontWeight: '900',
  textAlign: 'center',
  marginVertical: 2,
  textShadowColor: '#FFAA00',
  textShadowRadius: 12
}}>
  GUESS %???
</Text>

<View style={s.row}>
  {trainingQuestions[question].options.map(v =>
    btn(v + '%', answer === v, () => checkAnswer(v))
  )}
</View>
{answer !== null && (
  <Animated.View style={{
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{scale: feedbackScale}]
  }}>
    <Text style={{
      fontSize: 48,
      fontWeight: '900',
      color: answer === trainingQuestions[question].correct
        ? '#00FF66' : '#FF3344',
      textShadowColor: answer === trainingQuestions[question].correct
        ? '#00AA44' : '#FF0000',
      textShadowRadius: 18,
      textShadowOffset: {width: 2, height: 4}
    }}>
      {answer === trainingQuestions[question].correct
        ? 'RIGHT' : 'WRONG'}
    </Text>

    <Animated.Text style={{
      position: 'absolute',
      fontSize: 95,
      fontWeight: '900',
      color: answer === trainingQuestions[question].correct
        ? '#66FF99' : '#FF4455',
      textShadowColor: '#FFFFFF',
      textShadowRadius: 12,
      opacity: feedbackShine.interpolate({
        inputRange: [0, 0.3, 0.6, 1],
        outputRange: [0, 1, 0.65, 1]
      }),
      transform: [{
        scaleX: answer === trainingQuestions[question].correct
          ? 1.4 : 2.5
      }]
    }}>
      {answer === trainingQuestions[question].correct
        ? '✓' : '✕'}
    </Animated.Text>
  </Animated.View>
)}

<Text style={s.heading}>
  SCORE: {score}/{total}
</Text>

<Text style={s.result}>
  {total ? Math.round(score / total * 100) : 0}%
</Text>
<View style={s.row}>
  {btn('RESET', false, () => {
    setTrainingQuestions(makeRound(level));
    setQuestion(0);
    setScore(0);
    setTotal(0);
    setAnswer(null);
  })}
</View>
{total >= 10 && (
  <Modal
    transparent
    animationType="fade"
    visible={true}
    onRequestClose={() => setMode('EQUITY')}
  >
    <View style={{
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.94)',
      justifyContent: 'center',
      padding: 14
    }}>
      <View style={{
        backgroundColor: '#100D05',
        borderColor: blink ? '#FFF4B0' : '#D4AF37',
        borderWidth: 4,
        borderRadius: 28,
        padding: 18,
        elevation: 25,
  shadowOpacity: 1,
shadowRadius: 25,
        shadowColor: '#FFD700'
      }}>

        <Text style={{
          fontSize: 44,
          textAlign: 'center'
        }}>👑</Text>

        <Text style={{
          color: '#FFE680',
          fontSize: 32,
          fontWeight: '900',
          textAlign: 'center',
          textShadowColor: '#FFAA00',
          textShadowRadius: 15,
          textShadowOffset: {width: 2, height: 3}
        }}>thinkPOKER</Text>

        <Text style={{
          color: '#FFD700',
          fontSize: 20,
          fontWeight: 'bold',
          textAlign: 'center',
          marginTop: 15
        }}>✦ TRAINING COMPLETE ✦</Text>

        <Text style={{
          color: level === 'PRO' ? '#FFD700' :
            level === 'ADVANCED' ? '#E5E5E5' : '#CD7F32',
          fontSize: 19,
          fontWeight: 'bold',
          textAlign: 'center',
          marginTop: 10
        }}>{level} LEVEL</Text>

        <Text style={{
          color: '#FFE45C',
          fontSize: 86,
          fontWeight: '900',
          textAlign: 'center',
          textShadowColor: '#FFAA00',
          textShadowRadius: 22,
          textShadowOffset: {width: 3, height: 5}
        }}>{score * 10}%</Text>

        <Text style={{
          color: '#FFD700',
          fontSize: 22,
          fontWeight: '900',
          textAlign: 'center',
          marginBottom: 20
        }}>
          {score === 10 ? '👑 POKER MASTER' :
           score >= 8 ? '🥇 EXCELLENT PLAYER' :
           score >= 6 ? '🥈 GOOD PLAYER' :
           score >= 4 ? '🥉 KEEP TRAINING' :
           'NEVER GIVE UP'}
        </Text>

        <View style={{
          flexDirection: 'row',
          marginBottom: 20
        }}>
          <View style={{
            flex: 1,
            backgroundColor: '#003D15',
            borderColor: '#00FF66',
            borderWidth: 2,
            borderRadius: 15,
            padding: 12,
            marginRight: 5
          }}>
            <Text style={{
              color: '#00FF66',
              fontSize: 28,
              fontWeight: '900',
              textAlign: 'center'
            }}>{score}/10</Text>
            <Text style={{
              color: '#00FF66',
              textAlign: 'center'
            }}>CORRECT</Text>
          </View>

          <View style={{
            flex: 1,
            backgroundColor: '#450000',
            borderColor: '#FF3333',
            borderWidth: 2,
            borderRadius: 15,
            padding: 12,
            marginLeft: 5
          }}>
            <Text style={{
              color: '#FF5555',
              fontSize: 28,
              fontWeight: '900',
              textAlign: 'center'
            }}>{10 - score}/10</Text>
            <Text style={{
              color: '#FF5555',
              textAlign: 'center'
            }}>WRONG</Text>
          </View>
        </View>

        {btn('PLAY AGAIN', true, () => {
          setTrainingQuestions(makeRound(level));
          setScore(0);
          setTotal(0);
          setQuestion(0);
          setAnswer(null);
        })}

        {btn('BACK TO MENU', false, () => {
          setTrainingQuestions(makeRound(level));
          setScore(0);
          setTotal(0);
          setQuestion(0);
          setAnswer(null);
          setMode('EQUITY');
        })}

      </View>
    </View>
  </Modal>
)}

  </View>
) : mode === 'PREFLOP' ? (
          <View style={s.panel}>
            <Text style={s.heading}>POSITION</Text>
            <View style={s.row}>
              {Object.keys(ranges).map(
                p => btn(p, position === p,
                  () => setPosition(p))
              )}
            </View>
            <Text style={s.heading}>
              RECOMMENDED HANDS
            </Text>
            <Text style={s.result}>
              {ranges[position]}
            </Text>
            <Text style={s.note}>
              Suggested opening ranges.
              Consider stack size.
            </Text>
          </View>
        ) : (
          <View style={s.panel}>
            <Text style={s.heading}>
              NUMBER OF OPPONENTS
            </Text>
            <View style={[s.row, {flexWrap: 'nowrap'}]}>
  {Array.from({length: 8}, (_, i) => (
    <TouchableOpacity
      key={i}
      disabled={busy}
      onPress={() => {
        setOpponents(i + 1);
        setResult(null);
      }}
      style={[
        s.button,
        opponents === i + 1 && s.active,
        {
          width: '11%',
          height: 30,
          padding: 0,
          alignItems: 'center',
          justifyContent: 'center'
        }
      ]}
    >
      <Text style={{
        color: opponents === i + 1
          ? '#080808' : GOLD,
        fontSize: 16,
        fontWeight: 'bold'
      }}>{i + 1}</Text>
    </TouchableOpacity>
  ))}
</View>

            {mode === 'EQUITY' && (
              <View style={s.row}>
                {[0, 3, 4, 5].map((n, i) =>
                  btn(
                    ['ALL-IN', 'FLOP',
                     'TURN', 'RIVER'][i] + (n !== 0 && !canAccess(n === 5 ? 'PRO' : 'PREMIUM') ? ' 🔒' : ''),
                    stage === n, () => {
                      setStage(n);
                      reset();
                    }
                  )
                )}
              </View>
            )}

            <Text style={s.heading}>YOUR CARDS</Text>

<Animated.Text style={[s.result, {
              color: '#FFFDF5',
fontWeight: '600',
textShadowColor: '#FFFFFF',
textShadowRadius: 8,
textShadowOffset: {width: 0, height: 0},
  opacity: cards.length < 2
    ? shine.interpolate({
        inputRange: [0, 1],
        outputRange: [0.65, 1]
      })
    : 1
}]}>
  {cards.slice(0, 2).map(cardName).join('  ')
    || 'Choose 2 cards'}
</Animated.Text>

{mode === 'EQUITY' && stage > 0 && (
  <>
    <Text style={s.heading}>BOARD</Text>
    <Animated.Text style={[s.result, {
  color: '#FFFDF5',
fontWeight: '600',
textShadowColor: '#FFFFFF',
textShadowRadius: 8,
textShadowOffset: {width: 0, height: 0},
      opacity: cards.length < needed
        ? shine.interpolate({
            inputRange: [0, 1],
            outputRange: [0.65, 1]
          })
        : 1
    }]}>
      {cards.slice(2).map(cardName).join('  ')}
      {cards.length < needed
  ? ' Select board cards'
  : ''}
    </Animated.Text>
  </>
)}

            <View style={{
  alignSelf: 'center',
  width: 210,
  height: 26,
  borderRadius: 12,
  borderWidth: 1.5,
  borderColor: '#FFD700',
  backgroundColor: '#101010',
  overflow: 'hidden',
  justifyContent: 'center',
  marginVertical: 3,
  elevation: 5
}}>
  <View style={{
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: `${Math.min(100, cards.length / needed * 100)}%`,
    borderRadius: 10,
    backgroundColor:
      cards.length >= needed ? '#00C853' :
      cards.length / needed >= 0.8 ? '#FFD700' :
      cards.length / needed >= 0.6 ? '#FFB800' :
      cards.length / needed >= 0.4 ? '#FF8C00' :
      '#D50000'
  }}>
    <View style={{
      height: '45%',
      backgroundColor: '#FFFFFF55',
      borderTopLeftRadius: 10,
      borderTopRightRadius: 10
    }}/>
  </View>
  <Text style={{
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: '#000000',
    textShadowRadius: 4
  }}>
    SELECTED: {cards.length}/{needed}
  </Text>
</View>
 <View style={s.row}>
            {deck.map(c => (
  <Animated.View
    key={c}
    style={[
      s.card,
      cards.includes(c) && s.selected,
      cards.includes(c) && {
        backgroundColor: shine.interpolate({
          inputRange: [0, 1],
          outputRange: ['#D4AF37', '#FFF4B0']
        })
      }
    ]}>
    <TouchableOpacity
      disabled={busy}
      onPress={() => selectCard(c)}
      style={{width: '100%', height: '100%',
        justifyContent: 'center',
        alignItems: 'center'}}>
      <Text style={{
        fontSize: 13,
        fontWeight: 'bold',
        color: ['h','d'].includes(c[1])
          ? '#C62828' : '#111111'
      }}>
        {cardName(c)}
      </Text>
    </TouchableOpacity>
  </Animated.View>
))}
            </View>

            <View style={s.row}>
              {btn('RESET', false, reset)}
              {btn('CALCULATE' + (stage !== 0 && !canAccess(stage === 5 ? 'PRO' : 'PREMIUM') ? ' 🔒' : ''), true, calculate)}
            </View>

           {busy && (
  <View style={{alignItems: 'center', marginVertical: 8}}>
    <Animated.View style={{
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: '#101010',
      borderWidth: 5,
      borderColor: '#D4AF37',
      borderStyle: 'dashed',
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 6,
      transform: [{
        rotate: shine.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '360deg']
        })
      }]
    }}>
      <Text style={{
        color: '#FFD700',
        fontSize: 25,
        fontWeight: 'bold'
      }}>♠</Text>
    </Animated.View>
    <Text style={{
      color: '#D4AF37',
      fontSize: 10,
      letterSpacing: 2,
      marginTop: 5
    }}>CALCULATING...</Text>
  </View>
)} 

            {!!error && (
              <Text style={s.note}>{error}</Text>
            )}

            {result && (
  <Modal transparent animationType="fade"
    visible={true} onRequestClose={reset}>
    <View style={{
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.85)',
      justifyContent: 'center',
      alignItems: 'center'
    }}>
      <Animated.View style={{
        width: '88%',
        backgroundColor: '#080808',
        borderWidth: 3,
        borderRadius: 25,
        padding: 25,
        alignItems: 'center',
        borderColor: shine.interpolate({
          inputRange: [0, 1],
          outputRange: ['#9C7200', '#FFF4B0']
        }),
        shadowColor: '#FFD700',
shadowOpacity: 1,
shadowRadius: 30,
shadowOffset: {width: 0, height: 0},
elevation: 25
      }}>
        <Animated.Text style={{
  fontSize: 24,
  fontWeight: '900',
  textAlign: 'center',
  color: shine.interpolate({
    inputRange: [0, 1],
    outputRange: ['#D4AF37', '#FFFACD']
  }),
  textShadowColor: '#FFD700',
  textShadowRadius: 15,
  textShadowOffset: {width: 0, height: 0},
  transform: [{
    scale: shine.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.04]
    })
  }]
}}>♛ thinkPOKER ♛</Animated.Text>

        <Text style={{
          color: '#FFFFFF',
          marginTop: 15,
          letterSpacing: 2,
          fontSize: 12
        }}>EQUITY</Text>

        <Animated.Text style={{
          fontSize: 55,
          fontWeight: '900',
          color: shine.interpolate({
            inputRange: [0, 1],
            outputRange: result.equity > 77
              ? ['#D4AF37', '#FFFACD']
              : result.equity >= 64
              ? ['#00C853', '#B5FFCF']
              : ['#D50000', '#FF8888']
          }),
          textShadowColor: result.equity > 77
            ? '#FFD700'
            : result.equity >= 64
            ? '#00FF66' : '#FF2020',
          textShadowRadius: 15,
          textShadowOffset: {width: 0, height: 0}
        }}>
          {result.equity.toFixed(1)} %
        </Animated.Text>

        <Animated.Text style={{
          opacity: blink ? 1 : 0.3,
          fontSize: 21,
          fontWeight: '900',
          textAlign: 'center',
          color: shine.interpolate({
            inputRange: [0, 1],
            outputRange: result.equity > 77
              ? ['#D4AF37', '#FFFACD']
              : result.equity >= 64
              ? ['#00C853', '#B5FFCF']
              : ['#D50000', '#FF8888']
          })
        }}>
          {result.equity > 77 ? '♛ TOP HAND ♛' : ''}
        </Animated.Text>
          <View style={{
  flexDirection: 'row',
  justifyContent: 'center',
  marginTop: 15,
  gap: 6
}}>
  <View style={{
    borderColor: '#D4AF37',
    borderWidth: 2,
    borderRadius: 10,
    padding: 8
  }}>
    <Text style={{
      color: '#FFD700',
      fontSize: 12,
      fontWeight: '900'
    }}>
      👥 VS {opponents} {opponents === 1 ? 'PLAYER' : 'PLAYERS'}
    </Text>
  </View>

  <View style={{
    borderColor: '#FF2020',
    borderWidth: 2,
    borderRadius: 10,
    padding: 8
  }}>
    <Text style={{
      color: '#FFD700',
      fontSize: 12,
      fontWeight: '900'
    }}>
      ALL IN - {cards.length === 2 ? 'PREFLOP' :
      cards.length === 5 ? 'FLOP' :
      cards.length === 6 ? 'TURN' :
      cards.length === 7 ? 'RIVER' : '—'}
    </Text>
  </View>
</View>
      {cards.length >= 5 && (
  <View>
    <Text style={{
      color: '#D4AF37',
      fontSize: 12,
      fontWeight: 'bold',
      letterSpacing: 2,
      textAlign: 'center',
      marginTop: 15
    }}>BOARD</Text>

    <View style={{
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: 8
    }}>
      {cards.slice(2).map(c => (
        <View key={c} style={{
          backgroundColor: '#FFFDF5',
          borderColor: '#D4AF37',
          borderWidth: 2,
          borderRadius: 8,
          padding: 6,
          margin: 2,
          elevation: 5
        }}>
          <Text style={{
            fontSize: 17,
            fontWeight: '900',
            color: ['h', 'd'].includes(c[1])
              ? '#C62828' : '#101010'
          }}>{cardName(c)}</Text>
        </View>
      ))}
    </View>
  </View>
)}
<Text style={{
  color: '#D4AF37',
  fontSize: 12,
  fontWeight: 'bold',
  letterSpacing: 2,
  marginTop: 18
}}>YOUR HAND</Text>

<View style={{
  flexDirection: 'row',
  justifyContent: 'center',
  marginTop: 8
}}>
  {bestHand(cards).map(c => (
    <View key={c} style={{
      backgroundColor: '#FFFDF5',
      borderColor: '#D4AF37',
      borderWidth: 2,
      borderRadius: 8,
      padding: 6,
      margin: 2,
      elevation: 5
    }}>
      <Text style={{
        fontSize: 17,
        fontWeight: '900',
        color: ['h', 'd'].includes(c[1])
          ? '#C62828' : '#101010'
      }}>{cardName(c)}</Text>
    </View>
  ))}
</View>
        <Text style={{
          color: '#FFFDF5',
          fontSize: 14,
          fontWeight: '600',
          marginTop: 20,
          textShadowColor: '#FFFFFF',
          textShadowRadius: 5
        }}>
          WIN: {result.win.toFixed(1)} % · TIE: {result.tie.toFixed(1)} %
        </Text>

        <Text style={{
          color: '#FFFDF5',
          fontSize: 14,
          fontWeight: '600',
          marginTop: 5,
          textShadowColor: '#FFFFFF',
          textShadowRadius: 5
        }}>
          LOSS: {result.loss.toFixed(1)} %
        </Text>

        <Text style={{
          color: '#AAAAAA',
          fontSize: 10,
          textAlign: 'center',
          marginTop: 15
        }}>
          Result is approximate. Decisions also
          depend on pot odds.
        </Text>

        <Animated.View style={{
  width: '70%',
  marginTop: 20,
  borderRadius: 12,
  borderWidth: 2,
  borderColor: shine.interpolate({
    inputRange: [0, 1],
    outputRange: ['#D4AF37', '#FFFFFF']
  }),
  backgroundColor: shine.interpolate({
    inputRange: [0, 1],
    outputRange: ['#D4AF37', '#FFF4B0']
  }),
  transform: [{
    scale: shine.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.05]
    })
  }],
  shadowColor: '#FFD700',
  shadowOpacity: 1,
  shadowRadius: 20,
  elevation: 12
}}>
  <TouchableOpacity
    onPress={reset}
    style={{
  padding: 14,
  borderRadius: 12,
  borderWidth: 3,
  borderTopColor: '#FFF8C6',
  borderLeftColor: '#FFE680',
  borderRightColor: '#B8860B',
  borderBottomColor: '#805000',
  borderBottomWidth: 7,
  backgroundColor: '#FFD700'
}}>
    <Text style={{
      color: '#080808',
      fontWeight: '900',
      fontSize: 18,
      textAlign: 'center'
    }}>RESET</Text>
  </TouchableOpacity>
</Animated.View>
      </Animated.View>
    </View>
  </Modal>
)}
          </View>
        )}
<Text style={{
  fontSize: 11,
  textAlign: 'center',
  marginTop: 10,
  marginBottom: 5,
  fontWeight: '600'
}}>
  {'For educational and training purposes only.'.split('').map((c, i, a) => (
    <Animated.Text key={i} style={{
      color: shine.interpolate({
        inputRange: [i / a.length - 0.15, i / a.length, i / a.length + 0.15],
        outputRange: ['#C8C8C8', '#FFFFFF', '#C8C8C8']
      }),
      textShadowColor: '#FFFFFF',
      textShadowRadius: 5,
      textShadowOffset: {width: 0, height: 0}
    }}>{c}</Animated.Text>
  ))}
</Text>
        {ownershipReady && plan === 'FREE' && adsReady && <View style={{alignItems: 'center', marginVertical: 8}}>
          <BannerAd unitId={TEST_ADS ? TestIds.BANNER : 'ca-app-pub-1782909549689463/7683066667'} size={BannerAdSize.BANNER} />
        </View>}
        {privacyRequired && btn('PRIVACY OPTIONS', false, () => updateConsent(true))}
        <Text style={s.footer}>♠ ♥ ♣ ♦</Text>
        <Text style={s.note}>
          thinkPOKER | Version 1.1.0 TEST
        </Text>

<Modal visible={upgrade !== null} transparent animationType="fade" onRequestClose={() => setUpgrade(null)}>
  <View style={{flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center', padding: 20}}>
    <View style={[s.panel, {padding: 20}]}>
      <Text style={s.title}>♛ thinkPOKER</Text>
      <Text style={s.heading}>UNLOCK {upgrade}</Text>
      {['PREMIUM', 'PRO'].map(p => {
        const product = products.find(x => x.id === SKU[p]);
        return <View key={p}>
          <Text style={s.result}>{p} · {product?.displayPrice || (p === 'PRO' ? '€4.99' : '€2.99')}</Text>
          <Text style={s.note}>{p === 'PRO' ? 'All PREMIUM features plus river.' : 'All training levels, preflop ranges, flop and turn.'}</Text>
          {({FREE: 0, PREMIUM: 1, PRO: 2}[plan] < {PREMIUM: 1, PRO: 2}[p]) && btn(buying ? 'PLEASE WAIT' : 'BUY ' + p, false, () => buy(p))}
        </View>;
      })}
      {!demo && btn('TRY INTERACTIVE PRO DEMO', false, () => { setDemo(true); setUpgrade(null); })}
      {btn('RESTORE PURCHASES', false, restore)}
      <Text style={s.note}>{storeMessage}</Text>
      <Text style={s.note}>Internal test build</Text>
      {btn('CLOSE', false, () => setUpgrade(null))}
    </View>
  </View>
</Modal>
      </ScrollView>
</ImageBackground>
</SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1, backgroundColor: '#080808'
  },
  body: {
    padding: 10, paddingTop: 30
  },
  logo: {
    color: GOLD, fontSize: 70,
    textAlign: 'center'
  },
  title: {
    color: GOLD, fontSize: 34,
    fontWeight: 'bold', textAlign: 'center'
  },
  subtitle: {
    color: '#FFFFFF', fontSize: 19,
    letterSpacing: 6, textAlign: 'center',
    marginBottom: 25
  },
  row: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4, marginVertical: 3
  },
  button: {
  backgroundColor: '#191919',
  borderWidth: 1,
  borderTopColor: '#FFF4B0',
  borderLeftColor: '#D4AF37',
  borderRightColor: '#A67C00',
  borderBottomColor: '#806000',
  borderBottomWidth: 3,
  borderRadius: 9,
  padding: 5,
  elevation: 5,
  shadowColor: '#D4AF37',
  shadowOffset: {width: 0, height: 3},
  shadowOpacity: 0.6,
  shadowRadius: 4
},
active: {
  backgroundColor: GOLD,
  borderTopColor: '#FFFACD',
  borderBottomColor: '#967000'
},
  gold: { color: GOLD, fontWeight: 'bold' },
  dark: { color: '#080808' },
  panel: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderColor: GOLD, borderWidth: 1,
    borderRadius: 16, padding: 6,
    marginTop: 8
  },
  heading: {
    color: GOLD, fontSize: 15,
    fontWeight: 'bold',
    marginVertical: 3, textAlign: 'center'
  },
  result: {
    color: '#FFFFFF', fontSize: 16,
    lineHeight: 22, textAlign: 'center'
  },
  card: {
  backgroundColor: '#FFFFFF',
  width: '11%',
  height: 30,
  borderRadius: 6,
  justifyContent: 'center',
  alignItems: 'center',
  borderWidth: 1,
  borderTopColor: '#FFFFFF',
  borderLeftColor: '#EEEEEE',
  borderRightColor: '#BBBBBB',
  borderBottomColor: '#888888',
  borderBottomWidth: 3,
  elevation: 4,
  shadowColor: '#000000',
  shadowOpacity: 0.6,
  shadowRadius: 3,
  shadowOffset: {width: 0, height: 2}
},
selected: {
  backgroundColor: GOLD,
  borderTopColor: '#FFFACD',
  borderLeftColor: '#FFDF70',
  borderRightColor: '#B8860B',
  borderBottomColor: '#806000'
},
  results: {
  marginTop: 5,
  borderWidth: 3,
  borderColor: '#FFD700',
  borderRadius: 12,
  padding: 6,
  shadowColor: '#FFD700',
  shadowOpacity: 1,
  shadowRadius: 18,
  shadowOffset: {width: 0, height: 0},
  elevation: 15
},
  percent: {
    color: GOLD, fontSize: 27,
    fontWeight: 'bold', textAlign: 'center'
  },
  note: {
    color: '#AAAAAA', fontSize: 13,
    textAlign: 'center', marginVertical: 12
  },
  footer: {
    color: GOLD, fontSize: 32,
    textAlign: 'center', marginTop: 5
  }
});
