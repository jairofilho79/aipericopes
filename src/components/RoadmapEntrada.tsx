import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IconeTrilha } from './icones'
import {
  carregarTrilha,
  mapaRoadmapProgresso,
  proximoNoDaTrilha,
  progressoDaTrilha,
  urlDoNo,
} from '../lib/roadmap'
import type { RoadmapProgresso } from '../lib/roadmap-types'
import { listRoadmapProgressoPorTrilha } from '../lib/user-db'

const TRILHA = 'fundamentos'

/**
 * Cartão de entrada do Roadmap (Home e Jornada, PRD §4.1): novo usuário sem
 * progresso vê "Começar pelo Piso Bíblico"; quem já começou vê a pergunta
 * corrente e a contagem. Sem login — o progresso é local (IndexedDB v7).
 * Falha silenciosa: se a trilha não carregar, o cartão não aparece e a tela
 * continua como estava.
 */
export default function RoadmapEntrada({ compacto = false }: { compacto?: boolean }) {
  const [estado, setEstado] = useState<{
    titulo: string
    pergunta: string
    href: string
    concluidos: number
    total: number
    comecou: boolean
  } | null>(null)

  useEffect(() => {
    let vivo = true
    void (async () => {
      try {
        const [trilha, registros] = await Promise.all([
          carregarTrilha(TRILHA),
          // Dentro do async: um mock/IndexedDB que lance sincronamente vira
          // rejeição capturada aqui, não erro não tratado da tela inteira.
          (async () => listRoadmapProgressoPorTrilha(TRILHA))().catch(
            () => [] as RoadmapProgresso[],
          ),
        ])
        if (!vivo || !trilha) return
      const mapa = mapaRoadmapProgresso(registros)
      const prog = progressoDaTrilha(trilha, mapa)
      const proximo = proximoNoDaTrilha(trilha, mapa)
      setEstado({
        titulo: trilha.titulo,
        pergunta: proximo?.perguntaGuia ?? 'Trilha completa — reveja quando quiser',
        href: proximo ? urlDoNo(TRILHA, proximo.slug) : `/roadmap/${TRILHA}`,
        concluidos: prog.concluidos,
        total: prog.total,
        comecou: prog.concluidos > 0 || registros.length > 0,
      })
      } catch {
        // Cartão de entrada é convite, não infraestrutura: falhar calado.
      }
    })()
    return () => {
      vivo = false
    }
  }, [])

  if (!estado) return null

  return (
    <article className={`roadmap-entrada${compacto ? ' roadmap-entrada-compacto' : ''}`}>
      <p className="eyebrow">{estado.comecou ? 'Continuar Roadmap' : 'Começar pelo Piso Bíblico'}</p>
      <h2>
        <Link to={estado.href}>{estado.titulo}</Link>
      </h2>
      <p className="roadmap-entrada-pergunta">{estado.pergunta}</p>
      <p className="track-progress">
        {estado.concluidos} de {estado.total} perguntas concluídas
      </p>
      <p className="roadmap-entrada-acoes">
        <Link className="cta" to={estado.href}>
          <IconeTrilha size={17} />
          <span>{estado.comecou ? 'Continuar' : 'Começar'}</span>
        </Link>
        {!compacto && (
          <Link className="ghost" to={`/roadmap/${TRILHA}`}>
            Ver o mapa
          </Link>
        )}
      </p>
      <p className="muted roadmap-entrada-aviso">
        Seu progresso fica salvo neste aparelho. Entre na conta quando quiser sincronizar — em breve.
      </p>
    </article>
  )
}
