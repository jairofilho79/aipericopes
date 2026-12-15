import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IconeCheck, IconeFones } from '../components/icones'
import { loadIndex } from '../lib/content'
import {
  carregarEras,
  carregarTrilha,
  contarPericopesLidas,
  mapaRoadmapProgresso,
  progressoDaTrilha,
  ROTULO_TRIAGEM,
  statusDoNo,
  urlDoNo,
} from '../lib/roadmap'
import type { EraBiblica, RoadmapProgresso, RoadmapTrilha } from '../lib/roadmap-types'
import type { PericopeIndex, Progresso } from '../lib/types'
import { listAllProgresso, listRoadmapProgressoPorTrilha } from '../lib/user-db'

type Filtro = 'todas' | 'para-estudar' | 'concluidas'

const ROTULO_STATUS = {
  nao_iniciado: 'Para estudar',
  em_andamento: 'Em andamento',
  concluido: 'Concluída',
  pulado: 'Pulada por enquanto',
} as const

export default function Roadmap() {
  const { trilhaSlug } = useParams<{ trilhaSlug: string }>()
  const [trilha, setTrilha] = useState<RoadmapTrilha | null>(null)
  const [eras, setEras] = useState<EraBiblica[]>([])
  const [indice, setIndice] = useState<PericopeIndex[]>([])
  const [mapa, setMapa] = useState<Map<string, RoadmapProgresso>>(new Map())
  const [progressos, setProgressos] = useState<Map<number, Progresso>>(new Map())
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [triagemAberta, setTriagemAberta] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!trilhaSlug) return
    let vivo = true
    void (async () => {
      try {
        const [t, e, idx, registros, todos] = await Promise.all([
          carregarTrilha(trilhaSlug),
          carregarEras(),
          loadIndex().catch(() => [] as PericopeIndex[]),
          listRoadmapProgressoPorTrilha(trilhaSlug).catch(() => [] as RoadmapProgresso[]),
          listAllProgresso().catch(() => [] as Progresso[]),
        ])
        if (!vivo) return
        if (!t) {
          setErro('Trilha não encontrada.')
        } else {
          setTrilha(t)
          setEras(e ?? [])
          setIndice(idx)
          setMapa(mapaRoadmapProgresso(registros))
          setProgressos(new Map(todos.map((p) => [p.pericopeOrdem, p])))
        }
      } catch (err) {
        if (vivo) setErro(err instanceof Error ? err.message : 'Erro')
      } finally {
        if (vivo) setCarregando(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [trilhaSlug])

  const eraPorId = useMemo(() => new Map(eras.map((e) => [e.id, e])), [eras])
  const porOrdem = useMemo(() => new Map(indice.map((p) => [p.ordem, p])), [indice])

  if (carregando && !trilha) return <p className="muted">Carregando o mapa…</p>
  if (erro || !trilha) {
    return (
      <section className="roadmap-pagina">
        <p className="muted">{erro || 'Trilha não encontrada.'}</p>
        <Link className="ghost" to="/">Voltar ao início</Link>
      </section>
    )
  }

  const prog = progressoDaTrilha(trilha, mapa)

  function aceitaFiltro(slug: string): boolean {
    const status = statusDoNo(slug, mapa)
    if (filtro === 'concluidas') return status === 'concluido'
    if (filtro === 'para-estudar') return status !== 'concluido'
    return true
  }

  return (
    <section className="roadmap-pagina">
      <header className="roadmap-cabecalho">
        <p className="eyebrow">Roadmap Bíblico</p>
        <h1>{trilha.titulo}</h1>
        <p className="lead">{trilha.subtitulo}</p>
        <p className="track-progress" aria-live="polite">
          {prog.concluidos} de {prog.total} perguntas concluídas
        </p>
        <span className="book-progress" aria-hidden>
          <span className="book-progress-fill" style={{ width: `${prog.pct}%` }} />
        </span>

        <div className="roadmap-filtros" role="group" aria-label="Filtrar perguntas">
          {(
            [
              ['todas', 'Todas'],
              ['para-estudar', 'Para estudar'],
              ['concluidas', 'Concluídas'],
            ] as [Filtro, string][]
          ).map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              className={`roadmap-filtro${filtro === valor ? ' active' : ''}`}
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
            >
              {rotulo}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="linkish roadmap-triagem-toggle"
          aria-expanded={triagemAberta}
          onClick={() => setTriagemAberta((v) => !v)}
        >
          {triagemAberta ? 'Esconder a legenda de triagem' : 'O que significam as etiquetas?'}
        </button>
        {triagemAberta && (
          <ul className="roadmap-triagem-legenda">
            <li><strong>Método de leitura</strong> — como ler: gêneros, contexto e originais.</li>
            <li><strong>Essencial</strong> — núcleo do Evangelho, consenso cristão histórico.</li>
            <li><strong>Secundário</strong> — cristãos fiéis divergem: o nó mostra leituras lado a lado.</li>
            <li><strong>Em aberto</strong> — tema de fronteira: convergência central e leituras históricas, sem polêmica.</li>
          </ul>
        )}
        <p className="muted roadmap-aviso-local">
          Seu progresso fica salvo neste aparelho. Entre na conta quando quiser sincronizar — em breve.
        </p>
      </header>

      {trilha.estagios.map((estagio) => {
        const visiveis = estagio.nos.filter((n) => aceitaFiltro(n.slug))
        if (visiveis.length === 0) return null
        const conclEstagio = estagio.nos.filter((n) => statusDoNo(n.slug, mapa) === 'concluido').length
        // Agrupa por linha: pares paralelos (coluna -1/+1) dividem a mesma fileira.
        const linhas = new Map<number, typeof estagio.nos>()
        for (const no of visiveis) {
          const lista = linhas.get(no.linha) ?? []
          lista.push(no)
          linhas.set(no.linha, lista)
        }
        return (
          <section key={estagio.ordem} className="roadmap-estagio" aria-label={estagio.titulo}>
            <div className="roadmap-estagio-cab">
              <span className="roadmap-estagio-numero" aria-hidden="true">{estagio.ordem}</span>
              <div>
                <h2>{estagio.titulo}</h2>
                <p className="roadmap-estagio-desc">{estagio.descricao}</p>
                <p className="trend muted">
                  {conclEstagio} de {estagio.nos.length} neste estágio
                </p>
              </div>
            </div>
            <div className="roadmap-trilha">
              {[...linhas.entries()].map(([linha, nos]) => (
                <div key={linha} className="roadmap-linha">
                  {nos.map((no) => {
                    const status = statusDoNo(no.slug, mapa)
                    const cont = contarPericopesLidas(no.pericopesOrdem, progressos)
                    const erasDoNo = no.eraIds
                      .map((id) => eraPorId.get(id))
                      .filter((e): e is EraBiblica => Boolean(e))
                    const narrado =
                      no.narrado ??
                      no.pericopesOrdem.some((o) => porOrdem.get(o)?.narrado)
                    return (
                      <article
                        key={no.slug}
                        className={`roadmap-no roadmap-no-status-${status} roadmap-col-${no.coluna}`}
                      >
                        <span className="roadmap-no-ponto" aria-hidden="true" />
                        <Link to={urlDoNo(trilha.slug, no.slug)} className="roadmap-no-link">
                          <p className="roadmap-no-pergunta">{no.perguntaGuia}</p>
                          <p className="roadmap-no-titulo">{no.tituloMapa}</p>
                          <p className="roadmap-no-meta">
                            <span className={`roadmap-triagem roadmap-triagem-${no.triageTier}`}>
                              {ROTULO_TRIAGEM[no.triageTier]}
                            </span>
                            {erasDoNo.length > 0 && (
                              <span className="roadmap-eras">
                                {erasDoNo.map((e) => (
                                  <span key={e.id} className="roadmap-era" title={e.resumo}>
                                    Era {e.ordem} · {e.titulo}
                                  </span>
                                ))}
                              </span>
                            )}
                          </p>
                          <p className="roadmap-no-meta-secundaria">
                            <span>
                              {cont.lidas}/{cont.total} perícopes
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="roadmap-no-status-txt">
                              {status === 'concluido' && <IconeCheck size={14} aria-hidden />}{' '}
                              {ROTULO_STATUS[status]}
                            </span>
                            {narrado && (
                              <span className="roadmap-no-audio" title="Com narração em áudio">
                                <IconeFones size={14} aria-hidden />
                                <span className="sr-only">com narração</span>
                              </span>
                            )}
                          </p>
                        </Link>
                      </article>
                    )
                  })}
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </section>
  )
}
