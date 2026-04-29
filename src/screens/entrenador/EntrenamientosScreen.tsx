import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Animated,
  Modal, TextInput, ScrollView, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getEntrenamientos, createEntrenamiento } from '../../api/asistencias';
import type { Entrenamiento, EntrenamientoCreateRequest } from '../../api/asistencias';
import type { EntrenamientosStackParamList } from '../../navigation/EntrenadorNavigator';
import { useAuth } from '../../context/AuthContext';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const SIDEBAR = '#0A1628';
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

const TIPOS_ENT = ['tecnico', 'tactico', 'fisico', 'porteros', 'recuperacion', 'precompeticion'];
const INTENSIDADES = ['baja', 'media', 'alta', 'maxima'];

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

// ─── MODAL CREAR ENTRENAMIENTO ─────────────────────────────────

function CrearEntrenamientoModal({ visible, onClose, equipoId, onCreated }: {
  visible: boolean;
  onClose: () => void;
  equipoId: number;
  onCreated: () => void;
}) {
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [duracion, setDuracion] = useState('');
  const [tipo, setTipo] = useState('');
  const [intensidad, setIntensidad] = useState('');
  const [objetivos, setObjetivos] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const mutation = useMutation({
    mutationFn: (data: EntrenamientoCreateRequest) => createEntrenamiento(data),
    onSuccess: () => { resetForm(); onCreated(); },
    onError: (e: any) => Alert.alert('Error', e?.response?.data?.message || e?.message || 'No se pudo crear el entrenamiento'),
  });

  function resetForm() {
    setFecha(''); setHora(''); setDuracion(''); setTipo('');
    setIntensidad(''); setObjetivos(''); setObservaciones('');
  }

  function parseFecha(raw: string): string | null {
    const ddmmyyyy = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2,'0')}-${ddmmyyyy[1].padStart(2,'0')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    return null;
  }

  function handleGuardar() {
    if (!fecha.trim() || !hora.trim()) { Alert.alert('Error', 'Indica la fecha y hora'); return; }
    const fechaISO = parseFecha(fecha.trim());
    if (!fechaISO) { Alert.alert('Error', 'Formato de fecha inválido.\nUsa DD/MM/YYYY o YYYY-MM-DD'); return; }
    const horaLimpia = hora.trim().length === 4 ? `0${hora.trim()}` : hora.trim();
    const fechaHora = `${fechaISO}T${horaLimpia}:00`;
    if (isNaN(new Date(fechaHora).getTime())) { Alert.alert('Error', 'Fecha u hora inválida'); return; }
    mutation.mutate({
      equipoId, fechaHora: fechaHora,
      duracionMin: duracion ? parseInt(duracion) : undefined,
      tipo: tipo || undefined,
      intensidad: intensidad || undefined,
      objetivos: objetivos.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
    });
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.modal}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Nuevo Entrenamiento</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={TEXT} /></TouchableOpacity>
        </View>
        <ScrollView style={s.modalBody}>
          <Label>Fecha *</Label>
          <TextInput style={s.input} value={fecha} onChangeText={setFecha} placeholderTextColor={TEXT2} placeholder="07/04/2026  o  2026-04-07" />

          <Label>Hora *</Label>
          <TextInput style={s.input} value={hora} onChangeText={setHora} placeholderTextColor={TEXT2} placeholder="10:00" />

          <Label>Duración (min)</Label>
          <TextInput style={s.input} value={duracion} onChangeText={setDuracion} keyboardType="numeric" placeholderTextColor={TEXT2} placeholder="90" />

          <Label>Tipo</Label>
          <View style={s.optionGrid}>
            {TIPOS_ENT.map(t => (
              <TouchableOpacity
                key={t}
                style={[s.optionBtn, tipo === t && s.optionBtnActive]}
                onPress={() => setTipo(tipo === t ? '' : t)}
              >
                <Text style={[s.optionText, tipo === t && s.optionTextActive]}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Label>Intensidad</Label>
          <View style={s.optionGrid}>
            {INTENSIDADES.map(i => (
              <TouchableOpacity
                key={i}
                style={[s.optionBtn, intensidad === i && s.optionBtnActive]}
                onPress={() => setIntensidad(intensidad === i ? '' : i)}
              >
                <Text style={[s.optionText, intensidad === i && s.optionTextActive]}>
                  {i.charAt(0).toUpperCase() + i.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Label>Objetivos</Label>
          <TextInput
            style={[s.input, { minHeight: 60 }]}
            value={objetivos} onChangeText={setObjetivos}
            multiline placeholderTextColor={TEXT2} placeholder="Objetivos del entrenamiento..."
          />

          <Label>Observaciones</Label>
          <TextInput
            style={[s.input, { minHeight: 60 }]}
            value={observaciones} onChangeText={setObservaciones}
            multiline placeholderTextColor={TEXT2} placeholder="Notas adicionales..."
          />

          <Button mode="contained" onPress={handleGuardar} loading={mutation.isPending} disabled={mutation.isPending} style={{ marginTop: 24, marginBottom: 32 }}>
            Crear Entrenamiento
          </Button>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

// ─────────────────────────────────────────────────────────────

export default function EntrenamientosScreen() {
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [showCrear, setShowCrear] = useState(false);
  const equipoId = user?.equipoId ?? 0;

  const { data, isLoading, refetch } = useQuery<Entrenamiento[]>({
    queryKey: ['entrenamientos', equipoId],
    queryFn: () => getEntrenamientos(equipoId || undefined),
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
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="fitness-outline" size={40} color={TEXT2} />
            <Text style={s.emptyText}>No hay entrenamientos</Text>
          </View>
        }
      />

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={() => setShowCrear(true)} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color={SIDEBAR} />
      </TouchableOpacity>

      <CrearEntrenamientoModal
        visible={showCrear}
        onClose={() => setShowCrear(false)}
        equipoId={equipoId}
        onCreated={() => { setShowCrear(false); qc.invalidateQueries({ queryKey: ['entrenamientos', equipoId] }); }}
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
  fab: {
    position: 'absolute', bottom: 80, right: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center',
    elevation: 6,
    shadowColor: GOLD, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8,
  },
  modal: { flex: 1, backgroundColor: NAVY },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: TEXT },
  modalBody: { flex: 1, padding: 16 },
  modalFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#1A2D42' },
  label: { fontSize: 11, fontWeight: '700', color: TEXT2, letterSpacing: 0.8, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: CARD, borderRadius: 10, padding: 12, color: TEXT, borderWidth: 1, borderColor: '#243550', fontSize: 14 },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionBtn: { backgroundColor: CARD, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: '#243550' },
  optionBtnActive: { backgroundColor: GOLD + '22', borderColor: GOLD },
  optionText: { fontSize: 12, color: TEXT2, fontWeight: '600' },
  optionTextActive: { color: GOLD },
});
