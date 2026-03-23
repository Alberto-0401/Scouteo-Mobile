import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getEntrenamientos } from '../../api/asistencias';
import type { Entrenamiento } from '../../api/asistencias';
import type { EntrenamientosStackParamList } from '../../navigation/EntrenadorNavigator';
import { useAuth } from '../../context/AuthContext';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const TEXT = '#FFFFFF';
const TEXT2 = '#8899AA';
const BLUE = '#3498DB';
const GREEN = '#2ECC71';

type NavProp = NativeStackNavigationProp<EntrenamientosStackParamList, 'EntrenamientosList'>;

// ─── Animation helpers ────────────────────────────────────────

function FadeSlide({ delay = 0, fromY = 20, children, style }: { delay?: number; fromY?: number; children: React.ReactNode; style?: any }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(fromY)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 350, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 350, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

// ─────────────────────────────────────────────────────────────

function EntrenamientoCard({ ent, index, onPress }: { ent: any; index: number; onPress: () => void }) {
  const fecha = new Date(ent.fechaHora);
  const esPasado = fecha < new Date();

  return (
    <FadeSlide delay={index * 55}>
      <TouchableOpacity style={s.card} activeOpacity={0.8} onPress={onPress}>
        <View style={[s.dateBox, esPasado && { borderColor: TEXT2 + '33' }]}>
          <Text style={[s.dateDay, esPasado && { color: TEXT2 }]}>{fecha.getDate().toString().padStart(2, '0')}</Text>
          <Text style={s.dateMonth}>{fecha.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}</Text>
          <Text style={s.dateYear}>{fecha.getFullYear()}</Text>
        </View>
        <View style={s.info}>
          <Text style={s.entTipo}>{ent.tipo ? ent.tipo.charAt(0).toUpperCase() + ent.tipo.slice(1).replace(/_/g, ' ') : 'Entrenamiento'}</Text>
          <View style={s.metaRow}>
            {ent.duracionMin && (
              <View style={s.metaChip}>
                <Ionicons name="time-outline" size={11} color={TEXT2} />
                <Text style={s.metaText}>{ent.duracionMin} min</Text>
              </View>
            )}
            {ent.intensidad && (
              <View style={s.metaChip}>
                <Ionicons name="flash-outline" size={11} color={TEXT2} />
                <Text style={s.metaText}>{ent.intensidad}</Text>
              </View>
            )}
          </View>
        </View>
        <View style={s.rightSide}>
          {!esPasado && (
            <View style={s.proximoBadge}>
              <Text style={s.proximoText}>Próximo</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={16} color={TEXT2} style={{ marginTop: 4 }} />
        </View>
      </TouchableOpacity>
    </FadeSlide>
  );
}

export default function EntrenamientosScreen() {
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();
  const equipoId = user?.equipoId ?? undefined;

  const { data, isLoading, refetch } = useQuery<Entrenamiento[]>({
    queryKey: ['entrenamientos', equipoId],
    queryFn: () => getEntrenamientos(equipoId),
  });

  const sorted = (data ?? []).slice().sort(
    (a: Entrenamiento, b: Entrenamiento) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime()
  );

  const proximos = sorted.filter((e: Entrenamiento) => new Date(e.fechaHora) >= new Date()).length;

  return (
    <View style={s.container}>
      <View style={s.summary}>
        <View style={s.summaryBox}>
          <Text style={s.summaryNum}>{sorted.length}</Text>
          <Text style={s.summaryLabel}>Total</Text>
        </View>
        <View style={[s.summaryBox, { borderColor: GREEN + '44' }]}>
          <Text style={[s.summaryNum, { color: GREEN }]}>{proximos}</Text>
          <Text style={s.summaryLabel}>Próximos</Text>
        </View>
        <View style={[s.summaryBox, { borderColor: TEXT2 + '44' }]}>
          <Text style={[s.summaryNum, { color: TEXT2 }]}>{sorted.length - proximos}</Text>
          <Text style={s.summaryLabel}>Realizados</Text>
        </View>
      </View>

      <FlatList
        data={sorted}
        keyExtractor={e => e.id.toString()}
        renderItem={({ item, index }) => (
          <EntrenamientoCard
            ent={item}
            index={index}
            onPress={() => navigation.navigate('EntrenamientoDetalle', { entrenamientoId: item.id })}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="fitness-outline" size={40} color={TEXT2} />
            <Text style={s.emptyText}>No hay entrenamientos</Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: NAVY },
  summary: { flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 8 },
  summaryBox: {
    flex: 1, backgroundColor: CARD, borderRadius: 12, padding: 12,
    alignItems: 'center', borderWidth: 1, borderColor: '#243550',
  },
  summaryNum: { fontSize: 20, fontWeight: '800', color: TEXT },
  summaryLabel: { fontSize: 10, color: TEXT2, marginTop: 2, fontWeight: '600' },
  card: {
    backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#243550',
  },
  dateBox: {
    backgroundColor: '#0A1628', borderRadius: 10, width: 50, paddingVertical: 8,
    alignItems: 'center', marginRight: 14, borderWidth: 1, borderColor: BLUE + '44',
  },
  dateDay: { fontSize: 18, fontWeight: '800', color: BLUE, lineHeight: 20 },
  dateMonth: { fontSize: 9, color: TEXT2, fontWeight: '700' },
  dateYear: { fontSize: 9, color: TEXT2 },
  info: { flex: 1 },
  entTipo: { fontSize: 15, fontWeight: '700', color: TEXT, marginBottom: 6 },
  metaRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#243550', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  metaText: { fontSize: 11, color: TEXT2 },
  rightSide: { alignItems: 'flex-end' },
  proximoBadge: { backgroundColor: GREEN + '22', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  proximoText: { fontSize: 10, color: GREEN, fontWeight: '700' },
  empty: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { color: TEXT2, fontSize: 14 },
});
