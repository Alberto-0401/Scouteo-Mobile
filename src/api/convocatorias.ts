import client from './client';

export interface Convocatoria {
  id: number;
  partidoId: number;
  jugadorId: number;
  jugadorNombre: string;
  jugadorApellidos: string;
  jugadorDorsal: number;
  jugadorPosicion: string;
  tipo: 'titular' | 'suplente' | 'no_convocado';
  motivoBaja?: string;
}

export interface ConvocatoriaRequest {
  partidoId: number;
  jugadorId: number;
  tipo: 'titular' | 'suplente' | 'no_convocado';
  motivoBaja?: string;
}

export async function getConvocatoriasByPartido(partidoId: number): Promise<Convocatoria[]> {
  const response = await client.get<Convocatoria[]>(`/convocatorias/partido/${partidoId}`);
  return response.data;
}

export async function createConvocatoria(data: ConvocatoriaRequest): Promise<Convocatoria> {
  const response = await client.post<Convocatoria>('/convocatorias', data);
  return response.data;
}

export async function updateConvocatoria(id: number, data: ConvocatoriaRequest): Promise<Convocatoria> {
  const response = await client.put<Convocatoria>(`/convocatorias/${id}`, data);
  return response.data;
}

export async function deleteConvocatoria(id: number): Promise<void> {
  await client.delete(`/convocatorias/${id}`);
}
