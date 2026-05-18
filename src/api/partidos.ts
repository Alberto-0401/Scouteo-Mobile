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

export interface PartidoCreateRequest {
  equipoId: number;
  fechaHora: string;
  rival: string;
  tipo: 'local' | 'visitante' | 'neutral';
  campo?: string;
  competicion?: string;
  temporada?: string;
  golesFavor?: number;
  golesContra?: number;
  notas?: string;
}

export async function createPartido(data: PartidoCreateRequest): Promise<Partido> {
  const response = await client.post<Partido>('/partidos', data);
  return response.data;
}

export async function updatePartido(id: number, data: PartidoCreateRequest): Promise<Partido> {
  const response = await client.put<Partido>(`/partidos/${id}`, data);
  return response.data;
}

export async function deletePartido(id: number): Promise<void> {
  await client.delete(`/partidos/${id}`);
}
