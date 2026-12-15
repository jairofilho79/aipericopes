/**
 * Fatia o Roadmap para `public/data/roadmaps/` (PRD §5.2/§5.5).
 *
 * A fonte é `data/roadmaps/` (versionada no git). A saída é derivada e fora
 * do git, como o resto de `public/data/`: eras, grafo, trilhas e o JSON de
 * cada nó. Roda por último no `npm run shard` e só depois de o validador
 * determinístico passar — referência quebrada aborta o build, não chega
 * à tela de ninguém.
 */
import { mkdirSync, readdirSync, rmSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validarRoadmap } from './validar-roadmap'
import type { GrafoAresta, GrafoNo, RoadmapNoConteudo, RoadmapTrilha } from '../src/lib/roadmap-types'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'data/roadmaps')
const outDir = join(root, 'public/data/roadmaps')

function main(): void {
  const { erros } = validarRoadmap(root)
  if (erros.length > 0) {
    console.error(`[shard-roadmaps] validação falhou com ${erros.length} erro(s):`)
    for (const erro of erros) console.error(`  - ${erro}`)
    process.exit(1)
  }

  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(join(outDir, 'trilhas'), { recursive: true })
  mkdirSync(join(outDir, 'nos'), { recursive: true })

  copyFileSync(join(srcDir, 'eras.json'), join(outDir, 'eras.json'))

  const trilhasDir = join(srcDir, 'trilhas')
  const arquivosTrilha = readdirSync(trilhasDir).filter((f) => f.endsWith('.json'))
  const trilhas: RoadmapTrilha[] = []
  for (const arq of arquivosTrilha) {
    copyFileSync(join(trilhasDir, arq), join(outDir, 'trilhas', arq))
    trilhas.push(JSON.parse(readFileSync(join(trilhasDir, arq), 'utf8')) as RoadmapTrilha)
  }

  const nosDir = join(srcDir, 'nos')
  const arquivosNos = readdirSync(nosDir).filter((f) => f.endsWith('.json'))
  const nos: RoadmapNoConteudo[] = []
  for (const arq of arquivosNos) {
    copyFileSync(join(nosDir, arq), join(outDir, 'nos', arq))
    nos.push(JSON.parse(readFileSync(join(nosDir, arq), 'utf8')) as RoadmapNoConteudo)
  }

  // Grafo de conhecimento (schema inicial, Fase 2 o expande): um nó de
  // conceito por lição da trilha, mais as arestas declaradas na trilha.
  // Derivado das fontes acima — regenerado a cada shard, nunca editado à mão.
  const grafoNos: GrafoNo[] = nos.map((no) => ({
    id: `conceito:${no.slug}`,
    tipo: 'conceito',
    titulo: no.tituloMapa,
    eraIds: no.eraIds,
    pericopesOrdem: no.pericopesAncora.map((a) => a.ordem),
    roadmapNoSlug: no.slug,
  }))
  const grafoArestas: GrafoAresta[] = trilhas.flatMap((t) =>
    t.arestas.map((a) => ({
      origemId: `conceito:${a.origemSlug}`,
      destinoId: `conceito:${a.destinoSlug}`,
      tipo: a.tipo,
    })),
  )
  writeFileSync(
    join(outDir, 'grafo.json'),
    JSON.stringify({ nos: grafoNos, arestas: grafoArestas }, null, 2),
  )

  console.log(`[shard-roadmaps] ${trilhas.length} trilha(s), ${nos.length} nós, grafo com ${grafoNos.length} conceitos`)
}

main()
