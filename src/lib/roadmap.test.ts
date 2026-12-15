import { describe, expect, it } from 'vitest'
import {
  contarPericopesLidas,
  mapaRoadmapProgresso,
  nosDaTrilha,
  proximoNoDaTrilha,
  progressoDaTrilha,
  qsDeRetornoRoadmap,
  statusDoNo,
  urlDoNo,
} from './roadmap'
import type { RoadmapTrilha } from './roadmap-types'
import type { Progresso } from './types'
import { origemRoadmap } from './contexto-leitura'

const trilha: RoadmapTrilha = {
  slug: 'fundamentos',
  titulo: 'T',
  subtitulo: 'S',
  versao: '1',
  estagios: [
    {
      ordem: 0,
      titulo: 'E0',
      descricao: 'd',
      nos: [
        { slug: 'a', perguntaGuia: 'Pa?', tituloMapa: 'A', triageTier: 'habilidade', eixo: 'metodo', eraIds: [], pericopesOrdem: [1, 2], coluna: 0, linha: 1 },
        { slug: 'b', perguntaGuia: 'Pb?', tituloMapa: 'B', triageTier: 'habilidade', eixo: 'metodo', eraIds: [], pericopesOrdem: [3], coluna: 0, linha: 0 },
      ],
    },
  ],
  arestas: [],
}

function prog(ordem: number, status: Progresso['status']): Progresso {
  return { pericopeOrdem: ordem, status, historico: [], paraReler: false, atualizadoEm: '2026-01-01T00:00:00.000Z' }
}

describe('roadmap: derivados de progresso', () => {
  it('nosDaTrilha ordena por linha dentro do estágio', () => {
    expect(nosDaTrilha(trilha).map((n) => n.slug)).toEqual(['b', 'a'])
  })

  it('statusDoNo sem registro é nao_iniciado', () => {
    expect(statusDoNo('a', new Map())).toBe('nao_iniciado')
  })

  it('contarPericopesLidas deriva só da store global de progresso', () => {
    const mapa = new Map([prog(1, 'concluido'), prog(2, 'em_andamento')].map((p) => [p.pericopeOrdem, p]))
    expect(contarPericopesLidas([1, 2, 3], mapa)).toEqual({ lidas: 1, total: 3 })
    expect(contarPericopesLidas([], mapa)).toEqual({ lidas: 0, total: 0 })
  })

  it('progressoDaTrilha e proximoNoDaTrilha respeitam concluído/pulado', () => {
    const mapa = mapaRoadmapProgresso([
      { noSlug: 'b', trilhaSlug: 'fundamentos', status: 'concluido', reflexaoNota: '', concluidoEm: '2026-01-01T00:00:00.000Z', atualizadoEm: '2026-01-01T00:00:00.000Z' },
    ])
    expect(progressoDaTrilha(trilha, mapa)).toEqual({ concluidos: 1, total: 2, pct: 50 })
    expect(proximoNoDaTrilha(trilha, mapa)?.slug).toBe('a')

    const mapaPulado = mapaRoadmapProgresso([
      { noSlug: 'b', trilhaSlug: 'fundamentos', status: 'pulado', reflexaoNota: '', concluidoEm: null, atualizadoEm: '2026-01-01T00:00:00.000Z' },
      { noSlug: 'a', trilhaSlug: 'fundamentos', status: 'concluido', reflexaoNota: '', concluidoEm: '2026-01-01T00:00:00.000Z', atualizadoEm: '2026-01-01T00:00:00.000Z' },
    ])
    expect(proximoNoDaTrilha(trilha, mapaPulado)).toBeNull()
  })

  it('urls do nó e query de retorno são estáveis', () => {
    expect(urlDoNo('fundamentos', 'a')).toBe('/roadmap/fundamentos/a')
    expect(qsDeRetornoRoadmap('fundamentos', 'a')).toBe('de=roadmap&trilha=fundamentos&no=a')
  })
})

describe('origemRoadmap (contexto de leitura)', () => {
  it('aceita ?de=roadmap completo', () => {
    expect(origemRoadmap(new URLSearchParams('de=roadmap&trilha=fundamentos&no=a'))).toEqual({
      trilhaSlug: 'fundamentos',
      noSlug: 'a',
    })
  })

  it('rejeita contextos incompletos ou de outro tipo', () => {
    expect(origemRoadmap(new URLSearchParams('de=jornada&jornadaId=x'))).toBeNull()
    expect(origemRoadmap(new URLSearchParams('de=roadmap&no=a'))).toBeNull()
    expect(origemRoadmap(new URLSearchParams('de=roadmap&trilha=fundamentos'))).toBeNull()
    expect(origemRoadmap(new URLSearchParams(''))).toBeNull()
  })
})
