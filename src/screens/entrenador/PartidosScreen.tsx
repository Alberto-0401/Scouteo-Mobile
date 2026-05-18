import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, Animated,
  Modal, TextInput, ScrollView, Alert, TouchableOpacity,
} from 'react-native';
import { Chip, Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getPartidos, createPartido } from '../../api/partidos';
import type { Partido, PartidoCreateRequest } from '../../api/partidos';
import { useAuth } from '../../context/AuthContext';
import type { PartidosStackParamList } from '../../navigation/EntrenadorNavigator';
import { useTheme, type Theme } from '../../theme';

type NavProp = NativeStackNavigationProp<PartidosStackParamList, 'PartidosList'>;
type Filtro = 'todos' | 'proximos' | 'anteriores';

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

function ScalePressable({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 50 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start()}
      onPress={onPress}
    >
      <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────

function PartidoCard({ partido, index, onPress }: { partido: Partido; index: number; onPress: () => void }) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const fecha = new Date(partido.fechaHora);
  const resultColor = partido.resultado === 'victoria' ? t.green : partido.resultado === 'derrota' ? t.red : partido.resultado === 'empate' ? t.gold : t.text2;
  const tieneResultado = partido.resultado != null && fecha <= new Date();

  return (
    <FadeSlide delay={index * 50}>
      <ScalePressable onPress={onPress}>
        <View style={s.card}>
          <View style={s.dateBox}>
            <Text style={s.dateDay}>{fecha.getDate().toString().padStart(2, '0')}</Text>
            <Text style={s.dateMonth}>{fecha.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}</Text>
            <Text style={s.dateYear}>{fecha.getFullYear()}</Text>
          </View>
          <View style={s.info}>
            <Text style={s.rival}>vs {partido.rival}</Text>
            <Text style={s.meta}>{partido.tipo?.toUpperCase()}  ·  {partido.campo ?? '—'}</Text>
            {tieneResultado && (
              <View style={s.scoreLine}>
                <Text style={[s.score, { color: resultColor }]}>{partido.golesFavor ?? 0} - {partido.golesContra ?? 0}</Text>
                <View style={[s.resultBadge, { backgroundColor: resultColor + '22' }]}>
                  <Text style={[s.resultText, { color: resultColor }]}>
                    {partido.resultado === 'victoria' ? 'V' : partido.resultado === 'derrota' ? 'D' : 'E'}
                  </Text>
                </View>
              </View>
            )}
          </View>
          <Ionicons name="chevron-forward" size={16} color={t.text2} />
        </View>
      </ScalePressable>
    </FadeSlide>
  );
}

// ─── MODAL CREAR PARTIDO ──────────────────────────────────────

function CrearPartidoModal({ visible, onClose, equipoId, onCreated }: {
  visible: boolean;
  onClose: () => void;
  equipoId: number;
  onCreated: () => void;
}) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [rival, setRival] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [tipo, setTipo] = useState<'local' | 'visitante' | 'neutral'>('local');
  const [campo, setCampo] = useState('');
  const [competicion, setCompeticion] = useState('');
  const [temporada, setTemporada] = useState('');

  const mutation = useMutation({
    mutationFn: (data: PartidoCreateRequest) => createPartido(data),
    onSuccess: () => {
      resetForm();
      onCreated();
    },
    onError: (e: any) => Alert.alert('Error', e?.response?.data?.message || e?.message || 'No se pudo crear el partido'),
  });

  function resetForm() {
    setRival(''); setFecha(''); setHora(''); setTipo('local');
    setCampo(''); setCompeticion(''); setTemporada('');
  }

  function parseFecha(raw: string): string | null {
    const ddmmyyyy = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2,'0')}-${ddmmyyyy[1].padStart(2,'0')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    return null;
  }

  function handleGuardar() {
    if (!rival.trim()) { Alert.alert('Error', 'Indica el rival'); return; }
    if (!fecha.trim() || !hora.trim()) { Alert.alert('Error', 'Indica la fecha y hora'); return; }
    const fechaISO = parseFecha(fecha.trim());
    if (!fechaISO) { Alert.alert('Error', 'Formato de fecha inválido.\nUsa DD/MM/YYYY o YYYY-MM-DD'); return; }
    const horaLimpia = hora.trim().length === 4 ? `0${hora.trim()}` : hora.trim();
    const fechaHora = `${fechaISO}T${horaLimpia}:00`;
    if (isNaN(new Date(fechaHora).getTime())) { Alert.alert('Error', 'Fecha u hora inválida'); return; }
    mutation.mutate({ equipoId, fechaHora, rival: rival.trim(), tipo, campo: campo.trim() || undefined, competicion: competicion.trim() || undefined, temporada: temporada.trim() || undefined });
  }

  const tipos: { key: 'local' | 'visitante' | 'neutral'; label: string }[] = [
    { key: 'local', label: 'Local' },
    { key: 'visitante', label: 'Visitante' },
    { key: 'neutral', label: 'Neutral' },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.modal}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Nuevo Partido</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={t.text} /></TouchableOpacity>
        </View>
        <ScrollView style={s.modalBody}>
          <Label t={t} s={s}>Rival *</Label>
          <TextInput style={s.input} value={rival} onChangeText={setRival} placeholderTextColor={t.text2} placeholder="Nombre del rival" />

          <Label t={t} s={s}>Fecha *</Label>
          <TextInput style={s.input} value={fecha} onChangeText={setFecha} placeholderTextColor={t.text2} placeholder="07/04/2026  o  2026-04-07" />

          <Label t={t} s={s}>Hora *</Label>
          <TextInput style={s.input} value={hora} onChangeText={setHora} placeholderTextColor={t.text2} placeholder="18:00" />

          <Label t={t} s={s}>Tipo *</Label>
          <View style={s.tipoRow}>
            {tipos.map(tp => (
              <TouchableOpacity
                key={tp.key}
                style={[s.tipoBtn, tipo === tp.key && s.tipoBtnActive]}
                onPress={() => setTipo(tp.key)}
              >
                <Text style={[s.tipoBtnText, tipo === tp.key && s.tipoBtnTextActive]}>{tp.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Label t={t} s={s}>Campo</Label>
          <TextInput style={s.input} value={campo} onChangeText={setCampo} placeholderTextColor={t.text2} placeholder="Estadio / Campo" />

          <Label t={t} s={s}>Competición</Label>
          <TextInput style={s.input} value={competicion} onChangeText={setCompeticion} placeholderTextColor={t.text2} placeholder="Liga, Copa..." />

          <Label t={t} s={s}>Temporada</Label>
          <TextInput style={s.input} value={temporada} onChangeText={setTemporada} placeholderTextColor={t.text2} placeholder="2024-25" />

          <Button mode="contained" onPress={handleGuardar} loading={mutation.isPending} disabled={mutation.isPending} style={{ marginTop: 24, marginBottom: 32 }}>
            Crear Partido
          </Button>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Label({ children, t, s }: { children: React.ReactNode; t: Theme; s: any }) {
  return <Text style={s.label}>{children}</Text>;
}

// ─────────────────────────────────────────────────────────────

export default function PartidosScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NavProp>();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [showCrear, setShowCrear] = useState(false);
  const equipoId = user?.equipoId ?? 0;

  const { data: partidos, isLoading, refetch } = useQuery({
    queryKey: ['partidos'],
    queryFn: getPartidos,
  });

  const now = new Date();
  const filtrados = (partidos ?? [])
    .filter(p => {
      if (filtro === 'proximos') return new Date(p.fechaHora) >= now;
      if (filtro === 'anteriores') return new Date(p.fechaHora) < now;
      return true;
    })
    .sort((a, b) => {
      if (filtro === 'proximos') return new Date(a.fechaHora).getTime() - new Date(b.fechaHora).getTime();
      return new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime();
    });

  const filtros: { key: Filtro; label: string }[] = [
    { key: 'todos', label: 'Todos' },
    { key: 'proximos', label: 'Próximos' },
    { key: 'anteriores', label: 'Anteriores' },
  ];

  return (
    <View style={s.container}>
      <View style={s.chips}>
        {filtros.map(f => (
          <Chip
            key={f.key}
            selected={filtro === f.key}
            onPress={() => setFiltro(f.key)}
            style={[s.chip, filtro === f.key && s.chipActive]}
            textStyle={[s.chipText, filtro === f.key && s.chipTextActive]}
          >
            {f.label}
          </Chip>
        ))}
        <Text style={s.count}>{filtrados.length} partidos</Text>
      </View>

      <FlatList
        data={filtrados}
        keyExtractor={p => p.id.toString()}
        renderItem={({ item, index }) => (
          <PartidoCard
            partido={item}
            index={index}
            onPress={() => navigation.navigate('PartidoDetalle', { partidoId: item.id, rival: item.rival })}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="football-outline" size={40} color={t.text2} />
            <Text style={s.emptyText}>No hay partidos</Text>
          </View>
        }
      />

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={() => setShowCrear(true)} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color={t.sidebar} />
      </TouchableOpacity>

      <CrearPartidoModal
        visible={showCrear}
        onClose={() => setShowCrear(false)}
        equipoId={equipoId}
        onCreated={() => { setShowCrear(false); qc.invalidateQueries({ queryKey: ['partidos'] }); }}
      />
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    chips: { flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 8, alignItems: 'center', flexWrap: 'wrap' },
    chip: { backgroundColor: t.chip, borderColor: t.border, borderWidth: 1 },
    chipActive: { backgroundColor: t.gold + '22', borderColor: t.gold },
    chipText: { color: t.text2, fontSize: 12 },
    chipTextActive: { color: t.gold },
    count: { color: t.text2, fontSize: 12, marginLeft: 'auto' },
    card: {
      backgroundColor: t.card, borderRadius: 14, padding: 14, marginBottom: 8,
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1, borderColor: t.border,
    },
    dateBox: {
      backgroundColor: t.sidebar, borderRadius: 10, width: 50, paddingVertical: 8,
      alignItems: 'center', marginRight: 14, borderWidth: 1, borderColor: t.gold + '33',
    },
    dateDay: { fontSize: 18, fontWeight: '800', color: t.gold, lineHeight: 20 },
    dateMonth: { fontSize: 9, color: t.text2, fontWeight: '700' },
    dateYear: { fontSize: 9, color: t.text2 },
    info: { flex: 1 },
    rival: { fontSize: 15, fontWeight: '700', color: t.text, marginBottom: 3 },
    meta: { fontSize: 11, color: t.text2, marginBottom: 4 },
    scoreLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    score: { fontSize: 14, fontWeight: '700' },
    resultBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    resultText: { fontSize: 11, fontWeight: '800' },
    empty: { alignItems: 'center', marginTop: 60, gap: 12 },
    emptyText: { color: t.text2, fontSize: 14 },
    fab: {
      position: 'absolute', bottom: 80, right: 20,
      width: 56, height: 56, borderRadius: 28,
      backgroundColor: t.gold, alignItems: 'center', justifyContent: 'center',
      elevation: 6,
      shadowColor: t.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8,
    },
    modal: { flex: 1, backgroundColor: t.bg },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: t.card },
    modalTitle: { fontSize: 18, fontWeight: '700', color: t.text },
    modalBody: { flex: 1, padding: 16 },
    label: { fontSize: 11, fontWeight: '700', color: t.text2, letterSpacing: 0.8, marginBottom: 6, marginTop: 12 },
    input: { backgroundColor: t.card, borderRadius: 10, padding: 12, color: t.text, borderWidth: 1, borderColor: t.border, fontSize: 14 },
    tipoRow: { flexDirection: 'row', gap: 8 },
    tipoBtn: { flex: 1, alignItems: 'center', backgroundColor: t.card, borderRadius: 10, paddingVertical: 10, borderWidth: 1, borderColor: t.border },
    tipoBtnActive: { backgroundColor: t.gold + '22', borderColor: t.gold },
    tipoBtnText: { fontSize: 13, fontWeight: '600', color: t.text2 },
    tipoBtnTextActive: { color: t.gold },
  });
}
