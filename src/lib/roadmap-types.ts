/**
 * Contratos do Roadmap Bíblico de Fundamentos (PRD 2026-12-14, §5.2).
 *
 * O currículo nasce como arquivos estáticos versionados em `data/roadmaps/`
 * e fatiados para `public/data/roadmaps/` por `scripts/shard-roadmaps.ts` —
 * nada de tabelas no D1 para servir conteúdo de leitura. Estes tipos são a
 * fronteira entre esse dado editorial e as telas.
 */

export type TriagemTier = 'habilidade' | 'essencial' | 'secundario' | 'aberto'

export type RelacaoTipo =
  | 'pre_requisito'
  | 'aprofundamento'
  | 'cumprimento_at_nt'
  | 'leitura_paralela'

export type EraBiblica = {
  id: string // ex.: 'era-01-criacao-queda'
  ordem: number // 1..12
  titulo: string
  subtitulo: string
  periodoAproximado?: string
  livrosPrincipais: string[]
  resumo: string
  /** Preenchido progressivamente na Fase 2 para o Story Map completo. */
  historiasIds?: string[]
}

export type GrafoNoTipo = 'conceito' | 'historia' | 'pessoa' | 'lugar' | 'evento' | 'termo_original'

export type GrafoNo = {
  id: string
  tipo: GrafoNoTipo
  titulo: string
  eraIds: string[]
  /** `ordem` das perícopes em data/pericopes.json */
  pericopesOrdem: number[]
  /** Slug do nó de roadmap, quando esse conceito tem lição na trilha */
  roadmapNoSlug?: string
}

export type GrafoAresta = {
  origemId: string
  destinoId: string
  tipo: RelacaoTipo
  nota?: string
}

export type NotaOriginal = {
  idioma: 'hebraico' | 'aramaico' | 'grego'
  termoOriginal: string
  transliteracao: string
  traducaoLiteral: string
  esclarecimento: string
  mitoComum?: string
  fonteLexica: string // ex.: 'STEPBible TBESH H2617'
}

export type PericopeAncora = {
  ordem: number
  papel: 'ancora' | 'fundamento_at' | 'cumprimento_nt' | 'aplicacao'
  porQueLer: string
}

export type LeituraLadoALado = {
  tradicao: string
  resumoBiblico: string
  pericopesOrdem?: number[]
}

export type VozFiel = {
  autor: string
  era: string
  obra: string
  excerto: string
  ressalva?: string
}

export type RoadmapNoConteudo = {
  slug: string
  trilhaSlug: string
  estagio: number // 0..4
  perguntaGuia: string
  tituloMapa: string
  eixo: 'metodo' | 'diacronico' | 'sincronico' | 'pratico'
  triageTier: TriagemTier
  eraIds: string[]
  minutosEstimados: number
  secoes: { id: string; subtitulo: string; texto: string }[]
  notasOriginais: NotaOriginal[]
  pericopesAncora: PericopeAncora[]
  leiturasLadoALado?: LeituraLadoALado[]
  vozesFieis: VozFiel[]
  perguntaReflexaoOpcional: string
  proximoNoSlug?: string
  audio?: {
    arquivo: string
    duracao_segundos: number
    duracao_minutos: number
    voz: string
    modelo: string
  }
}

export type RoadmapNoResumo = {
  slug: string
  perguntaGuia: string
  tituloMapa: string
  triageTier: TriagemTier
  eixo: RoadmapNoConteudo['eixo']
  eraIds: string[]
  pericopesOrdem: number[]
  /** Posição visual no grid do estágio no desktop (coluna 0=centro, -1=esquerda, 1=direita) */
  coluna: -1 | 0 | 1
  linha: number
  narrado?: boolean
}

export type RoadmapTrilha = {
  slug: string
  titulo: string
  subtitulo: string
  versao: string
  estagios: {
    ordem: number
    titulo: string
    descricao: string
    nos: RoadmapNoResumo[]
  }[]
  arestas: {
    origemSlug: string
    destinoSlug: string
    tipo: RelacaoTipo
  }[]
}

export type RoadmapNoStatus = 'nao_iniciado' | 'em_andamento' | 'concluido' | 'pulado'

export type RoadmapProgresso = {
  noSlug: string
  trilhaSlug: string
  status: RoadmapNoStatus
  reflexaoNota: string
  concluidoEm: string | null
  atualizadoEm: string
}
