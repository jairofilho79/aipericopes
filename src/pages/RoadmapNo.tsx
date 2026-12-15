import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import BotaoVoltar from '../components/BotaoVoltar'
import DitarBotao from '../components/DitarBotao'
import { IconeCheck, IconeFaisca, IconeFones, IconeSetaDireita } from '../components/icones'
import { TempoEstimado } from '../components/TempoEstimado'
import { loadIndex, refLabel } from '../lib/content'
import { inserirNoCursor, substituirTrecho } from '../lib/ditado'
import { authClient } from '../lib/auth-client'
import { criarConversa, obterChaveIa } from '../lib/ia-client'
import {
  carregarEras,
  carregarNo,
  carregarTrilha,
  contarPericopesLidas,
  DESCRICAO_TRIAGEM,
  proximoNoDaTrilha,
  qsDeRetornoRoadmap,
  ROTULO_TRIAGEM,
  urlDoNo,
} from '../lib/roadmap'
import type {
  EraBiblica,
  RoadmapNoConteudo,
  RoadmapNoStatus,
  RoadmapProgresso,
  RoadmapTrilha,
} from '../lib/roadmap-types'
import type { PericopeIndex, Progresso } from '../lib/types'
import { getRoadmapProgresso, listAllProgresso, upsertRoadmapProgresso } from '../lib/user-db'

const ROTULO_PAPEL: Record<string, string> = {
  ancora: 'Âncora',
  fundamento_at: 'Fundamento (AT)',
  cumprimento_nt: 'Cumprimento (NT)',
  aplicacao: 'Aplicação',
}

const ROTULO_STATUS_PERICOPE: Record<string, string> = {
  nao_iniciado: 'Não lida',
  em_andamento: 'Em andamento',
  concluido: 'Concluída',
}

export default function RoadmapNo() {
  const { trilhaSlug, noSlug } = useParams<{ trilhaSlug: string; noSlug: string }>()
  const navigate = useNavigate()
  const [no, setNo] = useState<RoadmapNoConteudo | null>(null)
  const [trilha, setTrilha] = useState<RoadmapTrilha | null>(null)
  const [eras, setEras] = useState<EraBiblica[]>([])
  const [indice, setIndice] = useState<PericopeIndex[]>([])
  const [progressos, setProgressos] = useState<Map<number, Progresso>>(new Map())
  const [registro, setRegistro] = useState<RoadmapProgresso | undefined>(undefined)
  const [reflexao, setReflexao] = useState('')
  const [aviso, setAviso] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const notaRef = useRef<HTMLTextAreaElement | null>(null)
  const { data: session } = authClient.useSession()
  const [temChaveIa, setTemChaveIa] = useState(false)

  useEffect(() => {
    if (session) {
      void obterChaveIa().then((c) => setTemChaveIa(!!c && c.status !== 'invalida'))
    } else {
      setTemChaveIa(false)
    }
  }, [session])

  const carregarProgressoPericopes = useCallback(async () => {
    try {
      const todos = await listAllProgresso()
      setProgressos(new Map(todos.map((p) => [p.pericopeOrdem, p])))
    } catch {
      // Contadores derivados falham em silêncio: o estudo continua.
    }
  }, [])

  useEffect(() => {
    if (!trilhaSlug || !noSlug) return
    let vivo = true
    void (async () => {
      try {
        const [conteudo, t, e, idx, todos, reg] = await Promise.all([
          carregarNo(noSlug),
          carregarTrilha(trilhaSlug),
          carregarEras(),
          loadIndex().catch(() => [] as PericopeIndex[]),
          listAllProgresso().catch(() => [] as Progresso[]),
          getRoadmapProgresso(noSlug).catch(() => undefined),
        ])
        if (!vivo) return
        if (!conteudo) {
          setErro('Pergunta não encontrada nesta trilha.')
          return
        }
        setNo(conteudo)
        setTrilha(t)
        setEras(e ?? [])
        setIndice(idx)
        setProgressos(new Map(todos.map((p) => [p.pericopeOrdem, p])))
        // Abrir o nó conta como começar: sem registro, nasce em andamento.
        if (!reg) {
          const novo = await upsertRoadmapProgresso(noSlug, trilhaSlug, { status: 'em_andamento' })
          if (vivo) {
            setRegistro(novo)
            setReflexao(novo.reflexaoNota)
          }
        } else {
          setRegistro(reg)
          setReflexao(reg.reflexaoNota)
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
  }, [trilhaSlug, noSlug])

  // Voltando de uma perícope-âncora, os contadores derivam do progresso global.
  useEffect(() => {
    const aoFocar = () => void carregarProgressoPericopes()
    window.addEventListener('focus', aoFocar)
    return () => window.removeEventListener('focus', aoFocar)
  }, [carregarProgressoPericopes])

  function flashAviso(msg: string) {
    setAviso(msg)
    window.setTimeout(() => setAviso(''), 2000)
  }

  async function mudarStatus(status: RoadmapNoStatus) {
    if (!trilhaSlug || !noSlug || salvando) return
    setSalvando(true)
    try {
      const linha = await upsertRoadmapProgresso(noSlug, trilhaSlug, { status })
      setRegistro(linha)
      flashAviso(
        status === 'concluido'
          ? 'Pergunta marcada como concluída ✓'
          : status === 'pulado'
            ? 'Deixada para depois — sem problema'
            : 'Marcada como em andamento',
      )
    } catch {
      flashAviso('Não foi possível salvar agora')
    } finally {
      setSalvando(false)
    }
  }

  async function salvarReflexao() {
    if (!trilhaSlug || !noSlug || salvando) return
    setSalvando(true)
    try {
      const linha = await upsertRoadmapProgresso(noSlug, trilhaSlug, { reflexaoNota: reflexao })
      setRegistro(linha)
      flashAviso('Reflexão salva neste aparelho ✓')
    } catch {
      flashAviso('Não foi possível salvar agora')
    } finally {
      setSalvando(false)
    }
  }

  function inserirDitado(trecho: string) {
    const el = notaRef.current
    const atual = el?.value ?? reflexao
    const inicio = el?.selectionStart ?? atual.length
    const fim = el?.selectionEnd ?? atual.length
    const { texto, cursor } = inserirNoCursor(atual, inicio, fim, trecho)
    setReflexao(texto)
    window.setTimeout(() => {
      el?.focus()
      el?.setSelectionRange(cursor, cursor)
    }, 0)
  }

  function aplicarRevisao(original: string, revisado: string) {
    const el = notaRef.current
    const r = substituirTrecho(el?.value ?? reflexao, original, revisado)
    if (r) setReflexao(r.texto)
  }

  async function perguntarIa() {
    if (!no || no.pericopesAncora.length === 0) return
    const primeira = no.pericopesAncora[0]
    const meta = indice.find((p) => p.ordem === primeira.ordem)
    try {
      const conv = await criarConversa({
        escopo: 'pericope',
        pericopeOrdem: primeira.ordem,
        livro: meta?.livro,
        titulo: `Roadmap: ${no.perguntaGuia.slice(0, 80)}`,
      })
      if (conv) navigate(`/ia/conversa/${conv.id}`)
      else flashAviso('Não foi possível iniciar a conversa')
    } catch {
      flashAviso('Não foi possível iniciar a conversa')
    }
  }

  if (carregando && !no) return <p className="muted">Carregando a pergunta…</p>
  if (erro || !no || !trilhaSlug) {
    return (
      <article className="roadmap-no-pagina leitura">
        <div className="subpagina-topo">
          <BotaoVoltar to={`/roadmap/${trilhaSlug ?? 'fundamentos'}`} rotulo="Voltar ao Roadmap" />
        </div>
        <p className="muted">{erro || 'Pergunta não encontrada.'}</p>
      </article>
    )
  }

  const porOrdem = new Map(indice.map((p) => [p.ordem, p]))
  const eraPorId = new Map(eras.map((e) => [e.id, e]))
  const erasDoNo = no.eraIds.map((id) => eraPorId.get(id)).filter((e): e is EraBiblica => Boolean(e))
  const cont = contarPericopesLidas(
    no.pericopesAncora.map((a) => a.ordem),
    progressos,
  )
  const status = registro?.status ?? 'em_andamento'

  // Próxima pergunta: a declarada no conteúdo, senão a próxima não concluída da trilha.
  let proxima: { slug: string; perguntaGuia: string } | null = null
  if (no.proximoNoSlug) {
    proxima = { slug: no.proximoNoSlug, perguntaGuia: no.proximoNoSlug }
  }
  if (trilha) {
    const mapaLocal = new Map<string, RoadmapProgresso>()
    if (registro) mapaLocal.set(registro.noSlug, registro)
    // Se o nó atual foi acabado de concluir, a próxima não concluída é a recomendada.
    const candidata = proximoNoDaTrilha(trilha, mapaLocal)
    if (candidata && candidata.slug !== no.slug) {
      proxima = { slug: candidata.slug, perguntaGuia: candidata.perguntaGuia }
    } else if (candidata?.slug === no.slug && !no.proximoNoSlug) {
      proxima = null
    }
  }
  const proximaPergunta = proxima
    ? (trilha?.estagios
        .flatMap((e) => e.nos)
        .find((n) => n.slug === proxima.slug)?.perguntaGuia ?? proxima.perguntaGuia)
    : null

  return (
    <article className="roadmap-no-pagina leitura">
      <div className="subpagina-topo roadmap-no-topo">
        <BotaoVoltar to={`/roadmap/${trilhaSlug}`} rotulo="Voltar ao Roadmap" />
        <span className="muted roadmap-no-estagio-txt">Estágio {no.estagio}</span>
      </div>

      <header className="roadmap-no-cabecalho">
        <p className="eyebrow">{no.tituloMapa}</p>
        <h1 className="roadmap-no-pergunta-titulo">{no.perguntaGuia}</h1>
        <p className="roadmap-no-meta-linha">
          <span className={`roadmap-triagem roadmap-triagem-${no.triageTier}`}>
            {ROTULO_TRIAGEM[no.triageTier]}
          </span>
          <span className="muted">{DESCRICAO_TRIAGEM[no.triageTier]}</span>
        </p>
        {erasDoNo.length > 0 && (
          <p className="roadmap-no-eras">
            {erasDoNo.map((e) => (
              <span key={e.id} className="roadmap-era" title={e.resumo}>
                Era {e.ordem} · {e.titulo}
              </span>
            ))}
          </p>
        )}
        <p className="ref">
          <TempoEstimado leitura={no.minutosEstimados} audio={no.audio?.duracao_minutos} />
          <span className="ref-sep" aria-hidden="true">·</span>
          <span>
            {cont.lidas}/{cont.total} perícopes-âncora lidas
          </span>
        </p>
      </header>

      {/* Narração do nó: só quando o áudio existe publicado (degradação silenciosa). */}
      {no.audio && (
        <section className="roadmap-no-audio-card" aria-label="Narração em áudio desta pergunta">
          <p className="roadmap-no-audio-titulo">
            <IconeFones size={16} aria-hidden /> Ouvir esta pergunta
          </p>
          <audio
            controls
            preload="metadata"
            src={`${import.meta.env.BASE_URL}data/roadmaps/audio/${no.audio.arquivo}`}
          />
        </section>
      )}

      <section className="roadmap-no-bloco" aria-label="Estudo guiado">
        <h2>Estudo guiado</h2>
        {no.secoes.map((secao) => (
          <div key={secao.id} className="roadmap-no-secao">
            <h3>{secao.subtitulo}</h3>
            <p className="prose">{secao.texto}</p>
          </div>
        ))}
      </section>

      {no.notasOriginais.length > 0 && (
        <section className="roadmap-no-bloco" aria-label="Luz nos originais">
          <h2>Luz nos originais</h2>
          {no.notasOriginais.map((nota, i) => (
            <article key={i} className="roadmap-original-card">
              <p className="roadmap-original-termo">
                <span lang="he">{nota.termoOriginal}</span>{' '}
                <span className="roadmap-original-translit">({nota.transliteracao})</span>
              </p>
              <p className="roadmap-original-traducao">
                {nota.idioma === 'grego' ? 'Grego' : nota.idioma === 'hebraico' ? 'Hebraico' : 'Aramaico'} · “
                {nota.traducaoLiteral}”
              </p>
              <p className="prose">{nota.esclarecimento}</p>
              {nota.mitoComum && (
                <p className="roadmap-original-mito">
                  <strong>Cuidado com o mito:</strong> {nota.mitoComum}
                </p>
              )}
              <p className="muted roadmap-original-fonte">{nota.fonteLexica}</p>
            </article>
          ))}
        </section>
      )}

      <section className="roadmap-no-bloco" aria-label="Perícopes-âncora">
        <h2>Perícopes-âncora — ler na Bíblia agora</h2>
        <ul className="roadmap-ancoras">
          {no.pericopesAncora.map((ancora) => {
            const meta = porOrdem.get(ancora.ordem)
            const statusPeri = progressos.get(ancora.ordem)?.status ?? 'nao_iniciado'
            return (
              <li key={ancora.ordem}>
                <Link
                  className="roadmap-ancora"
                  to={`/leitura/${ancora.ordem}?${qsDeRetornoRoadmap(trilhaSlug, no.slug)}`}
                >
                  <span className="roadmap-ancora-ref">
                    {meta ? refLabel(meta) : `Perícope ${ancora.ordem}`}
                    {meta?.narrado && (
                      <span className="roadmap-no-audio" title="Com narração em áudio">
                        {' '}
                        <IconeFones size={14} aria-hidden />
                        <span className="sr-only">com narração</span>
                      </span>
                    )}
                  </span>
                  {meta && <span className="roadmap-ancora-titulo">{meta.titulo_pericope_pt}</span>}
                  <span className="roadmap-ancora-papel">{ROTULO_PAPEL[ancora.papel] ?? ancora.papel}</span>
                  <span className="roadmap-ancora-porque">{ancora.porQueLer}</span>
                  <span className={`roadmap-ancora-status roadmap-ancora-status-${statusPeri}`}>
                    {ROTULO_STATUS_PERICOPE[statusPeri]}
                  </span>
                  {meta && (
                    <span className="muted">
                      <TempoEstimado leitura={meta.minutos} audio={meta.audio_minutos} />
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {no.leiturasLadoALado && no.leiturasLadoALado.length > 0 && (
        <section className="roadmap-no-bloco" aria-label="Leituras lado a lado">
          <h2>Leituras lado a lado</h2>
          <p className="muted">
            Cristãos fiéis às Escrituras chegam a conclusões distintas aqui. Sem decretar vencedor:
          </p>
          {no.leiturasLadoALado.map((leitura, i) => (
            <article key={i} className="roadmap-lado-card">
              <h3>{leitura.tradicao}</h3>
              <p className="prose">{leitura.resumoBiblico}</p>
            </article>
          ))}
        </section>
      )}

      {no.vozesFieis.length > 0 && (
        <section className="roadmap-no-bloco" aria-label="Vozes fiéis ao texto">
          <h2>Vozes fiéis ao texto</h2>
          {no.vozesFieis.map((voz, i) => (
            <blockquote key={i} className="roadmap-voz">
              <p>“{voz.excerto}”</p>
              <footer>
                <strong>{voz.autor}</strong> · {voz.era} · <em>{voz.obra}</em>
                {voz.ressalva && <span className="muted"> — {voz.ressalva}</span>}
              </footer>
            </blockquote>
          ))}
          <p className="muted">Toda voz comparada com as Escrituras (Atos 17:11).</p>
        </section>
      )}

      <section className="roadmap-no-bloco roadmap-no-fechamento" aria-label="Fechamento">
        <h2>Fechamento</h2>

        <div className="roadmap-no-estado" role="group" aria-label="Estado desta pergunta">
          <button
            type="button"
            className={`cta${status === 'concluido' ? ' roadmap-estado-ativo' : ''}`}
            aria-pressed={status === 'concluido'}
            disabled={salvando}
            onClick={() => void mudarStatus('concluido')}
          >
            <IconeCheck size={17} aria-hidden />
            <span>Marcar como concluída</span>
          </button>
          <button
            type="button"
            className="ghost"
            aria-pressed={status === 'em_andamento'}
            disabled={salvando}
            onClick={() => void mudarStatus('em_andamento')}
          >
            Deixar em andamento
          </button>
          <button
            type="button"
            className="ghost"
            aria-pressed={status === 'pulado'}
            disabled={salvando}
            onClick={() => void mudarStatus('pulado')}
          >
            Pular por enquanto
          </button>
        </div>

        <h3>Para fixar</h3>
        <p className="prose">{no.perguntaReflexaoOpcional}</p>
        <textarea
          ref={notaRef}
          value={reflexao}
          onChange={(e) => setReflexao(e.target.value)}
          rows={4}
          placeholder="Escreva a sua resposta — fica salva neste aparelho…"
          aria-label="Sua reflexão sobre esta pergunta"
        />
        <div className="note-form-actions">
          <button type="button" disabled={salvando} onClick={() => void salvarReflexao()}>
            Salvar reflexão
          </button>
          <DitarBotao
            rotuloOcioso="Ditar reflexão"
            onTexto={inserirDitado}
            onRevisao={aplicarRevisao}
            onAviso={flashAviso}
          />
        </div>
        {aviso && (
          <p className="muted" role="status" aria-live="polite">
            {aviso}
          </p>
        )}

        {temChaveIa && (
          <p className="roadmap-no-ia">
            <button type="button" className="ghost" onClick={() => void perguntarIa()}>
              <IconeFaisca size={16} aria-hidden /> Tirar dúvida sobre esta pergunta com IA
            </button>
          </p>
        )}

        {proxima && proximaPergunta && (
          <p className="roadmap-no-proxima">
            <Link className="cta" to={urlDoNo(trilhaSlug, proxima.slug)}>
              <span>Próxima pergunta: {proximaPergunta}</span>
              <IconeSetaDireita size={16} aria-hidden />
            </Link>
          </p>
        )}
        <p>
          <Link className="ghost" to={`/roadmap/${trilhaSlug}`}>
            Voltar ao mapa do Roadmap
          </Link>
        </p>
      </section>
    </article>
  )
}
