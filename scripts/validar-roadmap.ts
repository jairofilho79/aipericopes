/**
 * Validador determinístico do Roadmap (PRD §5.5).
 *
 * Roda em tempo de build (`scripts/shard-roadmaps.ts`, via `npm run shard`) e
 * em teste: reproduz, sem rede, a auditoria que impede referência inventada
 * de chegar à tela — toda `ordem` de perícope-âncora e todo `eraId` precisam
 * existir nas fontes, o subgrafo `pre_requisito` precisa ser acíclico, slugs
 * únicos, campos obrigatórios não vazios e nenhum link externo no corpo
 * editorial como passo obrigatório.
 *
 * Exportado como função pura sobre diretórios para o teste poder chamá-lo
 * sem depender do filesystem de produção.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { EraBiblica, RoadmapNoConteudo, RoadmapTrilha } from '../src/lib/roadmap-types'
import type { PericopeIndex } from '../src/lib/types'

const raizPadrao = join(dirname(fileURLToPath(import.meta.url)), '..')

export type ResultadoValidacaoRoadmap = { erros: string[] }

function lerJson<T>(caminho: string): T {
  return JSON.parse(readFileSync(caminho, 'utf8')) as T
}

/** DAG check: DFS com cores (branco/cinza/preto), padrão clássico. */
function temCiclo(arestas: { origem: string; destino: string }[]): string[] {
  const adj = new Map<string, string[]>()
  for (const a of arestas) {
    const lista = adj.get(a.origem) ?? []
    lista.push(a.destino)
    adj.set(a.origem, lista)
  }
  const cor = new Map<string, 0 | 1 | 2>() // 0 branco, 1 cinza (na pilha), 2 preto
  const ciclos: string[] = []
  const visitar = (no: string, pilha: string[]): void => {
    cor.set(no, 1)
    for (const vizinho of adj.get(no) ?? []) {
      const c = cor.get(vizinho) ?? 0
      if (c === 1) {
        ciclos.push([...pilha, vizinho].join(' -> '))
      } else if (c === 0) {
        visitar(vizinho, [...pilha, vizinho])
      }
    }
    cor.set(no, 2)
  }
  for (const no of adj.keys()) {
    if ((cor.get(no) ?? 0) === 0) visitar(no, [no])
  }
  return ciclos
}

export function validarRoadmap(raiz = raizPadrao): ResultadoValidacaoRoadmap {
  const erros: string[] = []
  const dirRoadmaps = join(raiz, 'data/roadmaps')
  const dirNos = join(dirRoadmaps, 'nos')
  const dirTrilhas = join(dirRoadmaps, 'trilhas')

  if (!existsSync(dirRoadmaps)) {
    return { erros: [`data/roadmaps não existe: ${dirRoadmaps}`] }
  }

  // Fontes contra as quais validar.
  const catalogo = lerJson<Pick<PericopeIndex, 'ordem'>[]>(join(raiz, 'data/pericopes.json'))
  const ordensValidas = new Set(catalogo.map((p) => p.ordem))

  const erasPath = join(dirRoadmaps, 'eras.json')
  const eras = existsSync(erasPath) ? lerJson<EraBiblica[]>(erasPath) : []
  if (eras.length === 0) erros.push('data/roadmaps/eras.json vazio ou ausente')
  const eraIdsValidos = new Set<string>()
  eras.forEach((era, i) => {
    if (!era.id?.trim()) erros.push(`eras[${i}]: id vazio`)
    if (eraIdsValidos.has(era.id)) erros.push(`era duplicada: ${era.id}`)
    eraIdsValidos.add(era.id)
    if (!era.titulo?.trim()) erros.push(`era ${era.id}: titulo vazio`)
    if (!era.resumo?.trim()) erros.push(`era ${era.id}: resumo vazio`)
  })

  // Trilhas e seus resumos.
  const arquivosTrilha = existsSync(dirTrilhas)
    ? readdirSync(dirTrilhas).filter((f) => f.endsWith('.json'))
    : []
  if (arquivosTrilha.length === 0) erros.push('nenhuma trilha em data/roadmaps/trilhas/')
  const trilhas: RoadmapTrilha[] = []
  const slugsResumo = new Map<string, string>() // slug -> trilhaSlug
  for (const arq of arquivosTrilha) {
    const trilha = lerJson<RoadmapTrilha>(join(dirTrilhas, arq))
    trilhas.push(trilha)
    if (!trilha.slug?.trim()) erros.push(`trilha ${arq}: slug vazio`)
    if (!trilha.titulo?.trim()) erros.push(`trilha ${trilha.slug}: titulo vazio`)
    for (const estagio of trilha.estagios ?? []) {
      for (const no of estagio.nos ?? []) {
        if (slugsResumo.has(no.slug)) {
          erros.push(`slug duplicado na trilha ${trilha.slug}: ${no.slug}`)
        }
        slugsResumo.set(no.slug, trilha.slug)
        if (!no.perguntaGuia?.trim()) erros.push(`${no.slug}: perguntaGuia vazia no resumo da trilha`)
        if (!no.tituloMapa?.trim()) erros.push(`${no.slug}: tituloMapa vazio no resumo da trilha`)
        for (const ordem of no.pericopesOrdem ?? []) {
          if (!ordensValidas.has(ordem)) {
            erros.push(`${no.slug}: perícope-âncora ordem ${ordem} não existe em data/pericopes.json`)
          }
        }
        for (const eraId of no.eraIds ?? []) {
          if (!eraIdsValidos.has(eraId)) erros.push(`${no.slug}: eraId inexistente: ${eraId}`)
        }
      }
    }
    for (const aresta of trilha.arestas ?? []) {
      if (!slugsResumo.has(aresta.origemSlug)) {
        // Pode ser slug de nó ainda não processado: confere ao final.
      }
      void aresta
    }
  }

  // Conteúdo completo dos nós.
  const arquivosNos = existsSync(dirNos) ? readdirSync(dirNos).filter((f) => f.endsWith('.json')) : []
  const nosPorSlug = new Map<string, RoadmapNoConteudo>()
  for (const arq of arquivosNos) {
    const no = lerJson<RoadmapNoConteudo>(join(dirNos, arq))
    if (nosPorSlug.has(no.slug)) erros.push(`arquivo de nó duplicado: ${no.slug} (${arq})`)
    nosPorSlug.set(no.slug, no)
    const rotulo = no.slug || arq
    if (!no.slug?.trim()) erros.push(`${arq}: slug vazio`)
    if (arq !== `${no.slug}.json`) erros.push(`${arq}: nome do arquivo difere do slug "${no.slug}"`)
    if (!no.perguntaGuia?.trim()) erros.push(`${rotulo}: perguntaGuia vazia`)
    if (!no.tituloMapa?.trim()) erros.push(`${rotulo}: tituloMapa vazia`)
    if (!no.perguntaReflexaoOpcional?.trim()) erros.push(`${rotulo}: perguntaReflexaoOpcional vazia`)
    if (!Array.isArray(no.secoes) || no.secoes.length === 0) {
      erros.push(`${rotulo}: secoes vazias`)
    } else {
      for (const secao of no.secoes) {
        if (!secao.subtitulo?.trim()) erros.push(`${rotulo}: seção ${secao.id} sem subtitulo`)
        if (!secao.texto?.trim()) erros.push(`${rotulo}: seção ${secao.id} com texto vazio`)
      }
    }
    if (!Array.isArray(no.notasOriginais) || no.notasOriginais.length === 0) {
      erros.push(`${rotulo}: notasOriginais vazias`)
    }
    if (!Array.isArray(no.pericopesAncora) || no.pericopesAncora.length < 2 || no.pericopesAncora.length > 4) {
      erros.push(`${rotulo}: pericopesAncora fora da faixa 2–4 (${no.pericopesAncora?.length ?? 0})`)
    } else {
      for (const ancora of no.pericopesAncora) {
        if (!ordensValidas.has(ancora.ordem)) {
          erros.push(`${rotulo}: ordem ${ancora.ordem} não existe em data/pericopes.json`)
        }
        if (!ancora.porQueLer?.trim()) erros.push(`${rotulo}: âncora ordem ${ancora.ordem} sem porQueLer`)
      }
    }
    for (const eraId of no.eraIds ?? []) {
      if (!eraIdsValidos.has(eraId)) erros.push(`${rotulo}: eraId inexistente: ${eraId}`)
    }
    if (no.trilhaSlug && !trilhas.some((t) => t.slug === no.trilhaSlug)) {
      erros.push(`${rotulo}: trilhaSlug inexistente: ${no.trilhaSlug}`)
    }
    if (no.estagio !== undefined && (no.estagio < 0 || no.estagio > 4)) {
      erros.push(`${rotulo}: estagio fora de 0–4: ${no.estagio}`)
    }
    // Nenhum link externo no corpo editorial: o estudo é autocontido.
    const corpo = [
      ...no.secoes.map((s) => s.texto),
      ...no.notasOriginais.map((n) => `${n.esclarecimento} ${n.mitoComum ?? ''}`),
      no.perguntaReflexaoOpcional,
    ].join('\n')
    if (/https?:\/\//i.test(corpo)) {
      erros.push(`${rotulo}: URL externa no corpo editorial (o estudo deve ser autocontido)`)
    }
    if ((no.triageTier === 'secundario' || no.triageTier === 'aberto') && !no.leiturasLadoALado?.length) {
      erros.push(`${rotulo}: triageTier ${no.triageTier} exige leiturasLadoALado não vazio`)
    }
  }

  // Resumo da trilha e arquivo do nó precisam concordar.
  for (const [slug, trilhaSlug] of slugsResumo) {
    const no = nosPorSlug.get(slug)
    if (!no) {
      erros.push(`nó ${slug} está no resumo de ${trilhaSlug} mas sem arquivo em data/roadmaps/nos/`)
      continue
    }
    const ordensNo = no.pericopesAncora.map((a) => a.ordem)
    const trilha = trilhas.find((t) => t.slug === trilhaSlug)
    const resumo = trilha?.estagios.flatMap((e) => e.nos).find((n) => n.slug === slug)
    if (resumo) {
      const mesmoConjunto =
        resumo.pericopesOrdem.length === ordensNo.length &&
        resumo.pericopesOrdem.every((o) => ordensNo.includes(o))
      if (!mesmoConjunto) {
        erros.push(`${slug}: pericopesOrdem do resumo [${resumo.pericopesOrdem}] difere das âncoras [${ordensNo}]`)
      }
      if (resumo.triageTier !== no.triageTier) {
        erros.push(`${slug}: triageTier difere entre resumo (${resumo.triageTier}) e nó (${no.triageTier})`)
      }
    }
  }
  for (const slug of nosPorSlug.keys()) {
    if (!slugsResumo.has(slug)) {
      erros.push(`arquivo de nó órfão (não está em nenhuma trilha): ${slug}`)
    }
  }

  // Arestas apontam para nós existentes; pre_requisitos formam um DAG.
  const arestasPre = trilhas.flatMap((t) =>
    (t.arestas ?? [])
      .filter((a) => a.tipo === 'pre_requisito')
      .map((a) => ({ origem: a.origemSlug, destino: a.destinoSlug })),
  )
  for (const t of trilhas) {
    for (const a of t.arestas ?? []) {
      if (!nosPorSlug.has(a.origemSlug)) erros.push(`${t.slug}: aresta com origem inexistente: ${a.origemSlug}`)
      if (!nosPorSlug.has(a.destinoSlug)) erros.push(`${t.slug}: aresta com destino inexistente: ${a.destinoSlug}`)
    }
  }
  for (const ciclo of temCiclo(arestasPre)) {
    erros.push(`ciclo em arestas pre_requisito: ${ciclo}`)
  }

  // proximoNoSlug, quando presente, aponta para nó existente.
  for (const no of nosPorSlug.values()) {
    if (no.proximoNoSlug && !nosPorSlug.has(no.proximoNoSlug)) {
      erros.push(`${no.slug}: proximoNoSlug inexistente: ${no.proximoNoSlug}`)
    }
  }

  return { erros }
}

if (process.argv[1]?.endsWith('validar-roadmap.ts')) {
  const { erros } = validarRoadmap()
  if (erros.length > 0) {
    console.error(`[validar-roadmap] ${erros.length} erro(s):`)
    for (const erro of erros) console.error(`  - ${erro}`)
    process.exit(1)
  }
  console.log('[validar-roadmap] OK — âncoras, eras, DAG e campos conferidos')
}
