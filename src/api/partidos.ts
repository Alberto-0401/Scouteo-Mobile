import client from './client';

export interface Partido {
  id: number;
  equipoId: number;
  equipoNombre: string | null;
  fechaHora: string;
  rival: string;
  tipo: string | null;
  campo: string | null;
  competicion: string | null;
  temporada: string | null;
  formacion: string | null;
  golesFavor: number | null;
  golesContra: number | null;
  resultado: string | null;
  posesionPct: number | null;
  tirosTotales: number | null;
  tirosAPuerta: number | null;
  corners: number | null;
  faltas: number | null;
  notas: string | null;
}

export async function getPartidos(): Promise<Partido[]> {
  const response = await client.get<Partido[]>('/partidos');
  return response.data;
}

export async function getPartidoById(id: number): Promise<Partido> {
  const response = await client.get<Partido>(`/partidos/${id}`);
  return response.data;
}

export async function getPartidosByEquipo(equipoId: number): Promise<Partido[]> {
  const response = await client.get<Partido[]>('/partidos', { params: { equipoId } });
  return response.data;
}
