import { useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image, prefetch } from '@obitrain/react-native-image';
import { Button } from './App';
import { SafeAreaView } from 'react-native-safe-area-context';
import { screenStyle } from './screen';
import { E2E_SERVER_PORT } from './e2eServer';

export const ASSET =
  'https://s3.fr-par.scw.cloud/obitrain.shared/e2e-tests/image.jpeg';
// 404 until the e2e test flips its server to 200
const RECOVER_URI = `http://localhost:${E2E_SERVER_PORT}/recover.png`;
const RECYCLE_ROWS = Array.from({ length: 200 }, (_, i) => ({
  id: String(i),
  uri: `${ASSET}?r=${i}`,
}));

export function Demo({ onBack }: { onBack: () => void }) {
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [showList, setShowList] = useState(false);
  const [prefetched, setPrefetched] = useState('');
  const [cleared, setCleared] = useState(false);
  const [recover, setRecover] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  if (showList) {
    return (
      <SafeAreaView style={screenStyle}>
        <Button testID="back" label="Back" onPress={() => setShowList(false)} />
        <FlatList
          testID="recycleList"
          data={RECYCLE_ROWS}
          keyExtractor={(r) => r.id}
          getItemLayout={(_, i) => ({ length: 72, offset: 72 * i, index: i })}
          renderItem={({ item }) => (
            <View style={styles.recycleRow}>
              <Image
                source={{ uri: item.uri }}
                recyclingKey={item.id}
                style={styles.thumb}
                resizeMode="cover"
              >
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.id}</Text>
                </View>
              </Image>
              <Text style={styles.label}>row {item.id}</Text>
            </View>
          )}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={screenStyle}>
      <ScrollView testID="demoScroll" contentContainerStyle={styles.content}>
        <Button testID="back" label="Back" onPress={onBack} />

        <Text style={styles.h}>1. Network 70×50 cover (decode-to-size)</Text>
        <Image
          testID="netImage"
          source={{ uri: `${ASSET}?demo=1` }}
          resizeMode="cover"
          style={styles.thumb}
        />

        <Text style={styles.h}>2. require() + tintColor</Text>
        <View style={styles.row}>
          <Image
            testID="tintImage"
            source={require('./assets/icon.png')}
            tintColor="red"
            resizeMode="contain"
            style={styles.icon}
          />
          <Image
            testID="plainImage"
            source={require('./assets/icon.png')}
            resizeMode="contain"
            style={[styles.icon, styles.dark]}
          />
        </View>

        <Text style={styles.h}>3. Children overlay (tappable)</Text>
        <Image
          source={{ uri: `${ASSET}?demo=3` }}
          resizeMode="cover"
          style={styles.card}
        >
          <Pressable
            testID="tap"
            onPress={() => setCount((c) => c + 1)}
            style={StyleSheet.absoluteFill}
          />
        </Image>
        <Text testID="count">taps: {count}</Text>

        <Text style={styles.h}>4. onError (404)</Text>
        <Image
          testID="errImage"
          source={{ uri: ASSET.replace('image.jpeg', 'missing.jpeg') }}
          onError={() => setError('error')}
          style={styles.thumb}
        />
        <Text testID="err">{error || 'no error yet'}</Text>

        <Text style={styles.h}>5. Recovers once the URL stops failing</Text>
        <Image
          key={attempt}
          testID="recoverImage"
          source={{ uri: RECOVER_URI }}
          onLoad={() => setRecover('loaded')}
          onError={() => setRecover('error')}
          style={styles.thumb}
        />
        <Text testID="recover">{recover}</Text>
        <Button
          testID="retry"
          label="Retry the same URL"
          onPress={() => {
            setRecover('loading');
            setAttempt((a) => a + 1);
          }}
        />

        <Text style={styles.h}>6. Clearing the source</Text>
        <Image
          testID="clearableImage"
          source={cleared ? {} : { uri: `${ASSET}?demo=5` }}
          tintColor={cleared ? undefined : 'rgba(255,0,0,0.3)'}
          recyclingKey={cleared ? undefined : 'clearable'}
          onLoad={cleared ? undefined : () => {}}
          style={styles.thumb}
        />
        <Button
          testID="clearSource"
          label="Clear source, tint and callbacks"
          onPress={() => setCleared(true)}
        />
        <Text testID="cleared">
          {cleared ? 'source cleared' : 'source set'}
        </Text>

        <Text style={styles.h}>7. Recycling list</Text>
        <Button
          testID="prefetch"
          label="Prefetch first 20 rows"
          onPress={() => {
            const t = Date.now();
            prefetch(RECYCLE_ROWS.slice(0, 20).map((r) => r.uri)).then(() =>
              setPrefetched(`prefetched 20 in ${Date.now() - t} ms`)
            );
          }}
        />
        <Text testID="prefetched">{prefetched || 'not prefetched'}</Text>
        <Button
          testID="goList"
          label="Open 200-row list"
          onPress={() => setShowList(true)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  h: { fontSize: 14, fontWeight: '600', marginTop: 12 },
  row: { flexDirection: 'row', gap: 12 },
  thumb: { width: 70, height: 50, borderRadius: 10 },
  icon: { width: 30, height: 30 },
  dark: { backgroundColor: '#333' },
  card: { width: 300, height: 120, borderRadius: 12 },
  recycleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 72,
    paddingHorizontal: 12,
    gap: 12,
  },
  badge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 4,
    paddingHorizontal: 4,
  },
  badgeText: { color: '#fff', fontSize: 10 },
  label: { fontSize: 14 },
});
