import { describe, expect, it } from 'vitest'
import { validarRoadmap } from './validar-roadmap'

describe('validar-roadmap', () => {
  it('o currículo versionado em data/roadmaps/ passa sem erros', () => {
    const { erros } = validarRoadmap()
    expect(erros).toEqual([])
  })
})
