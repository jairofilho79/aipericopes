import type { Progresso } from './types'
import type {
  EraBiblica,
  RoadmapNoConteudo,
  RoadmapNoResumo,
  RoadmapNoStatus,
  RoadmapProgresso,
  RoadmapTrilha,
  TriagemTier,
} from './roadmap-types'

/**
 * Carregamento do Roadmap a partir dos shards em `public/data/roadmaps/`
 * (gerados por `scripts/shard-roadmaps.ts` a partir de `data/roadmaps/`).
 * Mesmo padrão de cache das introduções (`introducoes.ts`): uma promessa em
 * voo por slug, `null` quando o arquivo não existe.
 */

const cacheTrilhas = new Map<string, RoadmapTrilha | null>()
const cacheNos = new Map<string, RoadmapNoConteudo | null>()
const cacheEras = new Map<string, EraBiblica[] | null>()

async function buscarJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, { signal })
    if (!res.ok) return null
    const contentType = res.headers.get('content-type') ?? ''
    // O SPA fallback do Cloudflare serve index.html com 200 para caminho
    // inexistente; sem o guard, um JSON da trilha viraria o shell do app.
    if (!contentType.includes('json')) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export async function carregarTrilha(slug: string, signal?: AbortSignal): Promise<RoadmapTrilha | null> {
  const chave = slug.toLowerCase().trim()
  if (cacheTrilhas.has(chave)) return cacheTrilhas.get(chave) ?? null
  const dados = await buscarJson<RoadmapTrilha>(
    `${import.meta.env.BASE_URL}data/roadmaps/trilhas/${chave}.json`,
    signal,
  )
  cacheTrilhas.set(chave, dados)
  return dados
}

export async function carregarNo(slug: string, signal?: AbortSignal): Promise<RoadmapNoConteudo | null> {
  const chave = slug.toLowerCase().trim()
  if (cacheNos.has(chave)) return cacheNos.get(chave) ?? null
  const dados = await buscarJson<RoadmapNoConteudo>(
    `${import.meta.env.BASE_URL}data/roadmaps/nos/${chave}.json`,
    signal,
  )
  cacheNos.set(chave, dados)
  return dados
}

export async function carregarEras(signal?: AbortSignal): Promise<EraBiblica[] | null> {
  const chave = 'eras'
  if (cacheEras.has(chave)) return cacheEras.get(chave) ?? null
  const dados = await buscarJson<EraBiblica[]>(
    `${import.meta.env.BASE_URL}data/roadmaps/eras.json`,
    signal,
  )
  cacheEras.set(chave, dados)
  return dados
}

// --------------------------------------------------------------- derivados

/** Rótulos da Triagem Teológica para o leitor (PRD §2.2). */
export const ROTULO_TRIAGEM: Record<TriagemTier, string> = {
  habilidade: 'Método de leitura',
  essencial: 'Essencial — núcleo do Evangelho',
  secundario: 'Secundário — leituras lado a lado',
  aberto: 'Em aberto — convergência e leituras',
}

export const DESCRICAO_TRIAGEM: Record<TriagemTier, string> = {
  habilidade:
    'Habilidade: método de leitura, contexto literário e uso responsável dos originais — ensino prático aplicado às perícopes.',
  essencial:
    'Essencial: núcleo central do Evangelho e consenso do Cristianismo histórico, exposto com clareza nas perícopes-chave.',
  secundario:
    'Secundário: cristãos fiéis divergem com bons argumentos bíblicos. O nó mostra as leituras lado a lado, sem decretar vencedor.',
  aberto:
    'Em aberto: tema de fronteira. O nó apresenta a convergência central e um resumo breve das leituras históricas, com serenidade.',
}

/** Todos os resumos de nó da trilha, na ordem editorial (estágio, linha, coluna). */
export function nosDaTrilha(trilha: RoadmapTrilha): RoadmapNoResumo[] {
  return trilha.estagios.flatMap((e) =>
    [...e.nos].sort((a, b) => a.linha - b.linha || a.coluna - b.coluna),
  )
}

/** Mapa slug → registro de progresso local (RoadmapProgresso). */
export function mapaRoadmapProgresso(lista: RoadmapProgresso[]): Map<string, RoadmapProgresso> {
  return new Map(lista.map((r) => [r.noSlug, r]))
}

/** Status derivado de um nó: sem registro local, não iniciado. */
export function statusDoNo(
  noSlug: string,
  mapa: Map<string, RoadmapProgresso>,
): RoadmapNoStatus {
  return mapa.get(noSlug)?.status ?? 'nao_iniciado'
}

/**
 * Quantas perícopes-âncora do nó estão concluídas — derivado da store
 * `progresso` global, nunca salvo no `roadmap_progresso` (PRD §5.3): é a
 * mesma conclusão que alimenta Hoje, Explorar e Jornada.
 */
export function contarPericopesLidas(
  ordens: number[],
  progressos: Map<number, Progresso>,
): { lidas: number; total: number } {
  let lidas = 0
  for (const ordem of ordens) {
    if (progressos.get(ordem)?.status === 'concluido') lidas++
  }
  return { lidas, total: ordens.length }
}

/** Progresso total da trilha: nós concluídos sobre o total de nós. */
export function progressoDaTrilha(
  trilha: RoadmapTrilha,
  mapa: Map<string, RoadmapProgresso>,
): { concluidos: number; total: number; pct: number } {
  const todos = nosDaTrilha(trilha)
  const concluidos = todos.filter((n) => statusDoNo(n.slug, mapa) === 'concluido').length
  return {
    concluidos,
    total: todos.length,
    pct: todos.length ? Math.round((concluidos / todos.length) * 100) : 0,
  }
}

/**
 * Próxima pergunta recomendada: o primeiro nó não concluído nem pulado na
 * ordem editorial (em andamento tem prioridade por ser o mais cedo não
 * concluído). `null` quando a trilha está completa ou toda pulada.
 */
export function proximoNoDaTrilha(
  trilha: RoadmapTrilha,
  mapa: Map<string, RoadmapProgresso>,
): RoadmapNoResumo | null {
  for (const no of nosDaTrilha(trilha)) {
    const status = statusDoNo(no.slug, mapa)
    if (status !== 'concluido' && status !== 'pulado') return no
  }
  return null
}

/** URL canônica do nó dentro da trilha. */
export function urlDoNo(trilhaSlug: string, noSlug: string): string {
  return `/roadmap/${trilhaSlug}/${noSlug}`
}

/** Query de retorno do nó a partir da leitura de uma perícope-âncora. */
export function qsDeRetornoRoadmap(trilhaSlug: string, noSlug: string): string {
  return `de=roadmap&trilha=${encodeURIComponent(trilhaSlug)}&no=${encodeURIComponent(noSlug)}`
}
